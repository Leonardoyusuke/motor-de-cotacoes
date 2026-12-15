import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorDeTabela } from "@/components/editor-de-tabela";
import { BotaoConfirmar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { hojeEmBrasilia } from "@/lib/formato";
import { excluirTabela, type TabelaParaSalvar } from "../../acoes";

export const metadata: Metadata = { title: "Tabela de preços" };

export default async function PaginaDaTabela({ params }: PageProps<"/config/tabelas/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirAdmin();

  const [{ data: t }, { data: categorias }, { data: planos }, { data: listas }] = await Promise.all([
    supabase
      .from("tabelas")
      .select(
        "id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos, regionais(nome), faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, mensalidades)",
      )
      .eq("id", decodeURIComponent(id))
      .maybeSingle(),
    supabase.from("categorias").select("id, nome").order("desempate", { ascending: false }),
    supabase.from("planos").select("id, nome").order("ordem"),
    supabase.from("listas_de_veiculos").select("id").order("id"),
  ]);
  if (!t) notFound();

  const tabela: TabelaParaSalvar = {
    id: t.id,
    nome: t.nome,
    vigente_de: t.vigente_de,
    vigente_ate: t.vigente_ate,
    adesao_padrao_centavos: t.adesao_padrao_centavos,
    lista_de_veiculos: t.lista_de_veiculos,
    faixas: (t.faixas ?? [])
      .map((f) => ({
        categoria: f.categoria_id as string,
        fipe_de_centavos: Number(f.fipe_de_centavos),
        fipe_ate_centavos: Number(f.fipe_ate_centavos),
        adesao_centavos: f.adesao_centavos as number | null,
        participacao_tipo: f.participacao_tipo as "fixa" | "percentual",
        participacao_centavos: f.participacao_centavos as number | null,
        participacao_bps: f.participacao_bps as number | null,
        cobra_rastreador: f.cobra_rastreador as boolean,
        mensalidades: (f.mensalidades ?? {}) as Record<string, number>,
      }))
      .sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos),
  };
  const regional = (t.regionais as unknown as { nome: string } | null)?.nome;

  return (
    <>
      <Cabecalho
        titulo={t.nome}
        voltar={{ href: "/config/tabelas", rotulo: "Tabelas de preços" }}
        descricao={regional ? `Regional ${regional}. Mudar aqui vale pras próximas cotações; as já geradas ficam como estão.` : undefined}
      />
      <EditorDeTabela
        tabela={tabela}
        categorias={categorias ?? []}
        planos={planos ?? []}
        listas={(listas ?? []).map((l) => l.id)}
        hoje={hojeEmBrasilia()}
      />
      <Formulario acao={excluirTabela} className="mt-8">
        <input type="hidden" name="id" value={t.id} />
        <BotaoConfirmar pergunta={`Apagar a tabela "${t.nome}" e todas as faixas dela? As cotações já geradas não mudam.`}>
          Apagar tabela
        </BotaoConfirmar>
      </Formulario>
    </>
  );
}
