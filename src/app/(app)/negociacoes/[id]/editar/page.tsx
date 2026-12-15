import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioNegociacao } from "@/components/formulario-negociacao";
import { Cabecalho } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import type { Negociacao } from "@/lib/negociacoes";
import { salvarNegociacao } from "../../acoes";

export const metadata: Metadata = { title: "Editar negociação" };

export default async function EditarNegociacao({
  params,
}: PageProps<"/negociacoes/[id]/editar">) {
  const { id } = await params;
  const { supabase, perfil } = await exigirUsuario();
  const { data: n } = await supabase
    .from("negociacoes")
    .select("*")
    .eq("id", id)
    .maybeSingle<Negociacao>();
  if (!n) notFound();
  const { data: bases } =
    perfil.perfil === "admin"
      ? await supabase.from("bases").select("id, nome").order("nome")
      : { data: null };

  return (
    <div className="mx-auto max-w-3xl">
      <Cabecalho
        titulo="Editar dados"
        descricao="As cotações já geradas não mudam. Depois de salvar, você cota de novo com os dados certos."
        voltar={{ href: `/negociacoes/${id}`, rotulo: `Negociação de ${n.cliente_nome}` }}
      />
      <FormularioNegociacao
        acao={salvarNegociacao}
        inicial={n}
        cancelar={`/negociacoes/${id}`}
        bases={bases ?? undefined}
      />
    </div>
  );
}
