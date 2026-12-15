import type { EntradaCotacao, ResultadoCotacao, TipoVeiculo } from "./motor/tipos";

export interface Negociacao {
  id: string;
  numero: number;
  vendedor_id: string;
  base_id: string;
  etapa: string;
  motivo_perda: string | null;
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string | null;
  veiculo_placa: string | null;
  veiculo_tipo: TipoVeiculo;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano: number | null;
  veiculo_valor_fipe_centavos: number;
  veiculo_uf: string | null;
  veiculo_fipe_codigo: string | null;
  veiculo_fipe_referencia: string | null;
  criado_em: string;
  atualizado_em: string;
}

/** O que o vendedor ajusta na tela de cotação. */
export interface Ajustes {
  /** Data da cotação (AAAA-MM-DD). Vazio = hoje. */
  data?: string | null;
  plano: string | null;
  adicionais: Record<string, string[]>;
  adesoes: Record<string, number>;
  cupom_pct: number | null;
}

export const AJUSTES_VAZIOS: Ajustes = {
  data: null,
  plano: null,
  adicionais: {},
  adesoes: {},
  cupom_pct: null,
};

/** A entrada do motor a partir da negociação e dos ajustes do vendedor. */
export function montarEntrada(n: Negociacao, ajustes: Ajustes, data: string): EntradaCotacao {
  return {
    data,
    base: n.base_id,
    uf: n.veiculo_uf,
    tipo: n.veiculo_tipo,
    marca: n.veiculo_marca,
    modelo: n.veiculo_modelo,
    ano_modelo: n.veiculo_ano,
    valor_fipe_centavos: Number(n.veiculo_valor_fipe_centavos),
    plano: ajustes.plano,
    adicionais: ajustes.adicionais,
    adesoes: ajustes.adesoes,
    cupom_pct: ajustes.cupom_pct,
  };
}

/** O retrato gravado na cotação (R26). Nunca muda depois de gravado. */
export interface Retrato {
  versao: 1;
  gerada_em: string;
  entrada: EntradaCotacao;
  resultado: Exclude<ResultadoCotacao, { status: "erro" }>;
  cliente: { nome: string; celular: string; email: string | null };
  veiculo: {
    placa: string | null;
    tipo: TipoVeiculo;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
    valor_fipe_centavos: number;
    uf: string | null;
    fipe_codigo: string | null;
    fipe_referencia: string | null;
  };
  vendedor: { id: string; nome: string; whatsapp: string | null; email: string };
  cotado_por: { id: string; nome: string };
  base: { id: string; nome: string };
}

export const MOTIVOS_DE_PERDA = [
  "Achou caro",
  "Fechou com outra empresa",
  "Parou de responder",
  "Veículo fora da tabela",
  "Desistiu de proteger o veículo",
  "Outro motivo",
] as const;

/** Ano 32000 é como a FIPE marca o zero quilômetro. */
export function rotuloDoAno(ano: number | null | undefined): string {
  if (ano == null) return "Ano não informado";
  return ano >= 32000 ? "Zero km" : String(ano);
}

export function descricaoDoVeiculo(v: {
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
}): string {
  const ano = v.ano_modelo != null ? ` · ${rotuloDoAno(v.ano_modelo)}` : "";
  return `${v.marca} ${v.modelo}${ano}`;
}
