import { formatarReais } from "./formato";
import type { Retrato } from "./negociacoes";

/**
 * O campo "resumo" das cotações: o banco tira do retrato gravado o nome do
 * plano escolhido e a mensalidade dele, ou a menor mensalidade quando o cliente
 * ainda não escolheu (função public.resumo). As listas pedem esse campo em vez
 * de baixar o retrato inteiro de cada cotação.
 */
export interface ResumoCurto {
  plano: string | null;
  centavos: number | null;
}

/** Uma linha que resume a cotação: "Principal · R$ 329,05/mês", "Fora da tabela"… */
export function resumoCurto(status: string, resumo: ResumoCurto | null | undefined): string | null {
  if (status === "fora_da_tabela") return "Fora da tabela";
  if (!resumo || resumo.centavos == null) return null;
  const valor = `${formatarReais(Number(resumo.centavos))}/mês`;
  return resumo.plano ? `${resumo.plano} · ${valor}` : `A partir de ${valor}`;
}

/** O mesmo resumo, pra quem já tem o retrato na mão. */
export function resumoDaCotacao(retrato: Retrato | null | undefined): string | null {
  const r = retrato?.resultado;
  if (!r) return null;
  if (r.status === "fora_da_tabela") return resumoCurto(r.status, null);
  const escolhido = r.planos.find((p) => p.selecionado);
  return resumoCurto(r.status, {
    plano: escolhido?.nome ?? null,
    centavos: escolhido
      ? escolhido.mensalidade_final_centavos
      : Math.min(...r.planos.map((p) => p.mensalidade_final_centavos)),
  });
}
