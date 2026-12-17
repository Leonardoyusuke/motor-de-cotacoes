"use client";

import { useState, useTransition } from "react";
import {
  salvarTabela,
  type FaixaParaSalvar,
  type TabelaParaSalvar,
} from "@/app/(app)/config/acoes";
import type { EstadoDaAcao } from "@/lib/auth";
import { chamarAcao } from "@/lib/chamar-acao";
import { centavosParaCampo, formatarReais, reaisParaCentavos } from "@/lib/formato";
import { Mensagem } from "./formulario";

interface Opcao {
  id: string;
  nome: string;
}

/** Campo de dinheiro: guarda centavos, mostra reais. Vazio vira null. */
function Dinheiro({
  valor,
  aoMudar,
  rotulo,
  placeholder = "0,00",
}: {
  valor: number | null;
  aoMudar: (centavos: number | null) => void;
  rotulo: string;
  placeholder?: string;
}) {
  const [texto, setTexto] = useState(centavosParaCampo(valor));
  const [visto, setVisto] = useState(valor);
  if (valor !== visto) {
    setVisto(valor);
    setTexto(centavosParaCampo(valor));
  }
  return (
    <input
      aria-label={rotulo}
      inputMode="decimal"
      className="campo num px-2 py-2 text-sm"
      placeholder={placeholder}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => {
        const centavos = texto.trim() === "" ? null : reaisParaCentavos(texto);
        if (centavos !== null && centavos < 0) {
          setTexto(centavosParaCampo(valor));
          return;
        }
        setTexto(centavosParaCampo(centavos));
        if (centavos !== valor) aoMudar(centavos);
      }}
    />
  );
}

/** Percentual em pontos-base: 700 = 7%. */
function Percentual({
  bps,
  aoMudar,
  rotulo,
}: {
  bps: number | null;
  aoMudar: (bps: number | null) => void;
  rotulo: string;
}) {
  const formatar = (v: number | null) => (v == null ? "" : (v / 100).toLocaleString("pt-BR"));
  const [texto, setTexto] = useState(formatar(bps));
  const [visto, setVisto] = useState(bps);
  if (bps !== visto) {
    setVisto(bps);
    setTexto(formatar(bps));
  }
  return (
    <div className="relative">
      <input
        aria-label={rotulo}
        inputMode="decimal"
        className="campo num px-2 py-2 pr-7 text-sm"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          // "7,5" e "7.5" são 7,5%. Só existe ponto de milhar quando há vírgula.
          const limpo = texto.replace(/[\s%]/g, "");
          const numero = Number(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
          const novo =
            limpo === "" || !Number.isFinite(numero) || numero < 0 || numero > 100 ? null : Math.round(numero * 100);
          setTexto(formatar(novo));
          if (novo !== bps) aoMudar(novo);
        }}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-sm text-suave">%</span>
    </div>
  );
}

type FaixaComChave = FaixaParaSalvar & { chave: number };

