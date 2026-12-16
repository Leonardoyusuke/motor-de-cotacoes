import Link from "next/link";
import { Cabecalho, EtiquetaDeEtapa, ETAPAS } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { diaEmBrasilia, formatarData, hojeEmBrasilia, numeroDaCotacao } from "@/lib/formato";
import { somarDias } from "@/lib/motor/normalizar";
import { rotuloDoAno, type Negociacao } from "@/lib/negociacoes";
import { resumoCurto, type ResumoCurto } from "@/lib/resumos";

type EtapaAtual = { etapa: string } | null;

/** Cotação dos últimos dias, com o que os indicadores e a lista "vencendo" usam. */
interface CotacaoRecente {
  id: string;
  numero: number;
  status: string;
  criado_em: string;
  valida_ate: string | null;
  negociacao_id: string;
  cliente_nome: string;
  negociacoes: EtapaAtual;
}

interface Evento {
  tipo: string;
  descricao: string;
  criado_em: string;
  negociacao_id: string;
  cotacao_id: string | null;
  negociacoes: EtapaAtual;
}

type EmDestaque = Pick<
  Negociacao,
  "id" | "etapa" | "cliente_nome" | "veiculo_marca" | "veiculo_modelo" | "veiculo_ano"
> & {
  cotacoes: { criado_em: string; status: string; resumo: ResumoCurto | null }[];
};

