import { dataValida, dividirMeioPraCima, normalizar, somarDias } from "./normalizar";
import type {
  Catalogo,
  CodigoErro,
  CotacaoErro,
  CotacaoForaDaTabela,
  EntradaCotacao,
  Faixa,
  MotivoForaDaTabela,
  PlanoCotado,
  ResultadoCotacao,
  Tabela,
} from "./tipos";

/** Cupons aceitos (R22). */
export const CUPONS_VALIDOS = [5, 10, 15] as const;

/** Dias de validade da proposta (R25). */
export const DIAS_DE_VALIDADE = 7;

/** R5 — categorias em que cada tipo de veículo pode cair. */
const CATEGORIAS_POR_TIPO: Record<string, string[]> = {
  carro: ["carro", "importado", "caminhonete_especial", "van"],
  moto: ["moto"],
  caminhao: ["caminhao"],
};

const MENSAGENS_DE_ERRO: Record<CodigoErro, string> = {
  entrada_invalida: "Confira os dados informados.",
  base_inexistente: "A base informada não existe.",
  uf_sem_regional: "Esse estado não pertence a nenhuma regional.",
  uf_obrigatoria: "Escolha o estado de circulação.",
  regional_fora_da_base: "A sua base não atende a regional desse estado.",
  sem_tabela_vigente: "Não há tabela de preços vigente nessa data para a regional.",
  sem_plano_na_faixa: "Não há plano com preço para essa faixa de valor.",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo.",
  adicionais_conflitantes: "Dois adicionais marcados não podem ir juntos no mesmo plano.",
};

function erro(codigo: CodigoErro, mensagem?: string): CotacaoErro {
  return { status: "erro", codigo, mensagem: mensagem ?? MENSAGENS_DE_ERRO[codigo] };
}

function centavosEmReais(centavos: number): string {
  const reais = Math.trunc(centavos / 100);
  const resto = String(Math.abs(centavos % 100)).padStart(2, "0");
  return `R$ ${reais.toLocaleString("pt-BR")},${resto}`;
}

function inteiroNaoNegativo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor >= 0;
}

/** R11 — o teto da categoria é o maior `fipe_ate_centavos` dela na tabela. */
export function tetoDaCategoria(tabela: Tabela, categoria: string): number | null {
  const faixas = tabela.faixas.filter((f) => f.categoria === categoria);
  if (faixas.length === 0) return null;
  return Math.max(...faixas.map((f) => f.fipe_ate_centavos));
}

/** R4 — a tabela da regional vigente na data; se mais de uma, a de início mais recente. */
export function tabelaVigente(
  tabelas: Tabela[],
  regional: string,
  data: string,
): Tabela | null {
  const candidatas = tabelas.filter(
    (t) =>
      t.regional === regional &&
      t.vigente_de <= data &&
      (t.vigente_ate == null || t.vigente_ate === "" || data <= t.vigente_ate),
  );
  if (candidatas.length === 0) return null;
  return candidatas.reduce((a, b) => (b.vigente_de > a.vigente_de ? b : a));
}

interface Achado {
  categoria: string;
  anoMinimo: number | null;
  tipo: "versao" | "familia";
  tamanho: number;
  desempate: number;
}

/**
 * R5 a R8 — acha a categoria do veículo na lista da tabela.
 * Versão exata vence família; entre famílias vence a mais longa; se ainda
 * empatar entre categorias, vence a de menor `desempate`.
 */
