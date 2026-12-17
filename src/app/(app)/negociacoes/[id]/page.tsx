import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AcoesDaProposta } from "@/components/acoes-da-proposta";
import { MoverEtapa } from "@/components/mover-etapa";
import {
  Cabecalho,
  EtiquetaDeEtapa,
  MOTIVOS_FORA_DA_TABELA,
  NOMES_DOS_TIPOS,
} from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import {
  NOMES_DAS_UFS,
  diaEmBrasilia,
  formatarCelular,
  veiculoNaFrase,
  formatarData,
  formatarDataHora,
  formatarReais,
  hojeEmBrasilia,
  linkDoWhatsApp,
  numeroDaCotacao,
} from "@/lib/formato";
import { MARCA } from "@/lib/marca";
import { adesaoVariaPorPlano, rotuloDoAno, type Negociacao, type Retrato } from "@/lib/negociacoes";
import { origemDoApp } from "@/lib/url";

export const metadata: Metadata = { title: "Negociação" };

interface CotacaoDaLista {
  id: string;
  numero: number;
  token: string;
  status: "ok" | "fora_da_tabela";
  criado_em: string;
  data: string;
  valida_ate: string | null;
  motivo: string | null;
  plano_escolhido: string | null;
  mensalidade_final_centavos: number | null;
  retrato: Retrato;
  proposta_visualizacoes: { count: number }[];
}

