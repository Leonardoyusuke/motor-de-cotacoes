import type { Metadata } from "next";
import Link from "next/link";
import { Funil, type CartaoDoFunil } from "@/components/funil";
import { Cabecalho, Vazio } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { rotuloDoAno, type Negociacao, type Retrato } from "@/lib/negociacoes";
import { resumoDaCotacao } from "@/lib/resumos";

export const metadata: Metadata = { title: "Funil" };

type Linha = Negociacao & {
  perfis: { nome: string } | null;
  cotacoes: { criado_em: string; retrato: Retrato }[];
};

export default async function PaginaDoFunil() {
  const { supabase, perfil } = await exigirUsuario();
  const { data } = await supabase
    .from("negociacoes")
    .select("*, perfis(nome), cotacoes(criado_em, retrato)")
    .order("atualizado_em", { ascending: false })
    .limit(300)
    .returns<Linha[]>();

  const cartoes: CartaoDoFunil[] = (data ?? []).map((n) => {
    const ultima = [...(n.cotacoes ?? [])].sort((a, b) =>
      b.criado_em.localeCompare(a.criado_em),
    )[0];
    return {
      id: n.id,
      numero: n.numero,
      etapa: n.etapa,
      cliente: n.cliente_nome,
      veiculo: `${n.veiculo_marca} ${n.veiculo_modelo} · ${rotuloDoAno(n.veiculo_ano)}`,
      valorFipe: Number(n.veiculo_valor_fipe_centavos),
      vendedor: n.perfis?.nome ?? null,
      cotacao: resumoDaCotacao(ultima?.retrato),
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
        <Funil cartoes={cartoes} mostrarVendedor={perfil.perfil === "admin"} />
      )}
    </>
  );
}