export function acharCategoria(
  catalogo: Catalogo,
  tabela: Tabela,
  tipo: string,
  marca: string,
  modelo: string,
): { categoria: string; anoMinimo: number | null } | null {
  const lista = catalogo.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};
  const marcaNorm = normalizar(marca);
  const modeloNorm = normalizar(modelo);
  if (!marcaNorm || !modeloNorm) return null;

  const desempates = new Map(catalogo.categorias.map((c) => [c.id, c.desempate]));
  const achados: Achado[] = [];

  for (const categoria of CATEGORIAS_POR_TIPO[tipo] ?? []) {
    for (const item of lista[categoria] ?? []) {
      if (normalizar(item.marca) !== marcaNorm) continue;
      const base = {
        categoria,
        anoMinimo: item.ano_minimo ?? null,
        desempate: desempates.get(categoria) ?? Number.MAX_SAFE_INTEGER,
      };
      if (item.versoes.some((v) => normalizar(v) === modeloNorm)) {
        achados.push({ ...base, tipo: "versao", tamanho: modeloNorm.length });
      }
      for (const familia of item.familias) {
        const familiaNorm = normalizar(familia);
        if (familiaNorm && modeloNorm.startsWith(familiaNorm)) {
          achados.push({ ...base, tipo: "familia", tamanho: familiaNorm.length });
        }
      }
    }
  }

  if (achados.length === 0) return null;

  achados.sort((a, b) => {
    if (a.tipo !== b.tipo) return a.tipo === "versao" ? -1 : 1;
    if (a.tamanho !== b.tamanho) return b.tamanho - a.tamanho;
    return a.desempate - b.desempate;
  });
  return { categoria: achados[0].categoria, anoMinimo: achados[0].anoMinimo };
}

/** R15 e R17 — participação da faixa, em centavos. */
export function calcularParticipacao(faixa: Faixa, valorFipeCentavos: number) {
  if (faixa.participacao.tipo === "percentual") {
    const bps = faixa.participacao.bps;
    return {
      tipo: "percentual" as const,
      bps,
      valor_centavos: dividirMeioPraCima(valorFipeCentavos * bps, 10_000),
    };
  }
  return {
    tipo: "fixa" as const,
    bps: null,
    valor_centavos: faixa.participacao.centavos,
  };
}

/** R22 — mensalidade final com cupom, meio centavo pra cima. */
export function aplicarCupom(valorCentavos: number, cupomPct: number | null): number {
  if (!cupomPct) return valorCentavos;
  return dividirMeioPraCima(valorCentavos * (100 - cupomPct), 100);
}

/**
 * Calcula uma cotação. Função pura: recebe o catálogo e a entrada e devolve
 * erro, fora da tabela ou ok. As regras R1 a R26 estão no dados/playbook.md.
 */
