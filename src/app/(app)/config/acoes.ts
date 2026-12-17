"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin, type EstadoDaAcao } from "@/lib/auth";
import { celularNacional, formatarReais, reaisParaCentavos, slug, UFS } from "@/lib/formato";
import { dataValida } from "@/lib/motor/normalizar";
import { criarClienteAdmin } from "@/lib/supabase/admin";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();
const lista = (dados: FormData, campo: string) => dados.getAll(campo).map(String).filter(Boolean);

function atualizar() {
  refresh();
}

/** Traduz os erros mais comuns do banco pra quem está na tela. */
function traduzir(mensagem: string, padrao: string): string {
  if (/duplicate key|already exists/i.test(mensagem)) return "Já existe um cadastro com esse nome.";
  if (/update or delete on table/i.test(mensagem)) {
    return "Não dá pra apagar: esse cadastro está em uso em outro lugar do sistema.";
  }
  if (/violates foreign key/i.test(mensagem)) {
    return "Esse cadastro aponta pra algo que não existe mais. Recarregue a página e tente de novo.";
  }
  if (/violates check constraint/i.test(mensagem)) {
    return "Há um valor inválido: confira se não tem valor negativo nem data de fim antes da de início.";
  }
  if (/row-level security|permission denied/i.test(mensagem)) {
    return "Só o administrador pode fazer isso.";
  }
  return padrao;
}

// --- Regionais ---------------------------------------------------------------

export async function salvarRegional(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const nome = texto(dados, "nome");
  const ufs = lista(dados, "ufs").filter((uf) => (UFS as readonly string[]).includes(uf));
  if (nome.length < 2) return { erro: "Informe o nome da regional." };

  let id = texto(dados, "id");
  if (id) {
    const { error } = await supabase.from("regionais").update({ nome }).eq("id", id);
    if (error) return { erro: traduzir(error.message, "Não deu pra salvar a regional.") };
  } else {
    id = slug(nome);
    if (!id) return { erro: "Informe um nome com letras." };
    const { error } = await supabase.from("regionais").insert({ id, nome });
    if (error) return { erro: traduzir(error.message, "Não deu pra criar a regional.") };
  }

  // Cada estado é de uma regional só: marcar aqui tira de onde estava.
  if (ufs.length) {
    const { error } = await supabase
      .from("regionais_ufs")
      .upsert(ufs.map((uf) => ({ uf, regional_id: id })), { onConflict: "uf" });
    if (error) return { erro: "Não deu pra salvar os estados da regional." };
  }
  let apagar = supabase.from("regionais_ufs").delete().eq("regional_id", id);
  if (ufs.length) apagar = apagar.not("uf", "in", `(${ufs.join(",")})`);
  const { error } = await apagar;
  if (error) return { erro: "Não deu pra salvar os estados da regional." };

  atualizar();
  return { ok: "Regional salva." };
}

export async function excluirRegional(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("regionais").delete().eq("id", texto(dados, "id"));
  if (error) {
    return {
      erro: "Não dá pra apagar: há tabelas de preços nessa regional. Apague as tabelas primeiro.",
    };
  }
  atualizar();
  return { ok: "Regional apagada." };
}

// --- Bases -------------------------------------------------------------------

export async function salvarBase(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const nome = texto(dados, "nome");
  const publico = texto(dados, "publico") === "externo" ? "externo" : "interno";
  const regionais = lista(dados, "regionais");
  if (nome.length < 2) return { erro: "Informe o nome da base." };

  let id = texto(dados, "id");
  if (id) {
    const { error } = await supabase.from("bases").update({ nome, publico }).eq("id", id);
    if (error) return { erro: traduzir(error.message, "Não deu pra salvar a base.") };
  } else {
    id = slug(nome).replace(/_/g, "-");
    if (!id) return { erro: "Informe um nome com letras." };
    const { error } = await supabase.from("bases").insert({ id, nome, publico });
    if (error) return { erro: traduzir(error.message, "Não deu pra criar a base.") };
  }

  const { error: erroApagar } = await supabase.from("bases_regionais").delete().eq("base_id", id);
  if (erroApagar) return { erro: "Não deu pra salvar as regionais da base." };
  if (regionais.length) {
    const { error } = await supabase
      .from("bases_regionais")
      .insert(regionais.map((regional_id) => ({ base_id: id, regional_id })));
    if (error) return { erro: "Não deu pra salvar as regionais da base." };
  }

  atualizar();
  return { ok: "Base salva." };
}

