"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { exigirUsuario, type EstadoDaAcao } from "@/lib/auth";
import { carregarCatalogo } from "@/lib/catalogo";
import {
  diaEmBrasilia,
  formatarPlaca,
  formatarReais,
  hojeEmBrasilia,
  numeroDaCotacao,
  reaisParaCentavos,
  celularNacional,
  UFS,
} from "@/lib/formato";
import { cotar } from "@/lib/motor/cotar";
import { dataValida } from "@/lib/motor/normalizar";
import type { ResultadoCotacao } from "@/lib/motor/tipos";
import {
  impressaoDaCotacao,
  montarEntrada,
  type Ajustes,
  type Negociacao,
  type Retrato,
} from "@/lib/negociacoes";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { ETAPAS, MOTIVOS_FORA_DA_TABELA, nomeDaEtapa } from "@/components/ui";

const TIPOS = ["carro", "moto", "caminhao"];

/** Cria a negociação (ou salva a edição) e leva pra cotação. */
export async function salvarNegociacao(
  _estado: EstadoDaAcao,
  dados: FormData,
): Promise<EstadoDaAcao> {
  const { supabase, perfil } = await exigirUsuario();
  const texto = (campo: string) => String(dados.get(campo) ?? "").trim();

  const id = texto("id") || null;
  const cliente_nome = texto("cliente_nome");
  const cliente_celular = celularNacional(texto("cliente_celular"));
  const cliente_email = texto("cliente_email").toLowerCase() || null;
  const veiculo_placa = formatarPlaca(texto("veiculo_placa")) || null;
  const veiculo_tipo = texto("veiculo_tipo");
  const veiculo_marca = texto("veiculo_marca");
  const veiculo_modelo = texto("veiculo_modelo");
  const anoTexto = texto("veiculo_ano");
  const veiculo_ano = anoTexto ? Number(anoTexto) : null;
  const veiculo_valor_fipe_centavos = reaisParaCentavos(texto("veiculo_valor_fipe"));
  const veiculo_uf = texto("veiculo_uf").toUpperCase() || null;
  // Só o administrador escolhe a base; o vendedor cota sempre pela dele.
  const baseEscolhida = perfil.perfil === "admin" ? texto("base_id") || null : null;

  if (cliente_nome.length < 2) return { erro: "Informe o nome do cliente." };
  if (cliente_celular.length < 10 || cliente_celular.length > 11) {
    return { erro: "Informe o celular do cliente com DDD." };
  }
  if (cliente_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente_email)) {
    return { erro: "O e-mail do cliente parece estar errado." };
  }
  if (veiculo_placa && !/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(veiculo_placa)) {
    return { erro: "A placa precisa ser como ABC1D23 ou ABC1234." };
  }
  if (!TIPOS.includes(veiculo_tipo)) return { erro: "Escolha o tipo do veículo." };
  if (!veiculo_marca || !veiculo_modelo) return { erro: "Informe a marca e o modelo do veículo." };
  if (veiculo_ano !== null && !(Number.isInteger(veiculo_ano) && veiculo_ano >= 1900)) {
    return { erro: "O ano do veículo é inválido." };
  }
  if (veiculo_valor_fipe_centavos === null || veiculo_valor_fipe_centavos <= 0) {
    return { erro: "Informe o valor FIPE do veículo." };
  }
  if (veiculo_uf && !(UFS as readonly string[]).includes(veiculo_uf)) {
    return { erro: "Escolha um estado válido." };
  }

  const campos = {
    cliente_nome,
    cliente_celular,
    cliente_email,
    veiculo_placa,
    veiculo_tipo,
    veiculo_marca,
    veiculo_modelo,
    veiculo_ano,
    veiculo_valor_fipe_centavos,
    veiculo_uf,
    veiculo_fipe_codigo: texto("veiculo_fipe_codigo") || null,
    veiculo_fipe_referencia: texto("veiculo_fipe_referencia") || null,
  };

  if (baseEscolhida) {
    const { data: base } = await supabase.from("bases").select("id").eq("id", baseEscolhida).maybeSingle();
    if (!base) return { erro: "Essa base não existe mais. Escolha outra." };
  }

  let destino: string;
  if (id) {
    const { error } = await supabase
      .from("negociacoes")
      .update(baseEscolhida ? { ...campos, base_id: baseEscolhida } : campos)
      .eq("id", id);
    if (error) return { erro: "Não deu pra salvar a negociação. Tente de novo." };
    await supabase.from("negociacao_eventos").insert({
      negociacao_id: id,
      tipo: "dados_editados",
      descricao: "Dados do cliente ou do veículo atualizados",
      criado_por: perfil.id,
    });
    destino = id;
  } else {
    const base_id = baseEscolhida ?? perfil.base_id;
    if (!base_id) {
      return { erro: "Seu usuário está sem base. Peça ao administrador pra definir a sua base." };
    }
    const { data, error } = await supabase
      .from("negociacoes")
      .insert({ ...campos, vendedor_id: perfil.id, base_id })
      .select("id")
      .single();
    if (error || !data) return { erro: "Não deu pra criar a negociação. Tente de novo." };
    await supabase.from("negociacao_eventos").insert({
      negociacao_id: data.id,
      tipo: "criada",
      descricao: "Negociação criada",
      criado_por: perfil.id,
    });
    destino = data.id;
  }

  refresh();
  redirect(`/negociacoes/${destino}/cotar`);
}

