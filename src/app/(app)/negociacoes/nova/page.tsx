import type { Metadata } from "next";
import { FormularioNegociacao } from "@/components/formulario-negociacao";
import { Cabecalho } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { salvarNegociacao } from "../acoes";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function NovaNegociacao() {
  await exigirUsuario();
  return (
    <div className="mx-auto max-w-3xl">
      <Cabecalho
        titulo="Nova negociação"
        descricao="Cadastre o cliente e o veículo. No próximo passo você compara os planos e gera a proposta."
      />
      <FormularioNegociacao acao={salvarNegociacao} cancelar="/negociacoes" />
    </div>
  );
}
