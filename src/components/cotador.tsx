"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { gerarCotacao, simularCotacao } from "@/app/(app)/negociacoes/acoes";
import {
  centavosParaCampo,
  formatarData,
  formatarReais,
  reaisParaCentavos,
} from "@/lib/formato";
import type { CotacaoOk, PlanoCotado, ResultadoCotacao } from "@/lib/motor/tipos";
import type { Ajustes } from "@/lib/negociacoes";

const CUPONS = [null, 5, 10, 15] as const;
const SERVICOS_A_MOSTRAR = 6;

function PlanoCartao({
  plano,
  escolhido,
  ocupado,
  aoEscolher,
  aoMarcarAdicional,
  aoCombinarAdesao,
}: {
  plano: PlanoCotado;
  escolhido: boolean;
  ocupado: boolean;
  aoEscolher: () => void;
  aoMarcarAdicional: (adicional: string, marcado: boolean) => void;
  aoCombinarAdesao: (centavos: number | null) => void;
}) {
  const [adesao, setAdesao] = useState(centavosParaCampo(plano.adesao_final_centavos));
  // Se a adesão do plano mudar por fora (outra data de cotação, outra tabela),
  // o campo acompanha. Sem isso ele mostraria a adesão da tabela anterior e, ao
  // sair do campo, ela seria gravada como se tivesse sido combinada.
  const [adesaoVista, setAdesaoVista] = useState(plano.adesao_final_centavos);
  if (plano.adesao_final_centavos !== adesaoVista) {
    setAdesaoVista(plano.adesao_final_centavos);
    setAdesao(centavosParaCampo(plano.adesao_final_centavos));
  }
  const comDesconto = plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;
  const marcados = new Set(plano.adicionais_marcados);

  // Adicional que conflita com um já marcado fica travado (R21).
  const travado = (id: string, conflitaCom: string[]) =>
    !marcados.has(id) &&
    plano.adicionais.some(
      (a) => a.marcado && (a.conflita_com.includes(id) || conflitaCom.includes(a.adicional)),
    );

  return (
    <article
      className={`cartao flex flex-col p-5 transition-shadow ${
        escolhido ? "border-verde ring-2 ring-verde" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">{plano.nome}</h3>
          {plano.descricao && <p className="text-sm text-suave">{plano.descricao}</p>}
        </div>
        {escolhido && <span className="etiqueta bg-verde text-white">Escolhido</span>}
      </div>

      <p className="mt-4">
        <span className="num font-display text-[34px] font-bold leading-none">
          {formatarReais(plano.mensalidade_final_centavos)}
        </span>
        <span className="text-suave">/mês</span>
      </p>
      <p className="mt-1 min-h-5 text-sm text-suave">
        {comDesconto && (
          <>
            Tabela <span className="num">{formatarReais(plano.mensalidade_original_centavos)}</span>
            {plano.adicionais_centavos > 0 && (
              <>
                {" "}
                + adicionais <span className="num">{formatarReais(plano.adicionais_centavos)}</span>
              </>
            )}
            {plano.cupom_pct ? <> − cupom de {plano.cupom_pct}%</> : null}
          </>
        )}
      </p>

      <button
        type="button"
        onClick={aoEscolher}
        aria-pressed={escolhido}
        disabled={ocupado}
        className={`mt-4 w-full ${escolhido ? "btn-secundario" : "btn-primario"}`}
      >
        {escolhido ? "Desmarcar plano" : `Cliente escolheu o ${plano.nome}`}
      </button>

      <div className="mt-5 border-t border-linha pt-4">
        <p className="sobrelinha">Serviços do plano ({plano.qtd_servicos})</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {plano.servicos.slice(0, SERVICOS_A_MOSTRAR).map((s) => (
            <li key={s} className="flex gap-2">
              <span aria-hidden="true" className="text-verde">
                ✓
              </span>
              {s}
            </li>
          ))}
        </ul>
        {plano.servicos.length > SERVICOS_A_MOSTRAR && (
          <details className="mt-1.5 text-sm">
            <summary className="cursor-pointer font-semibold text-verde">
              + {plano.servicos.length - SERVICOS_A_MOSTRAR} serviços
            </summary>
            <ul className="mt-1.5 space-y-1.5">
              {plano.servicos.slice(SERVICOS_A_MOSTRAR).map((s) => (
                <li key={s} className="flex gap-2">
                  <span aria-hidden="true" className="text-verde">
                    ✓
                  </span>
                  {s}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {plano.adicionais.length > 0 && (
        <fieldset className="mt-5 border-t border-linha pt-4">
          <legend className="sobrelinha float-left mb-2 w-full">Adicionais</legend>
          <div className="clear-both space-y-1">
            {plano.adicionais.map((a) => {
              const bloqueado = travado(a.adicional, a.conflita_com);
              return (
                <label
                  key={a.adicional}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-papel ${
                    bloqueado ? "cursor-not-allowed opacity-50" : ""
                  }`}
                  title={bloqueado ? "Não pode ir junto com outro adicional marcado" : undefined}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-verde"
                      checked={a.marcado}
                      disabled={ocupado || bloqueado}
                      onChange={(e) => aoMarcarAdicional(a.adicional, e.target.checked)}
                    />
                    {a.nome}
                  </span>
                  <span className="num shrink-0 font-semibold">
                    {a.preco_centavos > 0 ? `+ ${formatarReais(a.preco_centavos)}` : "sem custo"}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-5 border-t border-linha pt-4">
        <label htmlFor={`adesao-${plano.plano}`} className="sobrelinha block">
          Adesão combinada
        </label>
        <div className="mt-2 flex items-center gap-2">
          <div className="relative w-36">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-suave">
              R$
            </span>
            <input
              id={`adesao-${plano.plano}`}
              inputMode="decimal"
              className="campo num pl-10"
              value={adesao}
              onChange={(e) => setAdesao(e.target.value)}
              onBlur={() => {
                const centavos = reaisParaCentavos(adesao);
                if (centavos === null || centavos < 0) {
                  setAdesao(centavosParaCampo(plano.adesao_original_centavos));
                  aoCombinarAdesao(null);
                  return;
                }
                setAdesao(centavosParaCampo(centavos));
                aoCombinarAdesao(centavos === plano.adesao_original_centavos ? null : centavos);
              }}
            />
          </div>
          <p className="text-xs text-suave">
            De tabela: <span className="num">{formatarReais(plano.adesao_original_centavos)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}

export function Cotador({
  negociacaoId,
  resultadoInicial,
  dataInicial,
  hoje,
}: {
  negociacaoId: string;
  resultadoInicial: ResultadoCotacao;
  dataInicial: string;
  hoje: string;
}) {
  const [ajustes, setAjustes] = useState<Ajustes>({
    data: null,
    plano: null,
    adicionais: {},
    adesoes: {},
    cupom_pct: null,
  });
  const [resultado, setResultado] = useState(resultadoInicial);
  const [data, setData] = useState(dataInicial);
  const [erro, setErro] = useState("");
  const [simulando, iniciarSimulacao] = useTransition();
  const [gerando, iniciarGeracao] = useTransition();
  const pedido = useRef(0);

  // O último resultado bom continua na tela se um ajuste der erro.
  const [ultimoOk, setUltimoOk] = useState<CotacaoOk | null>(
    resultadoInicial.status === "ok" ? resultadoInicial : null,
  );

  function aplicar(novos: Ajustes) {
    setAjustes(novos);
    setErro("");
    const meu = ++pedido.current;
    iniciarSimulacao(async () => {
      const r = await simularCotacao(negociacaoId, novos);
      if (meu !== pedido.current) return;
      setResultado(r.resultado);
      setData(r.data);
      if (r.resultado.status === "ok") setUltimoOk(r.resultado);
      if (r.resultado.status === "erro") setErro(r.resultado.mensagem);
    });
  }

  function gerar() {
    setErro("");
    iniciarGeracao(async () => {
      const r = await gerarCotacao(negociacaoId, ajustes);
      if (r?.erro) setErro(r.erro);
    });
  }

  const ocupado = simulando || gerando;

  const campoDeData = (
    <div>
      <label htmlFor="data-cotacao" className="rotulo">
        Data da cotação
      </label>
      <input
        id="data-cotacao"
        type="date"
        max={hoje}
        value={ajustes.data ?? data}
        onChange={(e) => aplicar({ ...ajustes, data: e.target.value || null })}
        className="campo num"
      />
      <p className="mt-1 text-xs text-suave">
        Vale a tabela vigente nesse dia. O normal é hoje ({formatarData(hoje)}).
      </p>
    </div>
  );

  if (resultado.status === "fora_da_tabela") {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <section className="cartao border-ambar bg-ambar-claro p-6">
          <p className="sobrelinha text-amber-900">Fora da tabela</p>
          <h2 className="mt-1 text-xl font-bold">{resultado.mensagem}</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-suave">Regional</dt>
              <dd className="font-semibold">{resultado.regional_nome}</dd>
            </div>
            <div>
              <dt className="text-suave">Tabela</dt>
              <dd className="font-semibold">{resultado.tabela_nome}</dd>
            </div>
            {resultado.categoria_nome && (
              <div>
                <dt className="text-suave">Categoria</dt>
                <dd className="font-semibold">{resultado.categoria_nome}</dd>
              </div>
            )}
            {resultado.teto_centavos != null && (
              <div>
                <dt className="text-suave">Teto da categoria</dt>
                <dd className="num font-semibold">{formatarReais(resultado.teto_centavos)}</dd>
              </div>
            )}
            {resultado.cobre_desde != null && (
              <div>
                <dt className="text-suave">Cobre a partir de</dt>
                <dd className="num font-semibold">{resultado.cobre_desde}</dd>
              </div>
            )}
          </dl>
          <p className="mt-4 text-sm text-amber-950">
            Não há plano pra oferecer. Registre a cotação mesmo assim: ela fica no histórico da
            negociação, com o motivo, pra ninguém cotar esse veículo de novo sem saber.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-primario" onClick={gerar} disabled={ocupado}>
              {gerando ? "Registrando…" : "Registrar cotação sem planos"}
            </button>
            <Link href={`/negociacoes/${negociacaoId}/editar`} className="btn-secundario">
              Corrigir dados do veículo
            </Link>
          </div>
          {erro && (
            <p role="alert" className="mt-3 rounded-lg bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo">
              {erro}
            </p>
          )}
        </section>
        <aside className="cartao h-fit p-5">{campoDeData}</aside>
      </div>
    );
  }

  const visivel = resultado.status === "ok" ? resultado : ultimoOk;

  if (!visivel) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <section className="cartao border-perigo/30 bg-perigo-claro p-6">
          <p className="sobrelinha text-perigo">Não deu pra cotar</p>
          <h2 className="mt-1 text-xl font-bold">
            {resultado.status === "erro" ? resultado.mensagem : "Confira os dados."}
          </h2>
          <p className="mt-2 text-sm">
            Corrija os dados da negociação e a cotação aparece na hora.
          </p>
          <Link href={`/negociacoes/${negociacaoId}/editar`} className="btn-primario mt-5">
            Corrigir dados
          </Link>
        </section>
        <aside className="cartao h-fit p-5">{campoDeData}</aside>
      </div>
    );
  }

  const escolhido = visivel.planos.find((p) => p.selecionado);

  return (
    <div className="grid gap-5 pb-28 lg:grid-cols-[1fr_20rem] lg:pb-0">
      <div>
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">
            Regional {visivel.regional_nome}
          </span>
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">{visivel.tabela_nome}</span>
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">
            {visivel.categoria_nome}
          </span>
          <span className="etiqueta num bg-white text-tinta ring-1 ring-linha">
            Faixa {formatarReais(visivel.faixa[0])} a {formatarReais(visivel.faixa[1])}
          </span>
        </div>

        <div
          className={`grid gap-4 ${visivel.planos.length > 1 ? "md:grid-cols-2" : "max-w-xl"} ${
            simulando ? "opacity-70" : ""
          }`}
        >
          {visivel.planos.map((plano) => (
            <PlanoCartao
              key={plano.plano}
              plano={plano}
              escolhido={plano.selecionado}
              ocupado={ocupado}
              aoEscolher={() =>
                aplicar({ ...ajustes, plano: plano.selecionado ? null : plano.plano })
              }
              aoMarcarAdicional={(adicional, marcado) => {
                const atuais = new Set(ajustes.adicionais[plano.plano] ?? []);
                if (marcado) atuais.add(adicional);
                else atuais.delete(adicional);
                aplicar({
                  ...ajustes,
                  adicionais: { ...ajustes.adicionais, [plano.plano]: [...atuais] },
                });
              }}
              aoCombinarAdesao={(centavos) => {
                const adesoes = { ...ajustes.adesoes };
                if (centavos === null) delete adesoes[plano.plano];
                else adesoes[plano.plano] = centavos;
                aplicar({ ...ajustes, adesoes });
              }}
            />
          ))}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:h-fit">
        <div className="cartao space-y-5 p-5">
          <fieldset>
            <legend className="rotulo">Cupom de desconto</legend>
            <div className="grid grid-cols-4 gap-1.5">
              {CUPONS.map((c) => (
                <button
                  key={String(c)}
                  type="button"
                  aria-pressed={ajustes.cupom_pct === c}
                  disabled={ocupado}
                  onClick={() => aplicar({ ...ajustes, cupom_pct: c })}
                  className={`min-h-11 cursor-pointer rounded-lg border text-sm font-semibold ${
                    ajustes.cupom_pct === c
                      ? "border-verde bg-verde text-white"
                      : "border-linha bg-white hover:bg-papel"
                  }`}
                >
                  {c === null ? "Sem" : `${c}%`}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-suave">
              Só na mensalidade. Não mexe na adesão nem na participação.
            </p>
          </fieldset>

          {campoDeData}

          <dl className="space-y-2.5 border-t border-linha pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-suave">Adesão (uma vez)</dt>
              <dd className="num text-right font-semibold">
                {formatarReais(visivel.adesao_final_centavos)}
                {visivel.adesao_final_centavos !== visivel.adesao_original_centavos && (
                  <span className="ml-1.5 font-normal text-suave line-through">
                    {formatarReais(visivel.adesao_original_centavos)}
                  </span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-suave">Participação em evento</dt>
              <dd className="num text-right font-semibold">
                {formatarReais(visivel.participacao.valor_centavos)}
                {visivel.participacao.tipo === "percentual" && visivel.participacao.bps != null && (
                  <span className="block text-xs font-normal text-suave">
                    {(visivel.participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE
                  </span>
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-suave">Rastreador</dt>
              <dd className="font-semibold">
                {visivel.cobra_rastreador ? "Obrigatório" : "Não exige"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-suave">Proposta válida até</dt>
              <dd className="num font-semibold">{formatarData(visivel.valida_ate)}</dd>
            </div>
          </dl>
        </div>

        {/* No celular o botão fica preso embaixo, sempre à mão. */}
        <div className="nao-imprimir fixed inset-x-0 bottom-0 z-10 border-t border-linha bg-white p-3 shadow-[0_-8px_24px_-12px_rgb(14_42_36/0.25)] lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
          {erro && (
            <p role="alert" className="mb-2 rounded-lg bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo">
              {erro}
            </p>
          )}
          <button
            type="button"
            className="btn-ambar w-full"
            onClick={gerar}
            disabled={ocupado || resultado.status !== "ok"}
          >
            {gerando
              ? "Gerando a cotação…"
              : escolhido
                ? `Gerar cotação · ${escolhido.nome} ${formatarReais(escolhido.mensalidade_final_centavos)}/mês`
                : "Gerar cotação com os planos"}
          </button>
          <p className="mt-1.5 text-center text-xs text-suave">
            {escolhido
              ? "Depois de gerada, a cotação não muda mais."
              : "Sem plano escolhido, a proposta mostra as opções pro cliente decidir."}
          </p>
        </div>
      </aside>
    </div>
  );
}