export default async function PaginaDaNegociacao({
  params,
  searchParams,
}: PageProps<"/negociacoes/[id]">) {
  const { id } = await params;
  const { cotacao: recemGerada } = await searchParams;
  const { supabase, perfil } = await exigirUsuario();

  const [{ data: n }, { data: cotacoes }, { data: eventos }] = await Promise.all([
    supabase
      .from("negociacoes")
      .select("*, perfis(nome), bases(nome)")
      .eq("id", id)
      .maybeSingle<Negociacao & { perfis: { nome: string } | null; bases: { nome: string } | null }>(),
    supabase
      .from("cotacoes")
      .select(
        "id, numero, token, status, criado_em, data, valida_ate, motivo, plano_escolhido, mensalidade_final_centavos, retrato, proposta_visualizacoes(count)",
      )
      .eq("negociacao_id", id)
      .order("criado_em", { ascending: false })
      .returns<CotacaoDaLista[]>(),
    supabase
      .from("negociacao_eventos")
      .select("id, tipo, descricao, criado_em, perfis(nome)")
      .eq("negociacao_id", id)
      .order("criado_em", { ascending: false })
      .limit(50)
      .returns<{ id: number; tipo: string; descricao: string; criado_em: string; perfis: { nome: string } | null }[]>(),
  ]);
  if (!n) notFound();

  const origem = await origemDoApp();
  const hoje = hojeEmBrasilia();
  const fechada = n.etapa === "venda" || n.etapa === "perdida";
  const lista = cotacoes ?? [];
  const primeiroNome = n.cliente_nome.trim().split(/\s+/)[0];

  return (
    <>
      <Cabecalho
        titulo={n.cliente_nome}
        voltar={{ href: "/negociacoes", rotulo: "Funil" }}
        descricao={
          <span className="flex flex-wrap items-center gap-2">
            <EtiquetaDeEtapa etapa={n.etapa} />
            <span className="num">Negociação nº {n.numero}</span>
            <span>· criada em {formatarDataHora(n.criado_em)}</span>
            {perfil.perfil === "admin" && n.perfis?.nome && <span>· {n.perfis.nome}</span>}
          </span>
        }
      >
        <Link href={`/negociacoes/${id}/editar`} className="btn-secundario">
          Editar dados
        </Link>
        {!fechada && (
          <Link href={`/negociacoes/${id}/cotar`} className="btn-primario">
            {lista.length ? "Nova cotação" : "Cotar"}
          </Link>
        )}
      </Cabecalho>

      {n.etapa === "perdida" && n.motivo_perda && (
        <p className="mb-5 rounded-xl bg-perigo-claro px-4 py-3 text-sm text-perigo">
          <strong>Perdida:</strong> {n.motivo_perda}
        </p>
      )}

      <section className="cartao mb-5 p-5">
        <p className="sobrelinha mb-3">Etapa no funil</p>
        <MoverEtapa negociacaoId={id} etapa={n.etapa} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          <section>
            <h2 className="mb-3 text-lg font-bold">Cotações</h2>
            {lista.length === 0 ? (
              <div className="cartao border-dashed p-6 text-center shadow-none">
                <p className="font-semibold">Ainda não tem cotação.</p>
                <p className="mt-1 text-sm text-suave">
                  Compare os planos e gere a proposta pra enviar ao cliente.
                </p>
                {!fechada && (
                  <Link href={`/negociacoes/${id}/cotar`} className="btn-primario mt-4">
                    Cotar agora
                  </Link>
                )}
              </div>
            ) : (
              <ul className="space-y-3">
                {lista.map((c, i) => {
                  const r = c.retrato.resultado;
                  const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : null;
                  const vencida = c.valida_ate != null && hoje > c.valida_ate;
                  const link = `${origem}/p/${c.token}`;
                  const vistas = c.proposta_visualizacoes?.[0]?.count ?? 0;
                  const veiculo = veiculoNaFrase(n.veiculo_tipo, n.veiculo_modelo);
                  // Proposta vencida não promete validade na mensagem pronta.
                  const mensagem =
                    `Olá, ${primeiroNome}! Aqui é ${perfil.nome.split(" ")[0]}, da ${MARCA.nome}. ` +
                    `Segue a proposta de proteção ${veiculo.de} ${veiculo.nome}: ${link}\n` +
                    (vencida ? "" : `Ela vale até ${formatarData(c.valida_ate)}. `) +
                    "Qualquer dúvida, é só me chamar.";
                  return (
                    <li
                      key={c.id}
                      className={`cartao p-5 ${c.id === recemGerada ? "border-verde ring-2 ring-verde" : ""}`}
                    >
                      {c.id === recemGerada &&
                        (c.status === "ok" && vencida ? (
                          <p className="mb-3 rounded-lg bg-ambar-claro px-3 py-2 text-sm font-semibold text-amber-900">
                            Cotação gerada com a data de {formatarData(c.data)}: a proposta já está vencida
                            (valia até {formatarData(c.valida_ate)}). Pra enviar ao cliente, gere outra com a
                            data de hoje.
                          </p>
                        ) : (
                          <p className="mb-3 rounded-lg bg-verde-claro px-3 py-2 text-sm font-semibold text-verde-forte">
                            {c.status === "ok"
                              ? "Cotação gerada. Agora é só enviar a proposta pro cliente."
                              : "Cotação registrada como fora da tabela."}
                          </p>
                        ))}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-lg font-bold">
                            <span className="num">Cotação nº {numeroDaCotacao(c.numero)}</span>
                            {i === 0 && lista.length > 1 && (
                              <span className="etiqueta ml-2 bg-tinta text-white">mais recente</span>
                            )}
                          </p>
                          <p className="text-sm text-suave">
                            Gerada em {formatarDataHora(c.criado_em)}
                            {c.data !== diaEmBrasilia(c.criado_em)
                              ? ` · tabela do dia ${formatarData(c.data)}`
                              : ""}
                          </p>
                        </div>
                        {c.status === "ok" ? (
                          <span
                            className={`etiqueta ${vencida ? "bg-perigo-claro text-perigo" : "bg-verde-claro text-verde-forte"}`}
                          >
                            {vencida ? "Vencida em" : "Válida até"} {formatarData(c.valida_ate)}
                          </span>
                        ) : (
                          <span className="etiqueta bg-ambar-claro text-amber-900">Fora da tabela</span>
                        )}
                      </div>

                      {r.status === "ok" ? (
                        <>
                          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                            {r.planos.map((p) => (
                              <li
                                key={p.plano}
                                className={`rounded-xl border px-3 py-2 ${p.selecionado ? "border-verde bg-verde-claro" : "border-linha"}`}
                              >
                                <p className="text-sm font-semibold">
                                  {p.nome}
                                  {p.selecionado && <span className="text-verde-forte"> · escolhido</span>}
                                </p>
                                <p className="num font-display text-lg font-bold">
                                  {formatarReais(p.mensalidade_final_centavos)}
                                  <span className="text-sm font-normal text-suave">/mês</span>
                                </p>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-3 text-sm text-suave">
                            Adesão{" "}
                            <span className="num font-semibold text-tinta">
                              {adesaoVariaPorPlano(r) ? "conforme o plano" : formatarReais(r.adesao_final_centavos)}
                            </span>
                            {" · "}participação{" "}
                            <span className="num font-semibold text-tinta">{formatarReais(r.participacao.valor_centavos)}</span>
                            {r.cupom_pct ? ` · cupom de ${r.cupom_pct}%` : ""}
                            {!escolhido ? " · cliente ainda não escolheu o plano" : ""}
                          </p>
                          <p className="mt-1 text-sm text-suave">
                            {vistas > 0
                              ? `O cliente abriu a proposta ${vistas} ${vistas === 1 ? "vez" : "vezes"}.`
                              : "O cliente ainda não abriu a proposta."}
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <AcoesDaProposta
                              cotacaoId={c.id}
                              link={link}
                              whatsapp={linkDoWhatsApp(n.cliente_celular, mensagem)}
                            />
                            <Link href={`/cotacoes/${c.id}`} className="text-sm font-semibold text-verde hover:underline">
                              Ver o retrato completo
                            </Link>
                          </div>
                        </>
                      ) : (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <p className="text-sm">
                            <strong>{MOTIVOS_FORA_DA_TABELA[r.motivo] ?? r.motivo}.</strong> {r.mensagem}
                          </p>
                          <Link href={`/cotacoes/${c.id}`} className="text-sm font-semibold text-verde hover:underline">
                            Ver o retrato completo
                          </Link>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold">Histórico</h2>
            <ol className="cartao divide-y divide-linha">
              {(eventos ?? []).map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 py-3 text-sm">
                  <span>{e.descricao}</span>
                  <span className="num text-xs text-suave">
                    {formatarDataHora(e.criado_em)}
                    {e.perfis?.nome ? ` · ${e.perfis.nome}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="cartao p-5">
            <p className="sobrelinha">Cliente</p>
            <p className="mt-1 font-semibold">{n.cliente_nome}</p>
            <p className="num text-sm">{formatarCelular(n.cliente_celular)}</p>
            {n.cliente_email && <p className="break-all text-sm text-suave">{n.cliente_email}</p>}
            <a
              href={linkDoWhatsApp(n.cliente_celular)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secundario btn-pequeno mt-3"
            >
              Abrir conversa no WhatsApp
            </a>
          </section>
          <section className="cartao p-5">
            <p className="sobrelinha">Veículo</p>
            <p className="mt-1 font-semibold">
              {n.veiculo_marca} {n.veiculo_modelo}
            </p>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Tipo</dt>
                <dd>{NOMES_DOS_TIPOS[n.veiculo_tipo]}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Ano</dt>
                <dd className="num">{rotuloDoAno(n.veiculo_ano)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Placa</dt>
                <dd className="num">{n.veiculo_placa ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Valor FIPE</dt>
                <dd className="num font-semibold">{formatarReais(n.veiculo_valor_fipe_centavos)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Circula em</dt>
                <dd>{n.veiculo_uf ? NOMES_DAS_UFS[n.veiculo_uf] : "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-suave">Base</dt>
                <dd>{n.bases?.nome ?? n.base_id}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