function dataDaCotacao(ajustes: Ajustes): { data: string } | { erro: string } {
  const hoje = hojeEmBrasilia();
  if (!ajustes.data) return { data: hoje };
  // A data é uma entrada da cotação como qualquer outra (R4): pode ser um dia
  // passado ou futuro, e vale a tabela vigente nesse dia.
  if (!dataValida(ajustes.data)) return { erro: "A data da cotação é inválida." };
  return { data: ajustes.data };
}

/** Garante o formato do que veio do navegador; os valores quem confere é o motor. */
function limparAjustes(ajustes: Ajustes): Ajustes {
  const ehObjeto = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

  // Adicionais: por plano, uma lista de textos. Qualquer outra coisa é descartada.
  const adicionais: Record<string, string[]> = {};
  if (ehObjeto(ajustes?.adicionais)) {
    for (const [plano, lista] of Object.entries(ajustes.adicionais)) {
      if (Array.isArray(lista)) adicionais[plano] = lista.filter((a) => typeof a === "string");
    }
  }

  return {
    data: typeof ajustes?.data === "string" && ajustes.data ? ajustes.data : null,
    plano: typeof ajustes?.plano === "string" && ajustes.plano ? ajustes.plano : null,
    adicionais,
    adesoes: ehObjeto(ajustes?.adesoes) ? (ajustes.adesoes as Record<string, number>) : {},
    cupom_pct: ajustes?.cupom_pct ?? null,
  };
}

/** Calcula a cotação sem gravar: é o que a tela de cotar mostra a cada ajuste. */
export async function simularCotacao(
  negociacaoId: string,
  ajustesBrutos: Ajustes,
): Promise<{ resultado: ResultadoCotacao; data: string }> {
  const { supabase } = await exigirUsuario();
  const ajustes = limparAjustes(ajustesBrutos);
  const dia = dataDaCotacao(ajustes);
  if ("erro" in dia) {
    return {
      resultado: { status: "erro", codigo: "entrada_invalida", mensagem: dia.erro },
      data: hojeEmBrasilia(),
    };
  }

  const { data: negociacao } = await supabase
    .from("negociacoes")
    .select("*")
    .eq("id", negociacaoId)
    .maybeSingle<Negociacao>();
  if (!negociacao) {
    return {
      resultado: { status: "erro", codigo: "entrada_invalida", mensagem: "Negociação não encontrada." },
      data: dia.data,
    };
  }

  const catalogo = await carregarCatalogo(supabase, negociacao.veiculo_marca);
  return { resultado: cotar(catalogo, montarEntrada(negociacao, ajustes, dia.data)), data: dia.data };
}

