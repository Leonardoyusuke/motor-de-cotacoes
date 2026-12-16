import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho, MOTIVOS_FORA_DA_TABELA, NOMES_DOS_TIPOS } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import {
  formatarData,
  formatarDataHora,
  formatarReais,
  hojeEmBrasilia,
  NOMES_DAS_UFS,
  numeroDaCotacao,
} from "@/lib/formato";
import { adesaoVariaPorPlano, rotuloDoAno, type Retrato } from "@/lib/negociacoes";

export const metadata: Metadata = { title: "Cotação" };

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="text-suave">{rotulo}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}

/** O retrato completo da cotação (R26), pra conferência interna. */
export default async function PaginaDaCotacao({ params }: PageProps<"/cotacoes/[id]">) {
  const { id } = await params;
  const { supabase } = await exigirUsuario();
  const { data: c } = await supabase
    .from("cotacoes")
    .select("id, numero, token, status, criado_em, data, valida_ate, negociacao_id, retrato")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      numero: number;
      token: string;
      status: string;
      criado_em: string;
      data: string;
      valida_ate: string | null;
      negociacao_id: string;
      retrato: Retrato;
    }>();
  if (!c) notFound();

  const { retrato } = c;
  const r = retrato.resultado;
  const vencida = c.valida_ate != null && hojeEmBrasilia() > c.valida_ate;

  return (
    <>
      <Cabecalho
        titulo={`Cotação nº ${numeroDaCotacao(c.numero)}`}
        voltar={{ href: `/negociacoes/${c.negociacao_id}`, rotulo: `Negociação de ${retrato.cliente.nome}` }}
        descricao="Este é o retrato gravado na hora da cotação. Ele não muda, mesmo que a tabela mude."
      >
        {r.status === "ok" && (
          <a href={`/p/${c.token}`} target="_blank" rel="noopener noreferrer" className="btn-primario">
            Abrir proposta
          </a>
        )}
      </Cabecalho>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="cartao p-5">
          <p className="sobrelinha">Emissão</p>
          <dl className="mt-2 divide-y divide-linha text-sm">
            <Linha rotulo="Gerada em">
              <span className="num">{formatarDataHora(c.criado_em)}</span>
            </Linha>
            <Linha rotulo="Data da cotação">
              <span className="num">{formatarData(c.data)}</span>
            </Linha>
            {c.valida_ate && (
              <Linha rotulo="Válida até">
                <span className={`num ${vencida ? "text-perigo" : ""}`}>
                  {formatarData(c.valida_ate)}
                  {vencida ? " (vencida)" : ""}
                </span>
              </Linha>
            )}
            <Linha rotulo="Quem cotou">{retrato.cotado_por.nome}</Linha>
            <Linha rotulo="Vendedor">{retrato.vendedor.nome}</Linha>
            <Linha rotulo="Base">{retrato.base.nome}</Linha>
          </dl>
        </section>

        <section className="cartao p-5">
          <p className="sobrelinha">Cliente e veículo</p>
          <dl className="mt-2 divide-y divide-linha text-sm">
            <Linha rotulo="Cliente">{retrato.cliente.nome}</Linha>
            <Linha rotulo="Veículo">
              {retrato.veiculo.marca} {retrato.veiculo.modelo}
            </Linha>
            <Linha rotulo="Tipo e ano">
              {NOMES_DOS_TIPOS[retrato.veiculo.tipo]} · {rotuloDoAno(retrato.veiculo.ano_modelo)}
            </Linha>
            <Linha rotulo="Valor FIPE">
              <span className="num">{formatarReais(retrato.veiculo.valor_fipe_centavos)}</span>
            </Linha>
            <Linha rotulo="Circula em">
              {retrato.veiculo.uf ? (NOMES_DAS_UFS[retrato.veiculo.uf] ?? retrato.veiculo.uf) : "—"}
            </Linha>
          </dl>
        </section>

        <section className="cartao p-5 lg:col-span-2">
          <p className="sobrelinha">Enquadramento</p>
          <dl className="mt-2 grid gap-x-8 text-sm sm:grid-cols-2">
            <div className="divide-y divide-linha">
              <Linha rotulo="Regional">{r.regional_nome}</Linha>
              <Linha rotulo="Tabela">{r.tabela_nome}</Linha>
              <Linha rotulo="Categoria">{r.categoria_nome ?? "—"}</Linha>
            </div>
            <div className="divide-y divide-linha">
              {r.status === "ok" ? (
                <>
                  <Linha rotulo="Faixa">
                    <span className="num">
                      {formatarReais(r.faixa[0])} a {formatarReais(r.faixa[1])}
                    </span>
                  </Linha>
                  <Linha rotulo="Participação">
                    <span className="num">
                      {formatarReais(r.participacao.valor_centavos)}
                      {r.participacao.tipo === "percentual" && r.participacao.bps != null
                        ? ` (${(r.participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE)`
                        : " (fixa)"}
                    </span>
                  </Linha>
                  <Linha rotulo="Adesão da cotação">
                    <span className="num">
                      {adesaoVariaPorPlano(r)
                        ? `Conforme o plano (de tabela ${formatarReais(r.adesao_original_centavos)})`
                        : formatarReais(r.adesao_final_centavos) +
                          (r.adesao_final_centavos !== r.adesao_original_centavos
                            ? ` (de tabela ${formatarReais(r.adesao_original_centavos)})`
                            : "")}
                    </span>
                  </Linha>
                  <Linha rotulo="Rastreador">{r.cobra_rastreador ? "Obrigatório" : "Não exige"}</Linha>
                </>
              ) : (
                <>
                  <Linha rotulo="Situação">Fora da tabela</Linha>
                  <Linha rotulo="Motivo">{MOTIVOS_FORA_DA_TABELA[r.motivo] ?? r.motivo}</Linha>
                  {r.teto_centavos != null && (
                    <Linha rotulo="Teto da categoria">
                      <span className="num">{formatarReais(r.teto_centavos)}</span>
                    </Linha>
                  )}
                  {r.cobre_desde != null && (
                    <Linha rotulo="Cobre a partir de">
                      <span className="num">{r.cobre_desde}</span>
                    </Linha>
                  )}
                </>
              )}
            </div>
          </dl>
          {r.status === "fora_da_tabela" && <p className="mt-3 text-sm">{r.mensagem}</p>}
        </section>

        {r.status === "ok" &&
          r.planos.map((p) => (
            <section
              key={p.plano}
              className={`cartao p-5 ${p.selecionado ? "border-verde ring-2 ring-verde" : ""}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">{p.nome}</h2>
                {p.selecionado && <span className="etiqueta bg-verde text-white">Escolhido</span>}
              </div>
              <dl className="mt-2 divide-y divide-linha text-sm">
                <Linha rotulo="Mensalidade de tabela">
                  <span className="num">{formatarReais(p.mensalidade_original_centavos)}</span>
                </Linha>
                <Linha rotulo="Adicionais marcados">
                  <span className="num">+ {formatarReais(p.adicionais_centavos)}</span>
                </Linha>
                <Linha rotulo="Cupom">{p.cupom_pct ? `${p.cupom_pct}%` : "Sem cupom"}</Linha>
                <Linha rotulo="Mensalidade final">
                  <span className="num text-base">{formatarReais(p.mensalidade_final_centavos)}</span>
                </Linha>
                <Linha rotulo="Adesão de tabela">
                  <span className="num">{formatarReais(p.adesao_original_centavos)}</span>
                </Linha>
                <Linha rotulo="Adesão final">
                  <span className="num">{formatarReais(p.adesao_final_centavos)}</span>
                </Linha>
              </dl>
              <p className="sobrelinha mt-4">Adicionais oferecidos</p>
              <ul className="mt-1.5 space-y-1 text-sm">
                {p.adicionais.length === 0 && <li className="text-suave">Nenhum.</li>}
                {p.adicionais.map((a) => (
                  <li key={a.adicional} className="flex justify-between gap-3">
                    <span>
                      {a.marcado ? "☑" : "☐"} {a.nome}
                    </span>
                    <span className="num">{formatarReais(a.preco_centavos)}</span>
                  </li>
                ))}
              </ul>
              <details className="mt-4 text-sm">
                <summary className="sobrelinha cursor-pointer">Serviços ({p.qtd_servicos})</summary>
                <ul className="mt-1.5 list-inside list-disc space-y-1">
                  {p.servicos.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </details>
            </section>
          ))}
      </div>

      <p className="mt-5 text-sm text-suave">
        Precisa mudar alguma coisa?{" "}
        <Link href={`/negociacoes/${c.negociacao_id}/cotar`} className="font-semibold text-verde hover:underline">
          Gere uma nova cotação
        </Link>
        : esta fica guardada como está.
      </p>
    </>
  );
}
