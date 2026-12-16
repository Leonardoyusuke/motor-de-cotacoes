import type { Metadata } from "next";
import Link from "next/link";
import { Funil, type CartaoDoFunil } from "@/components/funil";
import { Cabecalho, ETAPAS, Vazio } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { rotuloDoAno, type Negociacao } from "@/lib/negociacoes";
import { resumoCurto, type ResumoCurto } from "@/lib/resumos";

export const metadata: Metadata = { title: "Funil" };

type Linha = Pick<
  Negociacao,
  | "id"
  | "numero"
  | "etapa"
  | "cliente_nome"
  | "veiculo_marca"
  | "veiculo_modelo"
  | "veiculo_ano"
  | "veiculo_valor_fipe_centavos"
  | "atualizado_em"
> & {
  perfis: { nome: string } | null;
  cotacoes: { criado_em: string; status: string; resumo: ResumoCurto | null }[];
};

const CAMPOS =
  "id, numero, etapa, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_valor_fipe_centavos, atualizado_em, perfis(nome), cotacoes(criado_em, status, resumo)";

const FECHADAS = ["venda", "perdida"];
const ABERTAS = ETAPAS.map((e) => e.id).filter((id) => !FECHADAS.includes(id));
/** Venda e Perdida só crescem: o funil mostra as mexidas mais recentemente. */
const LIMITE_DAS_FECHADAS = 200;

export default async function PaginaDoFunil() {
  const { supabase, perfil } = await exigirUsuario();

  // Só o que o cartão mostra, e de cada negociação só a última cotação, já
  // resumida pelo banco. As abertas vêm todas; as fechadas, as mais recentes.
  const buscar = (etapas: string[], limite: number) =>
    supabase
      .from("negociacoes")
      .select(CAMPOS)
      .in("etapa", etapas)
      .order("atualizado_em", { ascending: false })
      .order("criado_em", { referencedTable: "cotacoes", ascending: false })
      .limit(1, { referencedTable: "cotacoes" })
      .limit(limite)
      .returns<Linha[]>();
  const [{ data: abertas }, { data: fechadas }] = await Promise.all([
    buscar(ABERTAS, 1000),
    buscar(FECHADAS, LIMITE_DAS_FECHADAS),
  ]);
  const fechadasCortadas = (fechadas ?? []).length >= LIMITE_DAS_FECHADAS;

  const cartoes: CartaoDoFunil[] = [...(abertas ?? []), ...(fechadas ?? [])].map((n) => {
    const ultima = n.cotacoes?.[0];
    return {
      id: n.id,
      numero: n.numero,
      etapa: n.etapa,
      cliente: n.cliente_nome,
      veiculo: `${n.veiculo_marca} ${n.veiculo_modelo} · ${rotuloDoAno(n.veiculo_ano)}`,
      valorFipe: Number(n.veiculo_valor_fipe_centavos),
      vendedor: n.perfis?.nome ?? null,
      cotacao: ultima ? resumoCurto(ultima.status, ultima.resumo) : null,
      atualizado: n.atualizado_em,
    };
  });

  return (
    <>
      <Cabecalho
        titulo="Funil"
        descricao={
          perfil.perfil === "admin"
            ? "Todas as negociações da operação, por etapa."
            : "As suas negociações, por etapa. Arraste o cartão ou use o “Mover para”."
        }
      >
        <Link href="/negociacoes/nova" className="btn-primario">
          Nova negociação
        </Link>
      </Cabecalho>

      {cartoes.length === 0 ? (
        <Vazio titulo="O funil está vazio.">
          <p>Comece cadastrando o cliente e o veículo.</p>
          <Link href="/negociacoes/nova" className="btn-primario mt-4">
            Nova negociação
          </Link>
        </Vazio>
      ) : (
        <>
          <Funil cartoes={cartoes} mostrarVendedor={perfil.perfil === "admin"} />
          {fechadasCortadas && (
            <p className="mt-3 text-sm text-suave">
              Venda e Perdida mostram as {LIMITE_DAS_FECHADAS} negociações mexidas mais recentemente.
              As anteriores estão no histórico de cotações.
            </p>
          )}
        </>
      )}
    </>
  );
}
