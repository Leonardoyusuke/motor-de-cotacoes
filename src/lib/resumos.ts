import { formatarReais } from "./formato";
import type { Retrato } from "./negociacoes";

/** Uma linha que resume a cotação: "Principal · R$ 329,05/mês", "Fora da tabela"… */
export function resumoDaCotacao(retrato: Retrato | null | undefined): string | null {
  const r = retrato?.resultado;
  if (!r) return null;
  if (r.status === "fora_da_tabela") return "Fora da tabela";
  const escolhido = r.planos.find((p) => p.selecionado);
  if (escolhido) {
    return `${escolhido.nome} · ${formatarReais(escolhido.mensalidade_final_centavos)}/mês`;
  }
  const menor = Math.min(...r.planos.map((p) => p.mensalidade_final_centavos));
  return `A partir de ${formatarReais(menor)}/mês`;
}