/**
 * Gera a cotação: recalcula tudo no servidor e grava o retrato (R26).
 * O navegador só manda os ajustes; o preço nunca vem dele.
 */
export async function gerarCotacao(
  negociacaoId: string,
  ajustesBrutos: Ajustes,
  /** O que a tela estava mostrando (impressaoDaCotacao). */
  visto?: string,
): Promise<{ erro: string; resultado?: ResultadoCotacao; data?: string }> {
  const { supabase, perfil } = await exigirUsuario();
  const ajustes = limparAjustes(ajustesBrutos);
  const dia = dataDaCotacao(ajustes);
  if ("erro" in dia) return { erro: dia.erro };

  // Lido com a sessão de quem pediu: se a negociação não é dele, não vem nada.
  const { data: negociacao } = await supabase
    .from("negociacoes")
    .select("*")
    .eq("id", negociacaoId)
    .maybeSingle<Negociacao>();
  if (!negociacao) return { erro: "Negociação não encontrada." };
  if (negociacao.etapa === "venda" || negociacao.etapa === "perdida") {
    return { erro: "Essa negociação está fechada. Reabra a negociação pra cotar de novo." };
  }

  // O catálogo, o dono da negociação e a base não dependem um do outro: vão juntos.
  const [catalogo, { data: vendedor }, { data: base }] = await Promise.all([
    carregarCatalogo(supabase, negociacao.veiculo_marca),
    supabase
      .from("perfis")
      .select("id, nome, whatsapp, email")
      .eq("id", negociacao.vendedor_id)
      .maybeSingle(),
    supabase.from("bases").select("id, nome").eq("id", negociacao.base_id).maybeSingle(),
  ]);
  const entrada = montarEntrada(negociacao, ajustes, dia.data);
  const resultado = cotar(catalogo, entrada);
  if (resultado.status === "erro") return { erro: resultado.mensagem, resultado, data: dia.data };

  // A cotação gravada não muda mais, então ela só é gravada se for a que o
  // vendedor estava vendo. Se os dados do veículo, a tabela de preços ou o dia
  // mudaram depois que a tela abriu, a tela recebe os valores novos primeiro.
  if (typeof visto === "string" && visto !== impressaoDaCotacao(resultado, dia.data)) {
    return {
      erro: "Os valores mudaram desde que esta tela foi aberta. Confira os valores novos e gere a cotação de novo.",
      resultado,
      data: dia.data,
    };
  }

  const retrato: Retrato = {
    versao: 1,
    gerada_em: new Date().toISOString(),
    entrada,
    resultado,
    cliente: {
      nome: negociacao.cliente_nome,
      celular: negociacao.cliente_celular,
      email: negociacao.cliente_email,
    },
    veiculo: {
      placa: negociacao.veiculo_placa,
      tipo: negociacao.veiculo_tipo,
      marca: negociacao.veiculo_marca,
      modelo: negociacao.veiculo_modelo,
      ano_modelo: negociacao.veiculo_ano,
      valor_fipe_centavos: Number(negociacao.veiculo_valor_fipe_centavos),
      uf: negociacao.veiculo_uf,
      fipe_codigo: negociacao.veiculo_fipe_codigo,
      fipe_referencia: negociacao.veiculo_fipe_referencia,
    },
    // O contato da proposta é o do dono da negociação, inteiro. Não se mistura
    // o nome de um com o WhatsApp de outro quando o administrador cota por ele.
    vendedor: vendedor
      ? { id: vendedor.id, nome: vendedor.nome, whatsapp: vendedor.whatsapp, email: vendedor.email }
      : { id: perfil.id, nome: perfil.nome, whatsapp: perfil.whatsapp, email: perfil.email },
    cotado_por: { id: perfil.id, nome: perfil.nome },
    base: { id: negociacao.base_id, nome: base?.nome ?? negociacao.base_id },
  };

  const escolhido =
    resultado.status === "ok" ? resultado.planos.find((p) => p.selecionado) : undefined;

  // A gravação usa a chave de serviço: não existe permissão de escrita em
  // cotações pra nenhum usuário, então não dá pra forjar uma pelo navegador.
  const { data: cotacao, error } = await criarClienteAdmin()
    .from("cotacoes")
    .insert({
      negociacao_id: negociacao.id,
      status: resultado.status,
      criado_por: perfil.id,
      data: dia.data,
      valida_ate: resultado.status === "ok" ? resultado.valida_ate : null,
      regional: resultado.regional,
      tabela: resultado.tabela,
      categoria: resultado.categoria,
      faixa_de_centavos: resultado.status === "ok" ? resultado.faixa[0] : null,
      faixa_ate_centavos: resultado.status === "ok" ? resultado.faixa[1] : null,
      valor_fipe_centavos: entrada.valor_fipe_centavos,
      motivo: resultado.status === "fora_da_tabela" ? resultado.motivo : null,
      plano_escolhido: escolhido?.plano ?? null,
      mensalidade_final_centavos: escolhido?.mensalidade_final_centavos ?? null,
      adesao_original_centavos:
        resultado.status === "ok" ? resultado.adesao_original_centavos : null,
      adesao_final_centavos: resultado.status === "ok" ? resultado.adesao_final_centavos : null,
      participacao_centavos:
        resultado.status === "ok" ? resultado.participacao.valor_centavos : null,
      cupom_pct: resultado.status === "ok" ? resultado.cupom_pct : null,
      retrato,
    })
    .select("id, numero")
    .single();
  if (error || !cotacao) return { erro: "Não deu pra gravar a cotação. Tente de novo." };

  const descricao =
    resultado.status === "ok"
      ? escolhido
        ? `Cotação nº ${numeroDaCotacao(cotacao.numero)}: ${escolhido.nome}, ${formatarReais(escolhido.mensalidade_final_centavos)}/mês`
        : `Cotação nº ${numeroDaCotacao(cotacao.numero)}: ${resultado.planos.map((p) => p.nome).join(" e ")}, sem plano escolhido`
      : `Cotação nº ${numeroDaCotacao(cotacao.numero)} fora da tabela: ${MOTIVOS_FORA_DA_TABELA[resultado.motivo] ?? resultado.motivo}`;

  // A cotação já está gravada; o registro no histórico e a subida no funil vão juntos.
  await Promise.all([
    supabase.from("negociacao_eventos").insert({
      negociacao_id: negociacao.id,
      tipo: "cotacao_gerada",
      descricao,
      cotacao_id: cotacao.id,
      criado_por: perfil.id,
    }),
    supabase
      .from("negociacoes")
      .update(
        negociacao.etapa === "novo_lead"
          ? { etapa: "cotacao" }
          : // Só pra subir no funil como a negociação mexida mais recentemente.
            { atualizado_em: new Date().toISOString() },
      )
      .eq("id", negociacao.id),
  ]);

  refresh();
  redirect(`/negociacoes/${negociacao.id}?cotacao=${cotacao.id}`);
}