export function cotar(catalogo: Catalogo, entrada: EntradaCotacao): ResultadoCotacao {
  // --- Entrada -----------------------------------------------------------
  if (!entrada || typeof entrada !== "object") return erro("entrada_invalida");
  if (!dataValida(entrada.data)) {
    return erro("entrada_invalida", "Informe a data da cotação.");
  }
  if (typeof entrada.tipo !== "string" || !Object.hasOwn(CATEGORIAS_POR_TIPO, entrada.tipo)) {
    return erro("entrada_invalida", "Informe o tipo do veículo: carro, moto ou caminhão.");
  }
  // Estado, marca e modelo são texto (ou vêm vazios); qualquer outra coisa é entrada inválida.
  const textoOuVazio = (valor: unknown) => valor == null || typeof valor === "string";
  if (!textoOuVazio(entrada.uf) || !textoOuVazio(entrada.marca) || !textoOuVazio(entrada.modelo)) {
    return erro("entrada_invalida", "Estado, marca e modelo precisam ser texto.");
  }
  for (const lista of Object.values(entrada.adicionais ?? {})) {
    if (!Array.isArray(lista)) {
      return erro("entrada_invalida", "Os adicionais marcados precisam vir em lista, por plano.");
    }
  }
  if (!inteiroNaoNegativo(entrada.valor_fipe_centavos)) {
    return erro("entrada_invalida", "Informe o valor FIPE do veículo.");
  }
  if (
    entrada.ano_modelo != null &&
    !(Number.isInteger(entrada.ano_modelo) && entrada.ano_modelo > 0)
  ) {
    return erro("entrada_invalida", "O ano do veículo é inválido.");
  }
  const cupomPct = entrada.cupom_pct ?? null;
  if (cupomPct !== null && !(CUPONS_VALIDOS as readonly number[]).includes(cupomPct)) {
    return erro("entrada_invalida", "O cupom precisa ser de 5, 10 ou 15%.");
  }
  const adesoes = entrada.adesoes ?? {};
  for (const valor of Object.values(adesoes)) {
    if (!inteiroNaoNegativo(valor)) {
      return erro("entrada_invalida", "A adesão combinada precisa ser de zero pra cima.");
    }
  }

  // --- R1 a R3: regional ---------------------------------------------------
  const base = catalogo.bases.find((b) => b.id === entrada.base);
  if (!base) return erro("base_inexistente");

  const uf = (entrada.uf ?? "").trim().toUpperCase();
  let regionalId: string;
  if (uf) {
    const regionalDaUf = catalogo.regionais.find((r) =>
      r.ufs.some((u) => u.trim().toUpperCase() === uf),
    );
    if (!regionalDaUf) return erro("uf_sem_regional");
    regionalId = regionalDaUf.id;
  } else {
    if (base.regionais.length !== 1) return erro("uf_obrigatoria");
    regionalId = base.regionais[0];
  }
  if (!base.regionais.includes(regionalId)) return erro("regional_fora_da_base");
  const regional = catalogo.regionais.find((r) => r.id === regionalId);
  if (!regional) return erro("regional_fora_da_base");

  // --- R4: tabela ----------------------------------------------------------
  const tabela = tabelaVigente(catalogo.tabelas, regionalId, entrada.data);
  if (!tabela) return erro("sem_tabela_vigente");

  const nomeDaCategoria = (id: string | null) =>
    id ? (catalogo.categorias.find((c) => c.id === id)?.nome ?? id) : null;

  const fora = (
    motivo: MotivoForaDaTabela,
    mensagem: string,
    categoria: string | null,
    extras: { teto_centavos?: number; cobre_desde?: number } = {},
  ): CotacaoForaDaTabela => ({
    status: "fora_da_tabela",
    regional: regional.id,
    regional_nome: regional.nome,
    tabela: tabela.id,
    tabela_nome: tabela.nome,
    categoria,
    categoria_nome: nomeDaCategoria(categoria),
    motivo,
    mensagem,
    teto_centavos: extras.teto_centavos ?? null,
    cobre_desde: extras.cobre_desde ?? null,
  });

  // --- R5 a R9: categoria --------------------------------------------------
  let categoria: string;
  if (entrada.tipo === "caminhao") {
    categoria = "caminhao";
  } else {
    const achado = acharCategoria(
      catalogo,
      tabela,
      entrada.tipo,
      entrada.marca,
      entrada.modelo,
    );
    if (!achado) {
      return fora("nao_coberto", "Sem plano disponível para esse veículo.", null);
    }
    categoria = achado.categoria;
    if (
      achado.anoMinimo != null &&
      entrada.ano_modelo != null &&
      entrada.ano_modelo < achado.anoMinimo
    ) {
      return fora(
        "ano_nao_coberto",
        `Essa marca só tem cobertura a partir do ano ${achado.anoMinimo}.`,
        categoria,
        { cobre_desde: achado.anoMinimo },
      );
    }
  }

  // --- R10 e R11: faixa e teto ---------------------------------------------
  const faixasDaCategoria = tabela.faixas.filter((f) => f.categoria === categoria);
  if (faixasDaCategoria.length === 0) {
    return fora(
      "sem_faixa",
      "Essa categoria de veículo não tem preço na tabela vigente.",
      categoria,
    );
  }
  const teto = Math.max(...faixasDaCategoria.map((f) => f.fipe_ate_centavos));
  const valorFipe = entrada.valor_fipe_centavos;
  if (valorFipe > teto) {
    return fora(
      "acima_do_teto",
      `Valor FIPE acima do teto de ${centavosEmReais(teto)} dessa categoria.`,
      categoria,
      { teto_centavos: teto },
    );
  }
  const faixa = faixasDaCategoria.find(
    (f) => f.fipe_de_centavos <= valorFipe && valorFipe <= f.fipe_ate_centavos,
  );
  if (!faixa) {
    return fora(
      "sem_faixa",
      "Não há faixa de preço para esse valor FIPE na tabela vigente.",
      categoria,
    );
  }

  // --- R12 e R13: planos ---------------------------------------------------
  const planosDisponiveis = catalogo.planos
    .filter(
      (p) =>
        typeof faixa.mensalidades[p.id] === "number" && p.regionais.includes(regionalId),
    )
    .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
  if (planosDisponiveis.length === 0) return erro("sem_plano_na_faixa");

  const planoEscolhido = entrada.plano || null;
  if (planoEscolhido && !planosDisponiveis.some((p) => p.id === planoEscolhido)) {
    return erro("plano_indisponivel");
  }

  // --- R14 e R15: adesão e participação --------------------------------------
  const adesaoDeTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;
  const participacao = calcularParticipacao(faixa, valorFipe);

  // --- R18 a R24: serviços, adicionais, cupom e adesão combinada -------------
  const servicosPorId = new Map(catalogo.servicos.map((s) => [s.id, s]));
  const adicionaisPorId = new Map(catalogo.adicionais.map((a) => [a.id, a]));
  const marcadosNaEntrada = entrada.adicionais ?? {};

  const planos: PlanoCotado[] = [];
  for (const plano of planosDisponiveis) {
    const composicao = plano.composicao[regionalId] ?? { servicos: [], adicionais: [] };

    const servicos = composicao.servicos.map((item) => {
      const nome = servicosPorId.get(item.servico)?.nome ?? item.servico;
      return item.detalhe ? `${nome} — ${item.detalhe}` : nome;
    });

    const pedidos = new Set(marcadosNaEntrada[plano.id] ?? []);
    const adicionais = composicao.adicionais.map((item) => {
      const cadastro = adicionaisPorId.get(item.adicional);
      return {
        adicional: item.adicional,
        nome: cadastro?.nome ?? item.adicional,
        preco_centavos: item.preco_centavos,
        // R19: adicional fora da composição é ignorado.
        marcado: pedidos.has(item.adicional),
        conflita_com: cadastro?.conflita_com ?? [],
      };
    });
    const marcados = adicionais.filter((a) => a.marcado);

    // R21: dois adicionais que se excluem não vão juntos no mesmo plano.
    for (const a of marcados) {
      for (const b of marcados) {
        if (a === b) continue;
        if (a.conflita_com.includes(b.adicional) || b.conflita_com.includes(a.adicional)) {
          return erro(
            "adicionais_conflitantes",
            `"${a.nome}" e "${b.nome}" não podem ir juntos no plano ${plano.nome}.`,
          );
        }
      }
    }

    const mensalidadeOriginal = faixa.mensalidades[plano.id] as number;
    const adicionaisCentavos = marcados.reduce((soma, a) => soma + a.preco_centavos, 0);
    const mensalidadeFinal = aplicarCupom(mensalidadeOriginal + adicionaisCentavos, cupomPct);
    const adesaoCombinada = adesoes[plano.id];

    planos.push({
      plano: plano.id,
      nome: plano.nome,
      descricao: plano.descricao ?? null,
      selecionado: plano.id === planoEscolhido,
      servicos,
      qtd_servicos: servicos.length,
      adicionais,
      adicionais_marcados: marcados.map((a) => a.adicional),
      mensalidade_original_centavos: mensalidadeOriginal,
      adicionais_centavos: adicionaisCentavos,
      cupom_pct: cupomPct,
      mensalidade_final_centavos: mensalidadeFinal,
      adesao_original_centavos: adesaoDeTabela,
      adesao_final_centavos: adesaoCombinada ?? adesaoDeTabela,
    });
  }

  // R23: a adesão da cotação é a do plano escolhido; sem plano, a de tabela.
  const selecionado = planos.find((p) => p.selecionado);

  return {
    status: "ok",
    regional: regional.id,
    regional_nome: regional.nome,
    tabela: tabela.id,
    tabela_nome: tabela.nome,
    categoria,
    categoria_nome: nomeDaCategoria(categoria) ?? categoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_original_centavos: adesaoDeTabela,
    adesao_final_centavos: selecionado?.adesao_final_centavos ?? adesaoDeTabela,
    cupom_pct: cupomPct,
    planos,
    // R25
    valida_ate: somarDias(entrada.data, DIAS_DE_VALIDADE),
  };
}
