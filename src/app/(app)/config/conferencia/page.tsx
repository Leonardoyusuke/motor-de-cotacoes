import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { carregarCatalogo } from "@/lib/catalogo";
import { compararComEsperado } from "@/lib/conferencia";
import { formatarData, formatarReais } from "@/lib/formato";
import { cotar } from "@/lib/motor/cotar";
import type { EntradaCotacao, ResultadoCotacao } from "@/lib/motor/tipos";

export const metadata: Metadata = { title: "Conferência" };
export const dynamic = "force-dynamic";

interface Caso {
  id: string;
  titulo: string;
  regras: string[];
  entrada: EntradaCotacao;
  esperado: Record<string, unknown>;
}

function resumo(r: ResultadoCotacao): string {
  if (r.status === "erro") return `Erro: ${r.codigo}`;
  if (r.status === "fora_da_tabela") return `Fora da tabela: ${r.motivo}`;
  return [
    ...r.planos.map((p) => `${p.nome} ${formatarReais(p.mensalidade_final_centavos)}`),
    `participação ${formatarReais(r.participacao.valor_centavos)}`,
  ].join(" · ");
}

/**
 * Roda os casos de conferência contra as tabelas que estão no banco agora,
 * com o mesmo motor da cotação. Serve pra saber, depois de mexer numa tabela,
 * se os números de referência continuam batendo.
 */
export default async function PaginaDeConferencia() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase.from("casos_de_conferencia").select("*").order("id").returns<Caso[]>();

  const casos = await Promise.all(
    (data ?? []).map(async (caso) => {
      const catalogo = await carregarCatalogo(supabase, caso.entrada.marca);
      const resultado = cotar(catalogo, caso.entrada);
      return { caso, resultado, divergencias: compararComEsperado(resultado, caso.esperado) };
    }),
  );
  const batem = casos.filter((c) => c.divergencias.length === 0).length;
  const todos = batem === casos.length && casos.length > 0;

  return (
    <>
      <Cabecalho
        titulo="Conferência"
        descricao="Os casos de referência, calculados agora com as tabelas do banco. Se você alterar uma tabela ou um plano que um caso usa, ele deixa de bater: é o esperado."
      >
        <Link href="/config/conferencia" className="btn-secundario" prefetch={false}>
          Rodar de novo
        </Link>
      </Cabecalho>

      <p
        role="status"
        className={`mb-5 rounded-xl px-4 py-3 font-semibold ${todos ? "bg-verde-claro text-verde-forte" : "bg-ambar-claro text-amber-900"}`}
      >
        {casos.length === 0
          ? "Nenhum caso carregado. Rode o npm run seed."
          : `${batem} de ${casos.length} casos batem ao centavo.`}
      </p>

      <ul className="space-y-3">
        {casos.map(({ caso, resultado, divergencias }) => {
          const ok = divergencias.length === 0;
          return (
            <li key={caso.id} className={`cartao p-5 ${ok ? "" : "border-perigo/40"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-bold">
                    <span className={ok ? "text-verde" : "text-perigo"}>{ok ? "✓" : "✗"}</span> {caso.id} · {caso.titulo}
                  </p>
                  <p className="mt-1 text-sm text-suave">
                    {caso.entrada.marca} {caso.entrada.modelo} · {caso.entrada.ano_modelo} ·{" "}
                    <span className="num">{formatarReais(caso.entrada.valor_fipe_centavos)}</span> · {caso.entrada.uf} ·{" "}
                    <span className="num">{formatarData(caso.entrada.data)}</span>
                    {caso.entrada.cupom_pct ? ` · cupom ${caso.entrada.cupom_pct}%` : ""}
                  </p>
                </div>
                <span className="text-xs text-suave">{caso.regras.join(" ")}</span>
              </div>
              <p className="num mt-2 text-sm font-semibold">{resumo(resultado)}</p>
              {!ok && (
                <ul className="mt-3 space-y-1 rounded-lg bg-perigo-claro p-3 text-sm text-perigo">
                  {divergencias.map((d) => (
                    <li key={d.campo}>
                      <strong>{d.campo}</strong>: esperado <code>{JSON.stringify(d.esperado)}</code>, veio{" "}
                      <code>{JSON.stringify(d.obtido)}</code>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