export async function excluirBase(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("bases").delete().eq("id", texto(dados, "id"));
  if (error) return { erro: "Não dá pra apagar: há negociações nessa base." };
  atualizar();
  return { ok: "Base apagada." };
}

// --- Serviços ----------------------------------------------------------------

export async function salvarServico(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const nome = texto(dados, "nome");
  const tipo = texto(dados, "tipo") === "assistencia" ? "assistencia" : "beneficio";
  const descricao = texto(dados, "descricao") || null;
  if (nome.length < 2) return { erro: "Informe o nome do serviço." };

  const id = texto(dados, "id");
  const { error } = id
    ? await supabase.from("servicos").update({ nome, tipo, descricao }).eq("id", id)
    : await supabase.from("servicos").insert({ id: slug(nome), nome, tipo, descricao });
  if (error) return { erro: traduzir(error.message, "Não deu pra salvar o serviço.") };

  atualizar();
  return { ok: "Serviço salvo." };
}

export async function excluirServico(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("servicos").delete().eq("id", texto(dados, "id"));
  if (error) return { erro: traduzir(error.message, "Não deu pra apagar o serviço.") };
  atualizar();
  return { ok: "Serviço apagado. Ele saiu de todos os planos." };
}

// --- Adicionais --------------------------------------------------------------

export async function salvarAdicional(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const nome = texto(dados, "nome");
  const preco = reaisParaCentavos(texto(dados, "preco"));
  if (nome.length < 2) return { erro: "Informe o nome do adicional." };
  if (preco === null || preco < 0) return { erro: "Informe o preço do adicional (pode ser zero)." };

  let id = texto(dados, "id");
  const conflita_com = lista(dados, "conflita_com").filter((x) => x !== id);
  if (id) {
    const { error } = await supabase
      .from("adicionais")
      .update({ nome, preco_centavos: preco, conflita_com })
      .eq("id", id);
    if (error) return { erro: traduzir(error.message, "Não deu pra salvar o adicional.") };
    // O preço que vale na cotação é o da composição do plano (R19).
    if (dados.get("aplicar_nos_planos") === "on") {
      const { error: erroPlanos } = await supabase
        .from("planos_adicionais")
        .update({ preco_centavos: preco })
        .eq("adicional_id", id);
      if (erroPlanos) return { erro: "O adicional foi salvo, mas o preço nos planos não mudou." };
    }
  } else {
    id = slug(nome);
    if (!id) return { erro: "Informe um nome com letras." };
    const { error } = await supabase
      .from("adicionais")
      .insert({ id, nome, preco_centavos: preco, conflita_com });
    if (error) return { erro: traduzir(error.message, "Não deu pra criar o adicional.") };
  }

  // O conflito vale nos dois sentidos: grava espelhado nos outros adicionais.
  const { data: outros } = await supabase
    .from("adicionais")
    .select("id, conflita_com")
    .neq("id", id);
  for (const outro of outros ?? []) {
    const atual: string[] = outro.conflita_com ?? [];
    const deveTer = conflita_com.includes(outro.id);
    if (deveTer === atual.includes(id)) continue;
    await supabase
      .from("adicionais")
      .update({ conflita_com: deveTer ? [...atual, id] : atual.filter((x) => x !== id) })
      .eq("id", outro.id);
  }

  atualizar();
  return { ok: "Adicional salvo." };
}

export async function excluirAdicional(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("adicionais").delete().eq("id", texto(dados, "id"));
  if (error) return { erro: traduzir(error.message, "Não deu pra apagar o adicional.") };
  atualizar();
  return { ok: "Adicional apagado. Ele saiu de todos os planos." };
}

// --- Planos ------------------------------------------------------------------

const TIPOS = ["carro", "moto", "caminhao"];