/** Move a negociação de etapa no funil. */
export async function moverEtapa(
  negociacaoId: string,
  etapa: string,
  motivoPerda?: string | null,
): Promise<EstadoDaAcao> {
  const { supabase, perfil } = await exigirUsuario();
  if (!ETAPAS.some((e) => e.id === etapa)) return { erro: "Etapa inválida." };

  const { data: negociacao } = await supabase
    .from("negociacoes")
    .select("id, etapa")
    .eq("id", negociacaoId)
    .maybeSingle();
  if (!negociacao) return { erro: "Negociação não encontrada." };
  if (negociacao.etapa === etapa) return { ok: "A negociação já está nessa etapa." };

  const motivo = (motivoPerda ?? "").trim();
  if (etapa === "perdida" && !motivo) return { erro: "Diga o motivo da perda." };

  if (etapa === "venda") {
    const { data: ultima } = await supabase
      .from("cotacoes")
      .select("status, plano_escolhido")
      .eq("negociacao_id", negociacaoId)
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!ultima || ultima.status !== "ok" || !ultima.plano_escolhido) {
      return {
        erro: "Pra marcar a venda, a última cotação precisa ter o plano que o cliente escolheu. Gere uma cotação com o plano marcado.",
      };
    }
  }

  const { error } = await supabase
    .from("negociacoes")
    .update({ etapa, motivo_perda: etapa === "perdida" ? motivo : null })
    .eq("id", negociacaoId);
  if (error) return { erro: "Não deu pra mover a negociação. Tente de novo." };

  await supabase.from("negociacao_eventos").insert({
    negociacao_id: negociacaoId,
    tipo: "etapa_alterada",
    descricao:
      `De "${nomeDaEtapa(negociacao.etapa)}" para "${nomeDaEtapa(etapa)}"` +
      (etapa === "perdida" ? `: ${motivo}` : ""),
    criado_por: perfil.id,
  });

  refresh();
  return { ok: `Movida para ${nomeDaEtapa(etapa)}.` };
}

