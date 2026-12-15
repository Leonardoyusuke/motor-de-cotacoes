/**
 * Tipos do motor de cotações.
 *
 * O catálogo tem o mesmo formato do `dados.json` do teste. No app ele é montado
 * a partir do banco (src/lib/catalogo.ts); nos testes, direto do arquivo.
 * Todo valor em dinheiro é inteiro, em centavos.
 */

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  publico?: string | null;
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  desempate: number;
}

export interface Servico {
  id: string;
  nome: string;
  tipo?: string | null;
  descricao?: string | null;
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

export interface ComposicaoPlano {
  servicos: { servico: string; detalhe?: string | null }[];
  adicionais: { adicional: string; preco_centavos: number }[];
}

export interface Plano {
  id: string;
  nome: string;
  descricao?: string | null;
  tipo_veiculo?: string | null;
  ordem: number;
  regionais: string[];
  composicao: Record<string, ComposicaoPlano>;
}

export type ParticipacaoFaixa =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: ParticipacaoFaixa;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number | null>;
}

export interface Tabela {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  faixas: Faixa[];
}

export interface MarcaNaLista {
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

/** Lista de veículos de uma tabela: categoria → marcas. */
export type ListaDeVeiculos = Record<string, MarcaNaLista[]>;

export interface Catalogo {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: Tabela[];
  listas_de_veiculos: Record<string, ListaDeVeiculos>;
}

export interface EntradaCotacao {
  /** Dia da cotação, AAAA-MM-DD. */
  data: string;
  /** Base (equipe de vendas) de quem está cotando. */
  base: string;
  /** Estado onde o veículo circula. */
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  /** Plano escolhido pelo cliente. */
  plano?: string | null;
  /** Adicionais marcados, por plano. */
  adicionais?: Record<string, string[]> | null;
  /** Adesão combinada com o cliente, por plano, em centavos. */
  adesoes?: Record<string, number> | null;
  /** Cupom de desconto: 5, 10 ou 15. */
  cupom_pct?: number | null;
}

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export interface AdicionalDoPlano {
  adicional: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
  conflita_com: string[];
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string | null;
  selecionado: boolean;
  /** Serviços como texto, na ordem da composição (R18). */
  servicos: string[];
  qtd_servicos: number;
  /** Adicionais oferecidos no plano, com preço e se foi marcado (R19). */
  adicionais: AdicionalDoPlano[];
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface ParticipacaoCotada {
  tipo: "fixa" | "percentual";
  bps: number | null;
  valor_centavos: number;
}

export interface CotacaoOk {
  status: "ok";
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
  categoria: string;
  categoria_nome: string;
  faixa: [number, number];
  participacao: ParticipacaoCotada;
  cobra_rastreador: boolean;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  cupom_pct: number | null;
  planos: PlanoCotado[];
  valida_ate: string;
}

export interface CotacaoForaDaTabela {
  status: "fora_da_tabela";
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
  categoria: string | null;
  categoria_nome: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
}

export interface CotacaoErro {
  status: "erro";
  codigo: CodigoErro;
  mensagem: string;
}

export type ResultadoCotacao = CotacaoOk | CotacaoForaDaTabela | CotacaoErro;