export async function criarPlano(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const nome = texto(dados, "nome");
  const tipo_veiculo = texto(dados, "tipo_veiculo");
  if (nome.length < 2) return { erro: "Informe o nome do plano." };
  if (!TIPOS.includes(tipo_veiculo)) return { erro: "Escolha o tipo de veículo do plano." };
  const id = slug(nome);
  if (!id) return { erro: "Informe um nome com letras." };

  const { data: ultimo } = await supabase
    .from("planos")
    .select("ordem")
    .order("ordem", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("planos").insert({
    id,
    nome,
    descricao: texto(dados, "descricao") || null,
    tipo_veiculo,
    ordem: (ultimo?.ordem ?? 0) + 10,
  });
  if (error) return { erro: traduzir(error.message, "Não deu pra criar o plano.") };

  atualizar();
  redirect(`/config/planos/${id}`);
}

export interface PlanoParaSalvar {
  id: string;
  nome: string;
  descricao: string;
  tipo_veiculo: string;
  ordem: number;
  regionais: string[];
  composicao: Record<
    string,
    {
      servicos: { servico: string; detalhe: string }[];
      adicionais: { adicional: string; preco_centavos: number }[];
    }
  >;
}

export async function salvarPlano(plano: PlanoParaSalvar): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  if (plano.nome.trim().length < 2) return { erro: "Informe o nome do plano." };
  if (!TIPOS.includes(plano.tipo_veiculo)) return { erro: "Escolha o tipo de veículo do plano." };
  if (!Number.isInteger(plano.ordem)) return { erro: "A ordem precisa ser um número inteiro." };
  for (const comp of Object.values(plano.composicao)) {
    for (const a of comp.adicionais) {
      if (!Number.isInteger(a.preco_centavos) || a.preco_centavos < 0) {
        return { erro: "Confira os preços dos adicionais: precisam ser de zero pra cima." };
      }
    }
  }

  const { error } = await supabase.rpc("salvar_plano", {
    p_id: plano.id,
    p_nome: plano.nome.trim(),
    p_descricao: plano.descricao.trim() || null,
    p_tipo_veiculo: plano.tipo_veiculo,
    p_ordem: plano.ordem,
    p_regionais: plano.regionais,
    p_composicao: plano.composicao,
  });
  if (error) return { erro: traduzir(error.message, "Não deu pra salvar o plano.") };

  atualizar();
  return { ok: "Plano salvo. As próximas cotações já usam essa composição." };
}

export async function excluirPlano(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("planos").delete().eq("id", texto(dados, "id"));
  if (error) return { erro: traduzir(error.message, "Não deu pra apagar o plano.") };
  atualizar();
  redirect("/config/planos");
}

// --- Tabelas de preços -------------------------------------------------------

/**
 * O código da tabela é "regional-data de início" e não muda quando o início é
 * editado depois. Por isso a criação pode esbarrar em duas coisas diferentes:
 * outra tabela começando no mesmo dia, ou uma tabela criada com essa data cujo
 * início foi mudado. Cada uma tem a sua explicação.
 */
async function tabelaRepetida(
  mensagem: string,
  comecaNesseDia: () => Promise<boolean>,
): Promise<string | null> {
  if (!/duplicate key/i.test(mensagem)) return null;
  // Com as duas coisas repetidas o banco reclama primeiro do código, então é
  // preciso olhar se alguma tabela da regional começa mesmo nesse dia.
  if (/tabelas_pkey/.test(mensagem) && !(await comecaNesseDia())) {
    return "Já existe uma tabela dessa regional criada com essa data, mesmo que o início dela tenha mudado depois. Crie com outra data e ajuste o início no editor.";
  }
  return "Já existe uma tabela dessa regional começando nesse dia.";
}

export async function criarTabela(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const origem = texto(dados, "origem");
  const regional = texto(dados, "regional");
  const vigente_de = texto(dados, "vigente_de");
  let nome = texto(dados, "nome");
  if (!dataValida(vigente_de)) return { erro: "Informe a data de início da vigência." };

  let id: string;
  const comecaNesseDia = (regionalId: string) => async () => {
    const { count } = await supabase
      .from("tabelas")
      .select("id", { count: "exact", head: true })
      .eq("regional_id", regionalId)
      .eq("vigente_de", vigente_de);
    return (count ?? 0) > 0;
  };
  if (origem) {
    const { data: o } = await supabase
      .from("tabelas")
      .select("regional_id, vigente_de, regionais(nome)")
      .eq("id", origem)
      .maybeSingle<{ regional_id: string; vigente_de: string; regionais: { nome: string } | null }>();
    if (!o) return { erro: "Tabela de origem não encontrada." };
    if (dados.get("encerrar_origem") === "on" && vigente_de <= o.vigente_de) {
      return {
        erro: "Pra encerrar a tabela de origem na véspera, a nova vigência precisa começar depois do início dela. Mude a data ou desmarque o encerramento.",
      };
    }
    id = `${o.regional_id}-${vigente_de}`;
    nome ||= `Tabela ${vigente_de.slice(0, 4)} — ${o.regionais?.nome ?? o.regional_id} (${vigente_de.slice(8)}/${vigente_de.slice(5, 7)})`;
    const { error } = await supabase.rpc("duplicar_tabela", {
      p_origem: origem,
      p_id: id,
      p_nome: nome,
      p_vigente_de: vigente_de,
      p_encerrar_origem: dados.get("encerrar_origem") === "on",
    });
    if (error) {
      return {
        erro:
          (await tabelaRepetida(error.message, comecaNesseDia(o.regional_id))) ??
          traduzir(error.message, "Não deu pra duplicar a tabela."),
      };
    }
  } else {
    const lista_de_veiculos = texto(dados, "lista_de_veiculos");
    if (!regional) return { erro: "Escolha a regional." };
    if (!lista_de_veiculos) return { erro: "Escolha a lista de veículos." };
    if (nome.length < 2) return { erro: "Informe o nome da tabela." };
    const adesao = texto(dados, "adesao_padrao") ? reaisParaCentavos(texto(dados, "adesao_padrao")) : 0;
    if (adesao === null || adesao < 0) return { erro: "A adesão padrão precisa ser um valor em reais, sem sinal de menos." };
    id = `${regional}-${vigente_de}`;
    const { error } = await supabase.from("tabelas").insert({
      id,
      regional_id: regional,
      nome,
      vigente_de,
      vigente_ate: null,
      adesao_padrao_centavos: adesao,
      lista_de_veiculos,
    });
    if (error) {
      return {
        erro:
          (await tabelaRepetida(error.message, comecaNesseDia(regional))) ??
          traduzir(error.message, "Não deu pra criar a tabela."),
      };
    }
  }

  atualizar();
  redirect(`/config/tabelas/${id}`);
}

