import type { Metadata } from "next";
import { Cabecalho, Vazio } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { hojeEmBrasilia } from "@/lib/formato";
import { normalizar } from "@/lib/motor/normalizar";

export const metadata: Metadata = { title: "Lista de veículos" };

interface Linha {
  categoria_id: string;
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

/**
 * Consulta da lista de veículos importada (só leitura). Responde a pergunta
 * do dia a dia: "por que esse carro caiu nessa categoria, ou não cotou?".
 */
export default async function PaginaDeVeiculos({ searchParams }: PageProps<"/config/veiculos">) {
  const sp = await searchParams;
  const busca = (typeof sp.q === "string" ? sp.q : "").trim();
  const { supabase } = await exigirAdmin();

  const hoje = hojeEmBrasilia();
  const [{ data: tabelas }, { data: categorias }] = await Promise.all([
    supabase
      .from("tabelas")
      .select("id, nome, lista_de_veiculos, vigente_de, vigente_ate")
      .order("vigente_de", { ascending: false }),
    supabase.from("categorias").select("id, nome"),
  ]);
  const vigentes = (tabelas ?? []).filter(
    (t) => t.vigente_de <= hoje && (!t.vigente_ate || hoje <= t.vigente_ate),
  );
  const listaPadrao = (vigentes[0] ?? tabelas?.[0])?.lista_de_veiculos ?? "";
  const lista = typeof sp.lista === "string" && sp.lista ? sp.lista : listaPadrao;
  const nomeDaCategoria = new Map((categorias ?? []).map((c) => [c.id, c.nome]));

  const { data } = await supabase
    .from("veiculos_da_lista")
    .select("categoria_id, marca, ano_minimo, familias, versoes")
    .eq("lista_id", lista)
    .order("marca")
    .returns<Linha[]>();
  const linhas = data ?? [];
  const totalDeModelos = linhas.reduce((n, l) => n + l.versoes.length + l.familias.length, 0);

  const termo = normalizar(busca);
  const achados: { categoria: string; marca: string; anoMinimo: number | null; nome: string; tipo: string }[] = [];
  if (termo.length >= 2) {
    for (const l of linhas) {
      const marcaBate = normalizar(l.marca).includes(termo);
      for (const [tipo, nomes] of [["Família", l.familias], ["Versão", l.versoes]] as const) {
        for (const nome of nomes) {
          if (marcaBate || normalizar(nome).includes(termo) || normalizar(`${l.marca}${nome}`).includes(termo)) {
            achados.push({ categoria: l.categoria_id, marca: l.marca, anoMinimo: l.ano_minimo, nome, tipo });
          }
        }
      }
    }
  }

  return (
    <>
      <Cabecalho
        titulo="Lista de veículos"
        descricao="É a lista importada que diz em qual categoria cada modelo cai. Versão é o nome exato do modelo; família é o começo do nome. Versão exata vence família; fora da lista, não tem plano."
      />

      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <input
          name="q"
          defaultValue={busca}
          className="campo sm:max-w-sm"
          placeholder="Marca ou modelo (ex.: creta, ranger, cb 500)"
          aria-label="Buscar veículo"
        />
        <select name="lista" defaultValue={lista} className="campo sm:w-72" aria-label="Lista">
          {[...new Set((tabelas ?? []).map((t) => t.lista_de_veiculos))].map((id) => (
            <option key={id} value={id}>
              Lista {id}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secundario">
          Buscar
        </button>
      </form>

      <p className="mb-4 text-sm text-suave">
        Lista <strong className="text-tinta">{lista}</strong>: <span className="num">{linhas.length}</span> marcas por
        categoria e <span className="num">{totalDeModelos.toLocaleString("pt-BR")}</span> versões e famílias.
      </p>

      {termo.length < 2 ? (
        <Vazio titulo="Digite pelo menos 2 letras pra buscar.">
          <p>A busca ignora acento, maiúscula e pontuação, igual ao cálculo.</p>
        </Vazio>
      ) : achados.length === 0 ? (
        <Vazio titulo="Nada na lista com esse nome.">
          <p>Um veículo que não está na lista sai da cotação como “sem plano disponível”.</p>
        </Vazio>
      ) : (
        <>
          <ul className="cartao divide-y divide-linha">
            {achados.slice(0, 150).map((a, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-sm">
                <span>
                  <span className="text-suave">{a.marca}</span> <span className="font-semibold">{a.nome}</span>
                  {a.anoMinimo ? <span className="num text-suave"> · a partir de {a.anoMinimo}</span> : null}
                </span>
                <span className="flex gap-2">
                  <span className="etiqueta bg-slate-100 text-slate-700">{a.tipo}</span>
                  <span className="etiqueta bg-verde-claro text-verde-forte">
                    {nomeDaCategoria.get(a.categoria) ?? a.categoria}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {achados.length > 150 && (
            <p className="mt-2 text-sm text-suave">
              Mostrando 150 de {achados.length}. Refine a busca pra ver o resto.
            </p>
          )}
        </>
      )}
    </>
  );
}
