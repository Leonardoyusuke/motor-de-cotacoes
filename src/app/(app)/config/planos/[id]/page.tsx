import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorDePlano } from "@/components/editor-de-plano";
import { BotaoConfirmar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { excluirPlano, type PlanoParaSalvar } from "../../acoes";

export const metadata: Metadata = { title: "Plano" };

export default async function PaginaDoPlano({ params }: PageProps<"/config/planos/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();

  const [{ data: p }, { data: regionais }, { data: servicos }, { data: adicionais }] = await Promise.all([
    supabase
      .from("planos")
      .select(
        "id, nome, descricao, tipo_veiculo, ordem, planos_regionais(regional_id), planos_servicos(regional_id, servico_id, detalhe, ordem), planos_adicionais(regional_id, adicional_id, preco_centavos, ordem)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("regionais").select("id, nome").order("nome"),
    supabase.from("servicos").select("id, nome").order("nome"),
    supabase.from("adicionais").select("id, nome, preco_centavos").order("nome"),
  ]);
  if (!p) notFound();

  const composicao: PlanoParaSalvar["composicao"] = {};
  const daRegional = (regional: string) => (composicao[regional] ??= { servicos: [], adicionais: [] });
  for (const s of [...p.planos_servicos].sort((a, b) => a.ordem - b.ordem)) {
    daRegional(s.regional_id).servicos.push({ servico: s.servico_id, detalhe: s.detalhe ?? "" });
  }
  for (const a of [...p.planos_adicionais].sort((a, b) => a.ordem - b.ordem)) {
    daRegional(a.regional_id).adicionais.push({ adicional: a.adicional_id, preco_centavos: a.preco_centavos });
  }

  const plano: PlanoParaSalvar = {
    id: p.id,
    nome: p.nome,
    descricao: p.descricao ?? "",
    tipo_veiculo: p.tipo_veiculo,
    ordem: p.ordem,
    regionais: p.planos_regionais.map((r: { regional_id: string }) => r.regional_id),
    composicao,
  };

  return (
    <>
      <Cabecalho titulo={`Plano ${p.nome}`} voltar={{ href: "/config/planos", rotulo: "Planos" }} />
      <EditorDePlano
        plano={plano}
        regionais={regionais ?? []}
        servicos={servicos ?? []}
        adicionais={adicionais ?? []}
      />
      <Formulario acao={excluirPlano} className="mt-8">
        <input type="hidden" name="id" value={p.id} />
        <BotaoConfirmar pergunta={`Apagar o plano ${p.nome}? Ele some das próximas cotações. As já geradas não mudam.`}>
          Apagar plano
        </BotaoConfirmar>
      </Formulario>
    </>
  );
}
