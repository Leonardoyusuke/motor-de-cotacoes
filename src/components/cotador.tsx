"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { gerarCotacao, simularCotacao } from "@/app/(app)/negociacoes/acoes";
import {
  centavosParaCampo,
  formatarData,
  formatarReais,
  reaisParaCentavos,
} from "@/lib/formato";
import type { PlanoCotado, ResultadoCotacao } from "@/lib/motor/tipos";
import {
  adesaoVariaPorPlano,
  AJUSTES_VAZIOS,
  impressaoDaCotacao,
  type Ajustes,
} from "@/lib/negociacoes";

const CUPONS = [null, 5, 10, 15] as const;
const SERVICOS_A_MOSTRAR = 6;
const DATA_COMPLETA = /^[12]\d{3}-\d\d-\d\d$/;

function PlanoCartao({
  plano,
  escolhido,
  marcados,
  travado,
  aoEscolher,
  aoMarcarAdicional,
  aoCombinarAdesao,
}: {
  plano: PlanoCotado;
  /** O que o vendedor marcou na tela. Vale na hora, antes de o preço voltar. */
  escolhido: boolean;
  marcados: ReadonlySet<string>;
  /** A cotação está sendo gravada: nada mais muda. */
  travado: boolean;
  aoEscolher: () => void;
  aoMarcarAdicional: (adicional: string, marcado: boolean) => void;
  aoCombinarAdesao: (centavos: number | null) => void;
}) {
  const [adesao, setAdesao] = useState(centavosParaCampo(plano.adesao_final_centavos));
  // Se a adesão do plano mudar por fora (outra data de cotação, outra tabela),
  // o campo acompanha. Sem isso ele mostraria a adesão da tabela anterior e, ao
  // sair do campo, ela seria gravada como se tivesse sido combinada.
  const [adesaoVista, setAdesaoVista] = useState(plano.adesao_final_centavos);
  // Com o campo em uso, a resposta de um ajuste anterior não apaga o que está
  // sendo digitado.
  const [editando, setEditando] = useState(false);
  // Só vira adesão combinada o que a pessoa digitou nesta visita ao campo.
  const digitou = useRef(false);
  if (plano.adesao_final_centavos !== adesaoVista) {
    setAdesaoVista(plano.adesao_final_centavos);
    if (!editando) setAdesao(centavosParaCampo(plano.adesao_final_centavos));
  }
  const comDesconto = plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;

  // Adicional que conflita com um já marcado fica bloqueado (R21).
  const bloqueadoPorConflito = (id: string, conflitaCom: string[]) =>
    !marcados.has(id) &&
    plano.adicionais.some(
      (a) =>
        marcados.has(a.adicional) &&
        (a.conflita_com.includes(id) || conflitaCom.includes(a.adicional)),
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
        disabled={travado}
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
              const bloqueado = bloqueadoPorConflito(a.adicional, a.conflita_com);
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
                      className="h-5 w-5 shrink-0 accent-verde"
                      checked={marcados.has(a.adicional)}
                      disabled={travado || bloqueado}
                      onChange={(e) => aoMarcarAdicional(a.adicional, e.target.checked)}
                    />
                    <span>
                      {a.nome}
                      {bloqueado && (
                        <span className="block text-xs font-normal">Não vai junto com outro adicional marcado</span>
                      )}
                    </span>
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
              disabled={travado}
              onFocus={() => {
                setEditando(true);
                digitou.current = false;
              }}
              onChange={(e) => {
                digitou.current = true;
                setAdesao(e.target.value);
              }}
              onBlur={() => {
                setEditando(false);
                // Entrou e saiu sem digitar: o campo volta pra adesão que o
                // plano tem agora. Se a tabela mudou com o campo em foco (outra
                // data), a adesão antiga não é gravada como combinada.
                if (!digitou.current) {
                  setAdesao(centavosParaCampo(plano.adesao_final_centavos));
                  return;
                }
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
  // Os ajustes valem na tela no instante do toque; o preço vem do servidor logo
  // em seguida. O cálculo nunca é feito no navegador.
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_VAZIOS);
  const [resultado, setResultado] = useState(resultadoInicial);
  const [data, setData] = useState(dataInicial);
  // O que está escrito no campo de data. Enquanto a pessoa digita pelo teclado
  // ele passa por valores incompletos, que não viram ajuste nem consulta.
  const [campoDeDataTexto, setCampoDeDataTexto] = useState(dataInicial);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [simulando, setSimulando] = useState(false);
  const [gerando, iniciarGeracao] = useTransition();

  // Só vale a resposta do último ajuste: a de um ajuste anterior é descartada.
  const pedido = useRef(0);
  const ajustesAtuais = useRef<Ajustes>(AJUSTES_VAZIOS);
  const mostrado = useRef({ resultado: resultadoInicial, data: dataInicial });
  const simulacao = useRef<Promise<void>>(Promise.resolve());

  function mostrar(novo: ResultadoCotacao, dia: string) {
    mostrado.current = { resultado: novo, data: dia };
    // Sem data escolhida, o campo acompanha o dia que o servidor usou.
    if (ajustesAtuais.current.data == null && document.activeElement?.id !== "data-cotacao") {
      setCampoDeDataTexto(dia);
    }
    setResultado(novo);
    setData(dia);
  }

  function aplicar(novos: Ajustes) {
    ajustesAtuais.current = novos;
    setAjustes(novos);
    setErro("");
    setAviso("");
    setSimulando(true);
    const meu = ++pedido.current;
    simulacao.current = (async () => {
      // Toques em sequência (três adicionais, por exemplo) viram um pedido só.
      await new Promise((seguir) => setTimeout(seguir, 120));
      if (meu !== pedido.current) return;
      try {
        let r = await simularCotacao(negociacaoId, novos);
        if (meu !== pedido.current) return;
        if (
          r.resultado.status === "erro" &&
          r.resultado.codigo === "plano_indisponivel" &&
          novos.plano
        ) {
          // O plano escolhido não existe na tabela da nova data: solta o plano
          // e mostra as opções que valem nesse dia.
          const semPlano = { ...novos, plano: null };
          ajustesAtuais.current = semPlano;
          setAjustes(semPlano);
          setAviso("O plano escolhido não existe na tabela dessa data. Escolha de novo.");
          r = await simularCotacao(negociacaoId, semPlano);
          if (meu !== pedido.current) return;
        }
        mostrar(r.resultado, r.data);
      } catch (falha) {
        unstable_rethrow(falha);
        if (meu === pedido.current) {
          setErro(
            "Não deu pra atualizar os valores. Confira a conexão e ajuste de novo. Se o aviso continuar, recarregue a página.",
          );
        }
      } finally {
        if (meu === pedido.current) setSimulando(false);
      }
    })();
  }

  function mudarData(valor: string) {
    setCampoDeDataTexto(valor);
    // Digitando pelo teclado, o campo fica vazio no meio do mês e o ano passa
    // por 0002, 0020, 0202 até chegar em 2026. Só a data completa vira ajuste.
    if (!DATA_COMPLETA.test(valor)) return;
    aplicar({ ...ajustes, data: valor });
  }

  function desfazerAjustes() {
    setCampoDeDataTexto(hoje);
    aplicar(AJUSTES_VAZIOS);
  }

  function gerar() {
    setErro("");
    setAviso("");
    // O que estava na tela no toque. Cupom, adicional e adesão mudam só o
    // valor que o próprio vendedor acabou de pedir; trocar a data pode trocar a
    // tabela inteira, tirar o plano escolhido ou deixar o veículo fora dela.
    const antes = {
      data: mostrado.current.data,
      status: mostrado.current.resultado.status,
      plano: ajustesAtuais.current.plano,
    };
    iniciarGeracao(async () => {
      try {
        // O último ajuste precisa ter chegado na tela: o que se grava é o que o
        // vendedor está vendo.
        await simulacao.current;
        const visto = mostrado.current;
        if (visto.resultado.status === "erro") return;
        if (
          visto.data !== antes.data ||
          visto.resultado.status !== antes.status ||
          ajustesAtuais.current.plano !== antes.plano
        ) {
          // A troca de data ainda estava a caminho quando o botão foi tocado:
          // os valores chegaram agora e o vendedor ainda não viu. Não grava.
          setAviso((atual) => atual || "Os valores são de outra data. Confira e toque de novo pra gerar.");
          return;
        }
        const r = await gerarCotacao(
          negociacaoId,
          ajustesAtuais.current,
          impressaoDaCotacao(visto.resultado, visto.data),
        );
        if (!r) return;
        if (r.resultado && r.data) mostrar(r.resultado, r.data);
        if (r.erro) setErro(r.erro);
      } catch (falha) {
        // Deu certo: o servidor gravou e mandou ir pra negociação.
        unstable_rethrow(falha);
        // Caiu a conexão: os ajustes continuam na tela, é só tocar de novo.
        setErro(
          "Não deu pra gerar a cotação. Confira a conexão e toque de novo. Se o aviso continuar, recarregue a página.",
        );
      }
    });
  }

  const dataEscolhida = ajustes.data ?? data;
  const comAjustes =
    ajustes.data != null ||
    ajustes.plano != null ||
    ajustes.cupom_pct != null ||
    Object.keys(ajustes.adicionais).length > 0 ||
    Object.keys(ajustes.adesoes).length > 0;

  const campoDeData = (
    <div>
      <label htmlFor="data-cotacao" className="rotulo">
        Data da cotação
      </label>
      <input
        id="data-cotacao"
        type="date"
        value={campoDeDataTexto}
        disabled={gerando}
        onChange={(e) => mudarData(e.target.value)}
        onBlur={() => {
          // Data deixada pela metade volta pra que está valendo.
          if (!DATA_COMPLETA.test(campoDeDataTexto)) setCampoDeDataTexto(dataEscolhida);
        }}
        className="campo num"
      />
      <p className="mt-1 text-xs text-suave">
        {dataEscolhida > hoje
          ? "Data no futuro: vale a tabela vigente nesse dia."
          : `Vale a tabela vigente nesse dia. O normal é hoje (${formatarData(hoje)}).`}
      </p>
      {resultado.status === "ok" && resultado.valida_ate < hoje && (
        <p className="mt-1 text-xs font-semibold text-perigo">
          Com essa data a proposta já nasce vencida (valia até {formatarData(resultado.valida_ate)}). Pra enviar
          ao cliente, use a data de hoje.
        </p>
      )}
    </div>
  );

  // A tela tem sempre a mesma estrutura, com o campo de data no mesmo lugar:
  // assim ele não é redesenhado quando o resultado troca de tipo, e quem está
  // digitando a data não perde o foco nem o que já digitou.
  let principal: ReactNode = null;

  if (resultado.status === "fora_da_tabela") {
    principal = (
      <section className={`cartao border-ambar bg-ambar-claro p-6 ${simulando ? "opacity-70" : ""}`}>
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
          <button type="button" className="btn-primario" onClick={gerar} disabled={gerando}>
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
    );
  }

  // Com erro, a tela não mostra plano nem preço nenhum: os valores de um
  // ajuste anterior não valem pra data ou pros dados de agora.
  if (resultado.status === "erro") {
    principal = (
      <section className={`cartao border-perigo/30 bg-perigo-claro p-6 ${simulando ? "opacity-70" : ""}`}>
        <p className="sobrelinha text-perigo">Não deu pra cotar</p>
        <h2 className="mt-1 text-xl font-bold" role="alert">
          {resultado.mensagem}
        </h2>
        <p className="mt-2 text-sm">
          {comAjustes
            ? "Mude a data, desfaça os ajustes ou corrija os dados da negociação."
            : "Corrija os dados da negociação e a cotação aparece na hora."}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link href={`/negociacoes/${negociacaoId}/editar`} className="btn-primario">
            Corrigir dados
          </Link>
          {comAjustes && (
            <button type="button" className="btn-secundario" onClick={desfazerAjustes}>
              Desfazer os ajustes
            </button>
          )}
        </div>
        {erro && (
          <p role="alert" className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-medium text-perigo">
            {erro}
          </p>
        )}
      </section>
    );
  }

  const ok = resultado.status === "ok";
  const escolhido =
    resultado.status === "ok"
      ? resultado.planos.find((p) => p.plano === ajustes.plano)
      : undefined;
  const adesaoPorPlano = resultado.status === "ok" && adesaoVariaPorPlano(resultado);

  return (
    // No celular o botão fica preso embaixo; o respiro no fim da página cresce
    // junto com ele quando há um aviso, pra nada do resumo ficar escondido.
    <div className={ok ? `${erro || aviso ? "pb-52" : "pb-28"} lg:pb-0` : undefined}>
      {resultado.status === "ok" && (
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">
            Regional {resultado.regional_nome}
          </span>
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">{resultado.tabela_nome}</span>
          <span className="etiqueta bg-white text-tinta ring-1 ring-linha">
            {resultado.categoria_nome}
          </span>
          <span className="etiqueta num bg-white text-tinta ring-1 ring-linha">
            Faixa {formatarReais(resultado.faixa[0])} a {formatarReais(resultado.faixa[1])}
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        {resultado.status !== "ok" ? (
          principal
        ) : (
          <div
            className={`order-2 grid h-fit gap-4 lg:order-1 ${
              resultado.planos.length > 1 ? "md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : "max-w-xl"
            } ${simulando ? "opacity-70" : ""}`}
          >
            {resultado.planos.map((plano) => (
              <PlanoCartao
                key={plano.plano}
                plano={plano}
                escolhido={ajustes.plano === plano.plano}
                marcados={new Set(ajustes.adicionais[plano.plano] ?? [])}
                travado={gerando}
                aoEscolher={() =>
                  aplicar({ ...ajustes, plano: ajustes.plano === plano.plano ? null : plano.plano })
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
                  const atual = ajustes.adesoes[plano.plano] ?? null;
                  if (atual === centavos) return;
                  const adesoes = { ...ajustes.adesoes };
                  if (centavos === null) delete adesoes[plano.plano];
                  else adesoes[plano.plano] = centavos;
                  aplicar({ ...ajustes, adesoes });
                }}
              />
            ))}
          </div>
        )}

        {/* No celular, cupom e data vêm antes dos planos (mexem em todos eles) e o
            resumo vem depois. No computador ficam os dois na coluna ao lado. */}
        <div
          className={
            ok ? "contents lg:order-2 lg:block lg:h-fit lg:space-y-4 lg:sticky lg:top-6" : "h-fit"
          }
        >
          <section className="cartao order-1 space-y-5 p-5">
            {ok && (
              <fieldset>
                <legend className="rotulo">Cupom de desconto</legend>
                <div className="grid grid-cols-4 gap-1.5">
                  {CUPONS.map((c) => (
                    <button
                      key={String(c)}
                      type="button"
                      aria-pressed={ajustes.cupom_pct === c}
                      disabled={gerando}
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
            )}

            {campoDeData}
          </section>

          {resultado.status === "ok" && (
            <section className={`cartao order-3 p-5 ${simulando ? "opacity-70" : ""}`}>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-suave">Adesão (uma vez)</dt>
                  <dd className="num text-right font-semibold">
                    {adesaoPorPlano ? (
                      <span className="font-normal text-suave">conforme o plano</span>
                    ) : (
                      <>
                        {formatarReais(resultado.adesao_final_centavos)}
                        {resultado.adesao_final_centavos !== resultado.adesao_original_centavos && (
                          <span className="ml-1.5 font-normal text-suave line-through">
                            {formatarReais(resultado.adesao_original_centavos)}
                          </span>
                        )}
                      </>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-suave">Participação em evento</dt>
                  <dd className="num text-right font-semibold">
                    {formatarReais(resultado.participacao.valor_centavos)}
                    {resultado.participacao.tipo === "percentual" && resultado.participacao.bps != null && (
                      <span className="block text-xs font-normal text-suave">
                        {(resultado.participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-suave">Rastreador</dt>
                  <dd className="font-semibold">
                    {resultado.cobra_rastreador ? "Obrigatório" : "Não exige"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-suave">Proposta válida até</dt>
                  <dd className="text-right font-semibold">
                    <span className="num">{formatarData(resultado.valida_ate)}</span>
                    {resultado.valida_ate < hoje && (
                      <span className="block text-xs text-perigo">já vencida: pra enviar, use a data de hoje</span>
                    )}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {/* No celular o botão fica preso embaixo, sempre à mão. */}
          {ok && (
            <div className="nao-imprimir fixed inset-x-0 bottom-0 z-10 border-t border-linha bg-white p-3 shadow-[0_-8px_24px_-12px_rgb(14_42_36/0.25)] lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
              {erro && (
                <p role="alert" className="mb-2 rounded-lg bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo">
                  {erro}
                </p>
              )}
              {aviso && (
                <p role="status" className="mb-2 rounded-lg bg-ambar-claro px-3 py-2 text-sm font-medium text-amber-950">
                  {aviso}
                </p>
              )}
              <button type="button" className="btn-ambar w-full" onClick={gerar} disabled={gerando}>
                {gerando
                  ? "Gerando a cotação…"
                  : escolhido
                    ? `Gerar cotação · ${escolhido.nome} ${formatarReais(escolhido.mensalidade_final_centavos)}/mês`
                    : "Gerar cotação com os planos"}
              </button>
              {/* No celular a legenda sem plano ocupa duas linhas. A altura fica
                  reservada pra barra não encolher enquanto os valores atualizam
                  (o botão sairia de baixo do dedo no meio do toque). */}
              <p
                className={`mt-1.5 text-center text-xs text-suave ${escolhido ? "" : "min-h-8 lg:min-h-0"}`}
              >
                {simulando
                  ? "Atualizando os valores…"
                  : escolhido
                    ? "Depois de gerada, a cotação não muda mais."
                    : "Sem plano escolhido, a proposta mostra as opções pro cliente decidir."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