/**
 * Registra que a proposta foi enviada ao cliente. Se a negociação ainda estava
 * em "Cotação", ela anda pra "Em negociação": proposta na mão do cliente.
 */
export async function registrarEnvio(cotacaoId: string): Promise<EstadoDaAcao> {
  const { supabase, perfil } = await exigirUsuario();
  const [{ data: cotacao }, { data: envios }] = await Promise.all([
    supabase
      .from("cotacoes")
      .select("id, numero, negociacao_id, negociacoes(etapa)")
      .eq("id", cotacaoId)
      .maybeSingle<{
        id: string;
        numero: number;
        negociacao_id: string;
        negociacoes: { etapa: string } | null;
      }>(),
    supabase
      .from("negociacao_eventos")
      .select("criado_em")
      .eq("cotacao_id", cotacaoId)
      .eq("tipo", "proposta_enviada")
      .order("criado_em", { ascending: false })
      .limit(1),
  ]);
  if (!cotacao) return { erro: "Cotação não encontrada." };

  // Reabrir o WhatsApp da mesma proposta no mesmo dia não é outro envio.
  const hoje = hojeEmBrasilia();
  const jaEnviadaHoje = (envios ?? []).some((e) => diaEmBrasilia(e.criado_em) === hoje);
  const etapa = cotacao.negociacoes?.etapa;
  const anda = etapa === "cotacao" || etapa === "novo_lead";

  const gravacoes: PromiseLike<unknown>[] = [];
  if (!jaEnviadaHoje) {
    gravacoes.push(
      supabase.from("negociacao_eventos").insert({
        negociacao_id: cotacao.negociacao_id,
        tipo: "proposta_enviada",
        descricao: `Proposta nº ${numeroDaCotacao(cotacao.numero)} enviada pelo WhatsApp`,
        cotacao_id: cotacao.id,
        criado_por: perfil.id,
      }),
    );
  }
  if (anda) {
    gravacoes.push(
      supabase.from("negociacoes").update({ etapa: "em_negociacao" }).eq("id", cotacao.negociacao_id),
      supabase.from("negociacao_eventos").insert({
        negociacao_id: cotacao.negociacao_id,
        tipo: "etapa_alterada",
        descricao: `De "${nomeDaEtapa(etapa)}" para "Em negociação": proposta enviada`,
        criado_por: perfil.id,
      }),
    );
  }
  await Promise.all(gravacoes);

  refresh();
  return { ok: "Envio registrado." };
}
