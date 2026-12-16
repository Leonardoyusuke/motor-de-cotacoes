import type { Metadata } from "next";
import { FormularioNegociacao } from "@/components/formulario-negociacao";
import { Cabecalho } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { marcasDasListas } from "@/lib/catalogo";
import { salvarNegociacao } from "../acoes";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function NovaNegociacao() {
  const { supabase, perfil } = await exigirUsuario();
  const [{ data: bases }, marcas] = await Promise.all([
    perfil.perfil === "admin"
      ? supabase.from("bases").select("id, nome").order("nome")
      : Promise.resolve({ data: null }),
    marcasDasListas(supabase),
  ]);
  return (
    <div className="mx-auto max-w-3xl">
      <Cabecalho
        titulo="Nova negociação"
        descricao="Cadastre o cliente e o veículo. No próximo passo você compara os planos e gera a proposta."
      />
      <FormularioNegociacao
        acao={salvarNegociacao}
        cancelar="/negociacoes"
        bases={bases ?? undefined}
        basePadrao={perfil.base_id}
        marcasDasListas={marcas}
      />
    </div>
  );
}