export function EditorDeTabela({
  tabela,
  categorias,
  planos,
  listas,
  hoje,
}: {
  tabela: TabelaParaSalvar;
  categorias: Opcao[];
  planos: Opcao[];
  listas: string[];
  hoje: string;
}) {
  const [t, setT] = useState(tabela);
  const [faixas, setFaixas] = useState<FaixaComChave[]>(() =>
    tabela.faixas.map((f, i) => ({ ...f, chave: i })),
  );
  const [proxima, setProxima] = useState(tabela.faixas.length);
  const comFaixa = categorias.filter((c) => faixas.some((f) => f.categoria === c.id));
  const [aba, setAba] = useState((comFaixa[0] ?? categorias[0])?.id ?? "");
  const [estado, setEstado] = useState<EstadoDaAcao>({});
  const [salvando, iniciar] = useTransition();

  const daAba = faixas
    .filter((f) => f.categoria === aba)
    .sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos || a.chave - b.chave);
  const teto = daAba.length ? Math.max(...daAba.map((f) => f.fipe_ate_centavos)) : null;

  function mudar(chave: number, parte: Partial<FaixaParaSalvar>) {
    setEstado({});
    setFaixas((lista) => lista.map((f) => (f.chave === chave ? { ...f, ...parte } : f)));
  }

  function novaFaixa() {
    setEstado({});
    // Faixa anterior ainda em branco (0,00 até 0,00) não serve de base: a nova nasce em branco também.
    const anterior = daAba[daAba.length - 1];
    const ultima = anterior && anterior.fipe_ate_centavos > 0 ? anterior : undefined;
    setFaixas((lista) => [
      ...lista,
      {
        chave: proxima,
        categoria: aba,
        fipe_de_centavos: ultima ? ultima.fipe_ate_centavos + 1 : 0,
        // Repete a largura da faixa anterior (a primeira começa em 0,00 e as
        // seguintes em ,01); sem faixa anterior, o administrador digita.
        fipe_ate_centavos: ultima
          ? 2 * ultima.fipe_ate_centavos - Math.max(ultima.fipe_de_centavos - 1, 0)
          : 0,
        adesao_centavos: null,
        participacao_tipo: ultima?.participacao_tipo ?? "fixa",
        participacao_centavos: ultima?.participacao_centavos ?? 0,
        participacao_bps: ultima?.participacao_bps ?? null,
        cobra_rastreador: ultima?.cobra_rastreador ?? false,
        mensalidades: {},
      },
    ]);
    setProxima((n) => n + 1);
  }

  function salvar() {
    setEstado({});
    iniciar(async () => {
      setEstado(
        await chamarAcao(() =>
          salvarTabela({
            ...t,
            faixas: faixas.map((f) => ({ ...f, chave: undefined })),
          }),
        ),
      );
    });
  }

  const situacao =
    t.vigente_de > hoje
      ? "Começa a valer em breve"
      : t.vigente_ate && t.vigente_ate < hoje
        ? "Encerrada"
        : "Vigente hoje";

  return (
    <div className="space-y-5">
      <section className="cartao p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="sobrelinha">Vigência e adesão</p>
          <span className="etiqueta bg-verde-claro text-verde-forte">{situacao}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="tabela-nome" className="rotulo">
              Nome da tabela
            </label>
            <input id="tabela-nome" className="campo" value={t.nome} onChange={(e) => setT({ ...t, nome: e.target.value })} />
          </div>
          <div>
            <label htmlFor="tabela-de" className="rotulo">
              Vale a partir de
            </label>
            <input
              id="tabela-de"
              type="date"
              className="campo num"
              value={t.vigente_de}
              onChange={(e) => setT({ ...t, vigente_de: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="tabela-ate" className="rotulo">
              Vale até <span className="font-normal text-suave">(vazio = sem fim)</span>
            </label>
            <input
              id="tabela-ate"
              type="date"
              className="campo num"
              value={t.vigente_ate ?? ""}
              onChange={(e) => setT({ ...t, vigente_ate: e.target.value || null })}
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="tabela-adesao">
              Adesão padrão (R$)
            </label>
            <div id="tabela-adesao">
              <Dinheiro
                rotulo="Adesão padrão"
                valor={t.adesao_padrao_centavos}
                aoMudar={(c) => setT({ ...t, adesao_padrao_centavos: c ?? 0 })}
              />
            </div>
          </div>
          <div>
            <label htmlFor="tabela-lista" className="rotulo">
              Lista de veículos
            </label>
            <select
              id="tabela-lista"
              className="campo"
              value={t.lista_de_veiculos}
              onChange={(e) => setT({ ...t, lista_de_veiculos: e.target.value })}
            >
              {listas.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-3 text-xs text-suave">
          Na data da cotação vale a tabela da regional cujo período inclui o dia (as duas pontas contam). Se duas
          servirem, vale a de início mais recente.
        </p>
      </section>

      <section className="cartao p-5">
        <p className="sobrelinha mb-3">Faixas de preço por categoria</p>
        <div role="tablist" className="flex flex-wrap gap-1.5">
          {categorias.map((c) => {
            const n = faixas.filter((f) => f.categoria === c.id).length;
            return (
              <button
                key={c.id}
                role="tab"
                type="button"
                aria-selected={aba === c.id}
                onClick={() => setAba(c.id)}
                className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold ${
                  aba === c.id ? "border-tinta bg-tinta text-white" : "border-linha bg-white hover:bg-papel"
                }`}
              >
                {c.nome} <span className="num font-normal opacity-70">{n}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-sm text-suave">
          {teto != null ? (
            <>
              Teto da categoria: <strong className="num text-tinta">{formatarReais(teto)}</strong> (o maior “até”). Acima
              dele o veículo não cota.
            </>
          ) : (
            "Categoria sem faixa: veículo dessa categoria sai como fora da tabela."
          )}{" "}
          Mensalidade vazia = o plano não aparece nessa faixa.
        </p>

        <ol className="mt-4 space-y-3">
          {daAba.map((f, i) => (
            <li key={f.chave} className="rounded-xl border border-linha p-3">
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 md:grid-cols-4 xl:grid-cols-[1fr_1fr_1.6fr_1fr_auto]">
                <label className="block text-xs font-semibold text-suave">
                  FIPE de (R$)
                  <Dinheiro rotulo={`Faixa ${i + 1}: FIPE de`} valor={f.fipe_de_centavos} aoMudar={(c) => mudar(f.chave, { fipe_de_centavos: c ?? 0 })} />
                </label>
                <label className="block text-xs font-semibold text-suave">
                  FIPE até (R$)
                  <Dinheiro rotulo={`Faixa ${i + 1}: FIPE até`} valor={f.fipe_ate_centavos} aoMudar={(c) => mudar(f.chave, { fipe_ate_centavos: c ?? 0 })} />
                </label>
                <div className="col-span-2 text-xs font-semibold text-suave xl:col-span-1">
                  <label htmlFor={`tipo-${f.chave}`}>Participação</label>
                  <div className="grid grid-cols-[7rem_minmax(5rem,1fr)] gap-1">
                    <select
                      id={`tipo-${f.chave}`}
                      className="campo px-2 py-2 text-sm"
                      value={f.participacao_tipo}
                      onChange={(e) =>
                        mudar(f.chave, {
                          participacao_tipo: e.target.value as "fixa" | "percentual",
                          participacao_centavos: f.participacao_centavos ?? 0,
                          participacao_bps: f.participacao_bps ?? null,
                        })
                      }
                    >
                      <option value="fixa">Fixa R$</option>
                      <option value="percentual">% da FIPE</option>
                    </select>
                    {f.participacao_tipo === "fixa" ? (
                      <Dinheiro
                        rotulo={`Faixa ${i + 1}: participação fixa`}
                        valor={f.participacao_centavos}
                        aoMudar={(c) => mudar(f.chave, { participacao_centavos: c })}
                      />
                    ) : (
                      <Percentual
                        rotulo={`Faixa ${i + 1}: participação em %`}
                        bps={f.participacao_bps}
                        aoMudar={(b) => mudar(f.chave, { participacao_bps: b })}
                      />
                    )}
                  </div>
                </div>
                <label className="block text-xs font-semibold text-suave">
                  Adesão (R$)
                  <Dinheiro
                    rotulo={`Faixa ${i + 1}: adesão`}
                    valor={f.adesao_centavos}
                    placeholder="padrão"
                    aoMudar={(c) => mudar(f.chave, { adesao_centavos: c })}
                  />
                </label>
                <div className="col-span-2 flex items-end justify-between gap-3 md:col-span-4 xl:col-span-1 xl:flex-col xl:items-end xl:justify-end">
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-verde"
                      checked={f.cobra_rastreador}
                      onChange={(e) => mudar(f.chave, { cobra_rastreador: e.target.checked })}
                    />
                    Exige rastreador
                  </label>
                  <button
                    type="button"
                    className="btn-perigo btn-pequeno"
                    onClick={() => {
                      setEstado({});
                      setFaixas((lista) => lista.filter((x) => x.chave !== f.chave));
                    }}
                  >
                    Apagar faixa
                  </button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-linha pt-2 md:grid-cols-4">
                {planos.map((p) => (
                  <label key={p.id} className="block text-xs font-semibold text-suave">
                    Mensalidade {p.nome} (R$)
                    <Dinheiro
                      rotulo={`Faixa ${i + 1}: mensalidade ${p.nome}`}
                      valor={f.mensalidades[p.id] ?? null}
                      placeholder="não oferece"
                      aoMudar={(c) => {
                        const mensalidades = { ...f.mensalidades };
                        if (c === null) delete mensalidades[p.id];
                        else mensalidades[p.id] = c;
                        mudar(f.chave, { mensalidades });
                      }}
                    />
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-secundario mt-3" onClick={novaFaixa}>
          + Nova faixa em {categorias.find((c) => c.id === aba)?.nome}
        </button>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-linha bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primario" onClick={salvar} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar tabela"}
          </button>
          <span className="text-sm text-suave">Salva a vigência e as faixas de todas as categorias de uma vez.</span>
        </div>
        <Mensagem estado={estado} />
      </div>
    </div>
  );
}
