import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho, MOTIVOS_FORA_DA_TABELA, Vazio } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import {
  formatarData,
  formatarDataHora,
  hojeEmBrasilia,
  numeroDaCotacao,
} from "@/lib/formato";
import type { Retrato } from "@/lib/negociacoes";
import { resumoDaCotacao } from "@/lib/resumos";

export const metadata: Metadata = { title: "Histórico e propostas" };

interface Linha {
  id: string;
  numero: number;
  token: string;
  status: "ok" | "fora_da_tabela";
  criado_em: string;
  valida_ate: string | null;
  motivo: string | null;
  negociacao_id: string;
  retrato: Retrato;
}

const FILTROS = [
  { id: "", nome: "Todas" },
  { id: "ok", nome: "Com proposta" },
  { id: "fora_da_tabela", nome: "Fora da tabela" },
];

export default async function PaginaDeCotacoes({ searchParams }: PageProps<"/cotacoes">) {
  const sp = await searchParams;
  const busca = (typeof sp.q === "string" ? sp.q : "").trim();
  const status = typeof sp.status === "string" ? sp.status : "";
  const { supabase } = await exigirUsuario();

  let consulta = supabase
    .from("cotacoes")
    .select("id, numero, token, status, criado_em, valida_ate, motivo, negociacao_id, retrato")
    .order("criado_em", { ascending: false })
    .limit(200);
  if (status === "ok" || status === "fora_da_tabela") consulta = consulta.eq("status", status);
  if (/^\d+$/.test(busca)) {
    consulta = consulta.eq("numero", Number(busca));
  } else if (busca) {
    const termo = busca.replace(/[%,()]/g, " ");
    consulta = consulta.or(
      `retrato->cliente->>nome.ilike.%${termo}%,retrato->veiculo->>modelo.ilike.%${termo}%,retrato->veiculo->>placa.ilike.%${termo}%`,
    );
  }
  const { data } = await consulta.returns<Linha[]>();
  const lista = data ?? [];
  const hoje = hojeEmBrasilia();

  return (
    <>
      <Cabecalho
        titulo="Histórico e propostas"
        descricao="Toda cotação gerada fica aqui, do jeito que foi emitida. Abra a proposta ou volte pra negociação."
      />

      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <input
          name="q"
          defaultValue={busca}
          className="campo sm:max-w-sm"
          placeholder="Buscar por cliente, modelo, placa ou nº"
          aria-label="Buscar cotação"
        />
        <select name="status" defaultValue={status} className="campo sm:w-48" aria-label="Situação">
          {FILTROS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-secundario">
          Buscar
        </button>
      </form>

      {lista.length === 0 ? (
        <Vazio titulo={busca || status ? "Nada encontrado." : "Ainda não tem cotação."}>
          {busca || status ? (
            <Link href="/cotacoes" className="font-semibold text-verde hover:underline">
              Limpar a busca
            </Link>
          ) : (
            <Link href="/negociacoes/nova" className="btn-primario mt-2">
              Nova negociação
            </Link>
          )}
        </Vazio>
      ) : (
        <ul className="cartao divide-y divide-linha">
          {lista.map((c) => {
            const vencida = c.valida_ate != null && hoje > c.valida_ate;
            return (
              <li key={c.id} className="grid gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-[7rem_1fr_auto] sm:items-center">
                <div>
                  <Link href={`/cotacoes/${c.id}`} className="num font-display font-bold hover:underline">
                    nº {numeroDaCotacao(c.numero)}
                  </Link>
                  <p className="num text-xs text-suave">{formatarDataHora(c.criado_em)}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{c.retrato.cliente.nome}</p>
                  <p className="truncate text-sm text-suave">
                    {c.retrato.veiculo.marca} {c.retrato.veiculo.modelo}
                  </p>
                  <p className="num mt-0.5 text-sm font-semibold">
                    {c.status === "ok"
                      ? resumoDaCotacao(c.retrato)
                      : `Fora da tabela: ${MOTIVOS_FORA_DA_TABELA[c.motivo ?? ""] ?? c.motivo}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {c.status === "ok" && (
                    <span
                      className={`etiqueta ${vencida ? "bg-perigo-claro text-perigo" : "bg-verde-claro text-verde-forte"}`}
                    >
                      {vencida ? "Vencida em" : "Válida até"} {formatarData(c.valida_ate)}
                    </span>
                  )}
                  {c.status === "ok" && (
                    <a
                      href={`/p/${c.token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secundario btn-pequeno"
                    >
                      Proposta
                    </a>
                  )}
                  <Link href={`/negociacoes/${c.negociacao_id}`} className="btn-secundario btn-pequeno">
                    Negociação
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
