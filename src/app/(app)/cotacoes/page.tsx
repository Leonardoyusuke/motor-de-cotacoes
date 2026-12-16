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
import { resumoCurto, type ResumoCurto } from "@/lib/resumos";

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
  cliente_nome: string;
  veiculo_marca: string;
  veiculo_modelo: string;
  resumo: ResumoCurto | null;
}

const PLACA_COM_TRACO = /^[a-z]{3}-\d[a-z\d]\d{2}$/;

/**
 * As palavras que a busca procura: minúsculas e sem acento, como o campo
 * "busca" do banco. A placa é gravada sem traço, então "ABC-1D23" perde o dela.
 */
function palavrasDaBusca(texto: string): string[] {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((p) => (PLACA_COM_TRACO.test(p) ? p.replace("-", "") : p));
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

  const listar = () => {
    const consulta = supabase
      .from("cotacoes")
      // Do retrato vêm só o nome do cliente, o veículo e o resumo: a lista não
      // precisa baixar o retrato inteiro de cada cotação.
      .select(
        "id, numero, token, status, criado_em, valida_ate, motivo, negociacao_id, cliente_nome:retrato->cliente->>nome, veiculo_marca:retrato->veiculo->>marca, veiculo_modelo:retrato->veiculo->>modelo, resumo",
      )
      .order("criado_em", { ascending: false })
      .limit(200);
    return status === "ok" || status === "fora_da_tabela" ? consulta.eq("status", status) : consulta;
  };
  // Cada palavra digitada precisa aparecer no cliente, na marca, no modelo ou
  // na placa (o campo "busca" do banco junta os quatro, sem acento).
  const porTexto = () =>
    palavrasDaBusca(busca).reduce((c, palavra) => c.ilike("busca", `%${palavra}%`), listar());

  let lista: Linha[];
  if (/^\d+$/.test(busca)) {
    // Só dígitos: é o número da cotação. Com três ou mais pode ser também um
    // modelo (208, 3008) ou um pedaço da placa; a cotação com esse número vem
    // primeiro. Um ou dois dígitos aparecem em quase todo modelo e placa, então
    // valem só como número.
    const [{ data: porNumero }, { data: outras }] = await Promise.all([
      listar().eq("numero", Number(busca)).returns<Linha[]>(),
      busca.length >= 3 ? porTexto().returns<Linha[]>() : Promise.resolve({ data: [] as Linha[] }),
    ]);
    const jaVeio = new Set((porNumero ?? []).map((c) => c.id));
    lista = [...(porNumero ?? []), ...(outras ?? []).filter((c) => !jaVeio.has(c.id))];
  } else {
    const { data } = await (busca ? porTexto() : listar()).returns<Linha[]>();
    lista = data ?? [];
  }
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
          placeholder="Buscar por cliente, veículo, placa ou nº"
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
                  <p className="font-semibold">{c.cliente_nome}</p>
                  <p className="truncate text-sm text-suave">
                    {c.veiculo_marca} {c.veiculo_modelo}
                  </p>
                  <p className="num mt-0.5 text-sm font-semibold">
                    {c.status === "ok"
                      ? resumoCurto(c.status, c.resumo)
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