export interface FaixaParaSalvar {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao_tipo: "fixa" | "percentual";
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number>;
}

export interface TabelaParaSalvar {
  id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  faixas: FaixaParaSalvar[];
}

const inteiroPositivo = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0;

export async function salvarTabela(tabela: TabelaParaSalvar): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  if (tabela.nome.trim().length < 2) return { erro: "Informe o nome da tabela." };
  if (!dataValida(tabela.vigente_de)) return { erro: "Informe o início da vigência." };
  if (tabela.vigente_ate && !dataValida(tabela.vigente_ate)) {
    return { erro: "O fim da vigência é inválido." };
  }
  if (tabela.vigente_ate && tabela.vigente_ate < tabela.vigente_de) {
    return { erro: "O fim da vigência não pode ser antes do início." };
  }
  if (!inteiroPositivo(tabela.adesao_padrao_centavos)) {
    return { erro: "Informe a adesão padrão da tabela." };
  }

  // Confere faixa por faixa e depois se alguma se sobrepõe na mesma categoria.
  // A mensagem aponta a faixa do jeito que ela aparece na tela: a categoria (a aba) e os valores.
  const { data: categorias } = await supabase.from("categorias").select("id, nome");
  const nomeDaCategoria = (id: string) => categorias?.find((c) => c.id === id)?.nome ?? id;
  const reais = (centavos: unknown) => (inteiroPositivo(centavos) ? formatarReais(centavos) : "?");
  const porCategoria = new Map<string, FaixaParaSalvar[]>();
  for (const f of tabela.faixas) {
    if (!f.categoria) return { erro: "Há uma faixa sem categoria. Escolha a categoria dela." };
    const onde = `${nomeDaCategoria(f.categoria)}, faixa de ${reais(f.fipe_de_centavos)} até ${reais(f.fipe_ate_centavos)}`;
    if (!inteiroPositivo(f.fipe_de_centavos) || !inteiroPositivo(f.fipe_ate_centavos) || f.fipe_ate_centavos === 0) {
      return { erro: `${onde}: informe o valor FIPE de e até.` };
    }
    if (f.fipe_ate_centavos < f.fipe_de_centavos) {
      return { erro: `${onde}: o "até" não pode ser menor que o "de".` };
    }
    if (f.adesao_centavos !== null && !inteiroPositivo(f.adesao_centavos)) {
      return { erro: `${onde}: a adesão é inválida.` };
    }
    if (f.participacao_tipo === "fixa" && !inteiroPositivo(f.participacao_centavos)) {
      return { erro: `${onde}: informe o valor da participação fixa.` };
    }
    if (f.participacao_tipo === "percentual" && !inteiroPositivo(f.participacao_bps)) {
      return { erro: `${onde}: informe o percentual da participação.` };
    }
    for (const valor of Object.values(f.mensalidades)) {
      if (!inteiroPositivo(valor)) return { erro: `${onde}: confira as mensalidades.` };
    }
    porCategoria.set(f.categoria, [...(porCategoria.get(f.categoria) ?? []), f]);
  }
  for (const [categoria, faixas] of porCategoria) {
    const ordenadas = [...faixas].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
    for (let i = 1; i < ordenadas.length; i++) {
      if (ordenadas[i].fipe_de_centavos <= ordenadas[i - 1].fipe_ate_centavos) {
        return {
          erro: `${nomeDaCategoria(categoria)}: a faixa que começa em ${formatarReais(ordenadas[i].fipe_de_centavos)} se sobrepõe à que vai até ${formatarReais(ordenadas[i - 1].fipe_ate_centavos)}. Cada valor FIPE só pode cair numa faixa.`,
        };
      }
    }
  }

  const { error: erroTabela } = await supabase
    .from("tabelas")
    .update({
      nome: tabela.nome.trim(),
      vigente_de: tabela.vigente_de,
      vigente_ate: tabela.vigente_ate || null,
      adesao_padrao_centavos: tabela.adesao_padrao_centavos,
      lista_de_veiculos: tabela.lista_de_veiculos,
    })
    .eq("id", tabela.id);
  if (erroTabela) {
    return {
      erro: /duplicate key/i.test(erroTabela.message)
        ? "Já existe uma tabela dessa regional começando nesse dia."
        : traduzir(erroTabela.message, "Não deu pra salvar a tabela."),
    };
  }

  const { error } = await supabase.rpc("salvar_faixas", {
    p_tabela: tabela.id,
    p_faixas: tabela.faixas.map((f) => ({
      ...f,
      participacao_centavos: f.participacao_tipo === "fixa" ? f.participacao_centavos : null,
      participacao_bps: f.participacao_tipo === "percentual" ? f.participacao_bps : null,
    })),
  });
  if (error) return { erro: traduzir(error.message, "Não deu pra salvar as faixas.") };

  atualizar();
  return { ok: "Tabela salva. As cotações já geradas não mudam; as novas usam esses valores." };
}

