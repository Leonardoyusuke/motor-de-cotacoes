import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioNegociacao } from "@/components/formulario-negociacao";
import { Cabecalho } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { marcasDasListas } from "@/lib/catalogo";
import type { Negociacao } from "@/lib/negociacoes";
import { salvarNegociacao } from "../../acoes";

export const metadata: Metadata = { title: "Editar negociação" };

export default async function EditarNegociacao({
  params,
}: PageProps<"/negociacoes/[id]/editar">) {
  const { id } = await params;
  const { supabase, perfil } = await exigirUsuario();
  const [{ data: n }, { data: bases }, marcas] = await Promise.all([
    supabase.from("negociacoes").select("*").eq("id", id).maybeSingle<Negociacao>(),
    perfil.perfil === "admin"
      ? supabase.from("bases").select("id, nome").order("nome")
      : Promise.resolve({ data: null }),
    marcasDasListas(supabase),
  ]);
  if (!n) notFound();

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
        marcasDasListas={marcas}
      />
    </div>
  );
}