const FECHADAS = ["venda", "perdida"];
const ABERTAS = ETAPAS.map((e) => e.id).filter((id) => !FECHADAS.includes(id));
const aberta = (etapa: string | undefined) => etapa != null && !FECHADAS.includes(etapa);

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: number; detalhe: string }) {
  return (
    <div className="cartao p-5">
      <p className="sobrelinha">{rotulo}</p>
      <p className="num mt-1 font-display text-4xl font-bold">{valor}</p>
      <p className="mt-0.5 text-sm text-suave">{detalhe}</p>
    </div>
  );
}

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const { aviso } = await searchParams;
  const { supabase, perfil } = await exigirUsuario();
  const hoje = hojeEmBrasilia();
  const inicioDoMes = `${hoje.slice(0, 8)}01`;
  // Folga de um dia pro fuso; o filtro fino é feito abaixo, no dia de Brasília.
  const desde = `${somarDias(inicioDoMes, -1)}T00:00:00Z`;

  // Cotações dos últimos 8 dias (cobre as de hoje e as propostas que ainda não
  // venceram, mesmo na virada do mês) e também as que ainda valem por terem
  // sido feitas com data futura: a validade conta da data da cotação.
  const cotacoesDesde = `${somarDias(hoje, -8)}T00:00:00Z`;

  // As quatro consultas vão juntas. Nenhuma baixa o retrato inteiro: do retrato
  // vêm só o nome do cliente e o resumo que o banco calcula. A etapa atual de
  // cada negociação vem junto com a cotação e com o evento, então os números
  // não dependem de um corte na lista de negociações.
  const [{ count: qtdAbertas }, { data: destaque }, { data: cotacoes }, { data: eventos }] =
    await Promise.all([
      supabase.from("negociacoes").select("id", { count: "exact", head: true }).in("etapa", ABERTAS),
      supabase
        .from("negociacoes")
        .select(
          "id, etapa, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano, cotacoes(criado_em, status, resumo)",
        )
        .in("etapa", ABERTAS)
        .order("atualizado_em", { ascending: false })
        .order("criado_em", { referencedTable: "cotacoes", ascending: false })
        .limit(1, { referencedTable: "cotacoes" })
        .limit(8)
        .returns<EmDestaque[]>(),
      supabase
        .from("cotacoes")
        .select(
          "id, numero, status, criado_em, valida_ate, negociacao_id, cliente_nome:retrato->cliente->>nome, negociacoes(etapa)",
        )
        .or(`criado_em.gte.${cotacoesDesde},valida_ate.gte.${hoje}`)
        .order("criado_em", { ascending: false })
        .limit(1000)
        .returns<CotacaoRecente[]>(),
      supabase
        .from("negociacao_eventos")
        .select("tipo, descricao, criado_em, negociacao_id, cotacao_id, negociacoes(etapa)")
        .gte("criado_em", desde)
        .in("tipo", ["proposta_enviada", "etapa_alterada"])
        // Se passar do limite, ficam os mais recentes: os de hoje nunca somem.
        .order("criado_em", { ascending: false })
        .limit(1000)
        .returns<Evento[]>(),
    ]);

  const emDestaque = destaque ?? [];
  const cotacoesHoje = (cotacoes ?? []).filter((c) => diaEmBrasilia(c.criado_em) === hoje);
  // Propostas diferentes enviadas hoje: reabrir o WhatsApp da mesma não soma.
  const enviadasHoje = new Set(
    (eventos ?? [])
      .filter((e) => e.tipo === "proposta_enviada" && diaEmBrasilia(e.criado_em) === hoje)
      .map((e) => e.cotacao_id ?? e.negociacao_id),
  );
  // Venda do mês: foi pra "Venda" neste mês e continua lá. Uma negociação conta
  // uma vez só, mesmo que tenha ido e voltado.
  const vendasNoMes = new Set(
    (eventos ?? [])
      .filter(
        (e) =>
          e.tipo === "etapa_alterada" &&
          e.descricao.includes('para "Venda"') &&
          diaEmBrasilia(e.criado_em) >= inicioDoMes &&
          e.negociacoes?.etapa === "venda",
      )
      .map((e) => e.negociacao_id),
  );

  // Propostas que vencem em até 2 dias, de negociações ainda abertas.
  const vistos = new Set<string>();
  const vencendo = (cotacoes ?? []).filter((c) => {
    if (vistos.has(c.negociacao_id)) return false; // só a mais recente de cada negociação
    vistos.add(c.negociacao_id);
    return (
      c.status === "ok" &&
      c.valida_ate != null &&
      aberta(c.negociacoes?.etapa) &&
      c.valida_ate >= hoje &&
      c.valida_ate <= somarDias(hoje, 2)
    );
  });

  const primeiroNome = perfil.nome.trim().split(/\s+/)[0] || "olá";

  return (
    <>
      <Cabecalho
        titulo={`Bom trabalho, ${primeiroNome}.`}
        descricao={`O resumo de hoje, ${formatarData(hoje)}${perfil.perfil === "admin" ? ", de toda a operação" : ""}.`}
      >
        <Link href="/negociacoes/nova" className="btn-primario">
          Nova negociação
        </Link>
      </Cabecalho>

      {aviso === "restrito" && (
        <p role="status" className="mb-5 rounded-xl bg-ambar-claro px-4 py-3 text-sm text-amber-900">
          A Configuração é só para administradores.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Negociações abertas" valor={qtdAbertas ?? 0} detalhe="ainda no funil" />
        <Indicador rotulo="Cotações hoje" valor={cotacoesHoje.length} detalhe="geradas no dia" />
        <Indicador rotulo="Propostas enviadas" valor={enviadasHoje.size} detalhe="pelo WhatsApp, hoje" />
        <Indicador rotulo="Vendas no mês" valor={vendasNoMes.size} detalhe="fechadas desde o dia 1º" />
      </div>

      {vencendo.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-bold">Propostas vencendo</h2>
          <ul className="cartao divide-y divide-linha border-ambar">
            {vencendo.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/negociacoes/${c.negociacao_id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-papel"
                >
                  <span>
                    <span className="font-semibold">{c.cliente_nome}</span>
                    <span className="text-suave"> · proposta nº {numeroDaCotacao(c.numero)}</span>
                  </span>
                  <span className="etiqueta bg-ambar-claro text-amber-900">
                    {c.valida_ate === hoje ? "vence hoje" : `vence em ${formatarData(c.valida_ate)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Pra dar sequência</h2>
          <Link href="/negociacoes" className="text-sm font-semibold text-verde hover:underline">
            Ver o funil
          </Link>
        </div>
        {emDestaque.length === 0 ? (
          <div className="cartao border-dashed p-8 text-center shadow-none">
            <p className="font-display text-lg font-semibold">Nenhuma negociação aberta.</p>
            <p className="mt-1 text-sm text-suave">Cadastre um cliente e gere a primeira proposta.</p>
            <Link href="/negociacoes/nova" className="btn-primario mt-4">
              Nova negociação
            </Link>
          </div>
        ) : (
          <ul className="cartao divide-y divide-linha">
            {emDestaque.map((n) => {
              const ultima = n.cotacoes?.[0];
              return (
                <li key={n.id}>
                  <Link
                    href={`/negociacoes/${n.id}`}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-papel"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold">{n.cliente_nome}</span>
                      <span className="block truncate text-sm text-suave">
                        {n.veiculo_marca} {n.veiculo_modelo} · {rotuloDoAno(n.veiculo_ano)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      {ultima && (
                        <span className="num text-sm font-semibold">
                          {resumoCurto(ultima.status, ultima.resumo)}
                        </span>
                      )}
                      <EtiquetaDeEtapa etapa={n.etapa} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