export async function excluirTabela(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("tabelas").delete().eq("id", texto(dados, "id"));
  if (error) return { erro: traduzir(error.message, "Não deu pra apagar a tabela.") };
  atualizar();
  redirect("/config/tabelas");
}

// --- Usuários ----------------------------------------------------------------
// Criar e alterar usuário exige a chave de serviço; ela só existe no servidor.

export async function salvarUsuario(_e: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const { perfil: eu } = await exigirAdmin();
  const admin = criarClienteAdmin();

  const id = texto(dados, "id");
  const nome = texto(dados, "nome");
  const email = texto(dados, "email").toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  const perfil = texto(dados, "perfil") === "admin" ? "admin" : "vendedor";
  const base_id = texto(dados, "base_id") || null;
  const whatsapp = celularNacional(texto(dados, "whatsapp")) || null;
  const ativo = dados.get("ativo") === "on";

  if (nome.length < 2) return { erro: "Informe o nome." };
  if (!base_id) return { erro: "Escolha a base do usuário: é ela que define o que ele pode cotar." };
  // A proposta precisa dizer como falar com o vendedor: é por aqui. Só quem está
  // sendo desativado passa sem número: o administrador pode não saber o dele.
  if (!whatsapp && (!id || ativo)) {
    return { erro: "Informe o WhatsApp com DDD: é por ele que o cliente fala com o vendedor na proposta." };
  }
  if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 11)) {
    return { erro: "O WhatsApp precisa ter DDD e número." };
  }
  if (senha && senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };

  if (id) {
    if (id === eu.id && (perfil !== "admin" || !ativo)) {
      return { erro: "Você não pode tirar o seu próprio acesso de administrador." };
    }
    if (senha) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: senha });
      if (error) return { erro: "Não deu pra trocar a senha." };
    }
    const { error } = await admin
      .from("perfis")
      // Campo vazio (só passa ao desativar) não apaga o número que já estava gravado.
      .update({ nome, perfil, base_id, ativo, ...(whatsapp ? { whatsapp } : {}) })
      .eq("id", id);
    if (error) return { erro: "Não deu pra salvar o usuário." };
    atualizar();
    return { ok: "Usuário salvo." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: "Informe um e-mail válido." };
  if (!senha) return { erro: "Defina uma senha inicial (pelo menos 8 caracteres)." };

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error || !data.user) {
    return {
      erro: /already|registered|exists/i.test(error?.message ?? "")
        ? "Já existe um usuário com esse e-mail."
        : "Não deu pra criar o usuário.",
    };
  }
  const { error: erroPerfil } = await admin
    .from("perfis")
    .upsert({ id: data.user.id, nome, email, perfil, base_id, whatsapp, ativo: true });
  if (erroPerfil) return { erro: "O usuário foi criado, mas o perfil não foi salvo." };

  atualizar();
  return { ok: `Usuário criado. Passe o e-mail e a senha pra ${nome.split(" ")[0]}.` };
}
