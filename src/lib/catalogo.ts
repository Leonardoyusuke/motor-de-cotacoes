import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizar } from "./motor/normalizar";
import type { Catalogo, Faixa, ListaDeVeiculos, ParticipacaoFaixa } from "./motor/tipos";

function falhar(onde: string, mensagem: string): never {
  throw new Error(`Não deu pra carregar ${onde}: ${mensagem}`);
}

/**
 * As marcas das listas de veículos, escritas como a FIPE escreve. O formulário
 * usa pra sugerir a grafia quando o vendedor digita o veículo à mão: é pela
 * marca e pelo modelo escritos assim que a R8 acha o plano.
 */
export async function marcasDasListas(supabase: SupabaseClient): Promise<string[]> {
  const { data } = await supabase.from("veiculos_da_lista").select("marca");
  const marcas = new Set((data ?? []).map((v) => String(v.marca)));
  return [...marcas].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/**
 * Monta o catálogo do motor a partir do banco, no mesmo formato do dados.json.
 *
 * As listas de veículos são grandes (cerca de 16 mil modelos), então só vêm as
 * linhas da marca que está sendo cotada: a R8 procura "só na marca dele".
 */
export async function carregarCatalogo(
  supabase: SupabaseClient,
  marca: string,
): Promise<Catalogo> {
  const marcaNorm = normalizar(marca);

  const [regionais, bases, categorias, servicos, adicionais, planos, tabelas, veiculos] =
    await Promise.all([
      supabase.from("regionais").select("id, nome, regionais_ufs(uf)").order("nome"),
      supabase.from("bases").select("id, nome, publico, bases_regionais(regional_id)"),
      supabase.from("categorias").select("id, nome, tipo_veiculo, desempate"),
      supabase.from("servicos").select("id, nome, tipo, descricao"),
      supabase.from("adicionais").select("id, nome, preco_centavos, conflita_com"),
      supabase
        .from("planos")
        .select(
          "id, nome, descricao, tipo_veiculo, ordem, planos_regionais(regional_id), planos_servicos(regional_id, servico_id, detalhe, ordem), planos_adicionais(regional_id, adicional_id, preco_centavos, ordem)",
        )
        .order("ordem"),
      supabase
        .from("tabelas")
        .select(
          "id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos, faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, mensalidades)",
        ),
      marcaNorm
        ? supabase
            .from("veiculos_da_lista")
            .select("lista_id, categoria_id, marca, ano_minimo, familias, versoes")
            .eq("marca_norm", marcaNorm)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (regionais.error) falhar("as regionais", regionais.error.message);
  if (bases.error) falhar("as bases", bases.error.message);
  if (categorias.error) falhar("as categorias", categorias.error.message);
  if (servicos.error) falhar("os serviços", servicos.error.message);
  if (adicionais.error) falhar("os adicionais", adicionais.error.message);
  if (planos.error) falhar("os planos", planos.error.message);
  if (tabelas.error) falhar("as tabelas de preços", tabelas.error.message);
  if (veiculos.error) falhar("a lista de veículos", veiculos.error.message);

  const listas: Record<string, ListaDeVeiculos> = {};
  for (const v of veiculos.data ?? []) {
    const lista = (listas[v.lista_id] ??= {});
    (lista[v.categoria_id] ??= []).push({
      marca: v.marca,
      ano_minimo: v.ano_minimo,
      familias: v.familias ?? [],
      versoes: v.versoes ?? [],
    });
  }

  return {
    regionais: (regionais.data ?? []).map((r) => ({
      id: r.id,
      nome: r.nome,
      ufs: (r.regionais_ufs ?? []).map((u: { uf: string }) => u.uf),
    })),
    bases: (bases.data ?? []).map((b) => ({
      id: b.id,
      nome: b.nome,
      publico: b.publico,
      regionais: (b.bases_regionais ?? []).map((r: { regional_id: string }) => r.regional_id),
    })),
    categorias: categorias.data ?? [],
    servicos: servicos.data ?? [],
    adicionais: (adicionais.data ?? []).map((a) => ({
      ...a,
      conflita_com: a.conflita_com ?? [],
    })),
    planos: (planos.data ?? []).map((p) => {
      const composicao: Catalogo["planos"][number]["composicao"] = {};
      const daRegional = (regional: string) =>
        (composicao[regional] ??= { servicos: [], adicionais: [] });
      for (const s of [...(p.planos_servicos ?? [])].sort((a, b) => a.ordem - b.ordem)) {
        daRegional(s.regional_id).servicos.push({ servico: s.servico_id, detalhe: s.detalhe });
      }
      for (const a of [...(p.planos_adicionais ?? [])].sort((a, b) => a.ordem - b.ordem)) {
        daRegional(a.regional_id).adicionais.push({
          adicional: a.adicional_id,
          preco_centavos: a.preco_centavos,
        });
      }
      return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        tipo_veiculo: p.tipo_veiculo,
        ordem: p.ordem,
        regionais: (p.planos_regionais ?? []).map(
          (r: { regional_id: string }) => r.regional_id,
        ),
        composicao,
      };
    }),
    tabelas: (tabelas.data ?? []).map((t) => ({
      id: t.id,
      regional: t.regional_id,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_de_veiculos,
      faixas: (t.faixas ?? []).map((f): Faixa => {
        const participacao: ParticipacaoFaixa =
          f.participacao_tipo === "percentual"
            ? { tipo: "percentual", bps: f.participacao_bps ?? 0 }
            : { tipo: "fixa", centavos: f.participacao_centavos ?? 0 };
        return {
          categoria: f.categoria_id,
          fipe_de_centavos: Number(f.fipe_de_centavos),
          fipe_ate_centavos: Number(f.fipe_ate_centavos),
          adesao_centavos: f.adesao_centavos,
          participacao,
          cobra_rastreador: f.cobra_rastreador,
          mensalidades: f.mensalidades ?? {},
        };
      }),
    })),
    listas_de_veiculos: listas,
  };
}
