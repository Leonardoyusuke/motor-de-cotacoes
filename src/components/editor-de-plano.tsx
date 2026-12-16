"use client";

import { useState, useTransition } from "react";
import { salvarPlano, type PlanoParaSalvar } from "@/app/(app)/config/acoes";
import { chamarAcao } from "@/lib/chamar-acao";
import type { EstadoDaAcao } from "@/lib/auth";
import { centavosParaCampo, reaisParaCentavos } from "@/lib/formato";
import { Mensagem } from "./formulario";

interface Opcao {
  id: string;
  nome: string;
}

type Composicao = PlanoParaSalvar["composicao"][string];

const VAZIA: Composicao = { servicos: [], adicionais: [] };

export function EditorDePlano({
  plano,
  regionais,
  servicos,
  adicionais,
}: {
  plano: PlanoParaSalvar;
  regionais: Opcao[];
  servicos: Opcao[];
  adicionais: (Opcao & { preco_centavos: number })[];
}) {
  const [p, setP] = useState(plano);
  const [aba, setAba] = useState(plano.regionais[0] ?? regionais[0]?.id ?? "");
  const [estado, setEstado] = useState<EstadoDaAcao>({});
  const [salvando, iniciar] = useTransition();
  const [precos, setPrecos] = useState<Record<string, string>>({});

  const comp = p.composicao[aba] ?? VAZIA;
  const atende = p.regionais.includes(aba);
  const nomeDoServico = (id: string) => servicos.find((s) => s.id === id)?.nome ?? id;
  const foraDoPlano = servicos.filter((s) => !comp.servicos.some((x) => x.servico === s.id));

  function mudarComp(nova: Composicao) {
    setEstado({});
    setP({ ...p, composicao: { ...p.composicao, [aba]: nova } });
  }

  function moverServico(i: number, para: number) {
    if (para < 0 || para >= comp.servicos.length) return;
    const lista = [...comp.servicos];
    const [item] = lista.splice(i, 1);
    lista.splice(para, 0, item);
    mudarComp({ ...comp, servicos: lista });
  }

  function alternarRegional(id: string) {
    setEstado({});
    setP({
      ...p,
      regionais: p.regionais.includes(id) ? p.regionais.filter((r) => r !== id) : [...p.regionais, id],
    });
  }

  function salvar() {
    setEstado({});
    iniciar(async () => {
      // Só vai a composição das regionais que o plano atende.
      const composicao = Object.fromEntries(
        Object.entries(p.composicao).filter(([regional]) => p.regionais.includes(regional)),
      );
      setEstado(await chamarAcao(() => salvarPlano({ ...p, composicao })));
    });
  }

  return (
    <div className="space-y-5">
      <section className="cartao p-5">
        <p className="sobrelinha mb-3">Dados do plano</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="plano-nome" className="rotulo">
              Nome
            </label>
            <input id="plano-nome" className="campo" value={p.nome} onChange={(e) => setP({ ...p, nome: e.target.value })} />
          </div>
          <div>
            <label htmlFor="plano-descricao" className="rotulo">
              Frase de apresentação
            </label>
            <input
              id="plano-descricao"
              className="campo"
              value={p.descricao}
              onChange={(e) => setP({ ...p, descricao: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="plano-tipo" className="rotulo">
              Tipo de veículo
            </label>
            <select
              id="plano-tipo"
              className="campo"
              value={p.tipo_veiculo}
              onChange={(e) => setP({ ...p, tipo_veiculo: e.target.value })}
            >
              <option value="carro">Carro</option>
              <option value="moto">Moto</option>
              <option value="caminhao">Caminhão</option>
            </select>
          </div>
          <div>
            <label htmlFor="plano-ordem" className="rotulo">
              Ordem na cotação
            </label>
            <input
              id="plano-ordem"
              type="number"
              className="campo num"
              value={p.ordem}
              onChange={(e) => setP({ ...p, ordem: Number(e.target.value) })}
            />
            <p className="mt-1 text-xs text-suave">O menor número aparece primeiro.</p>
          </div>
        </div>
        <p className="mt-4 rounded-lg bg-papel px-3 py-2 text-sm text-suave">
          O preço do plano não fica aqui: ele vem da faixa de valor FIPE, em Tabelas de preços. O plano
          só aparece na cotação se tiver mensalidade na faixa e atender a regional.
        </p>
      </section>

      <section className="cartao p-5">
        <p className="sobrelinha mb-3">Composição por regional</p>
        <div role="tablist" className="flex flex-wrap gap-1.5">
          {regionais.map((r) => (
            <button
              key={r.id}
              role="tab"
              type="button"
              aria-selected={aba === r.id}
              onClick={() => setAba(r.id)}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold ${
                aba === r.id ? "border-tinta bg-tinta text-white" : "border-linha bg-white hover:bg-papel"
              }`}
            >
              {r.nome}
              {!p.regionais.includes(r.id) && <span className="ml-1.5 font-normal opacity-70">(não atende)</span>}
            </button>
          ))}
        </div>

        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-verde" checked={atende} onChange={() => alternarRegional(aba)} />
          O plano atende a regional {regionais.find((r) => r.id === aba)?.nome}
        </label>

        {atende && (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <label htmlFor="copiar-de" className="text-suave">
                Copiar a composição de
              </label>
              <select
                id="copiar-de"
                className="rounded-lg border border-linha bg-white px-2 py-2 text-sm"
                value=""
                onChange={(e) => {
                  const origem = p.composicao[e.target.value];
                  if (origem) mudarComp(structuredClone(origem));
                }}
              >
                <option value="">escolha a regional…</option>
                {regionais
                  .filter((r) => r.id !== aba && p.composicao[r.id])
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
              </select>
            </div>

            <h3 className="mt-5 font-bold">Serviços incluídos ({comp.servicos.length})</h3>
            <p className="text-sm text-suave">Na ordem em que aparecem na proposta. Os seis primeiros ficam em destaque.</p>
            <ol className="mt-3 space-y-2">
              {comp.servicos.map((s, i) => (
                <li key={s.servico} className="flex flex-wrap items-center gap-2 rounded-xl border border-linha p-2.5">
                  <span className="num w-6 text-center text-sm text-suave">{i + 1}</span>
                  <span className="min-w-40 flex-1 text-sm font-medium">{nomeDoServico(s.servico)}</span>
                  <input
                    aria-label={`Detalhe de ${nomeDoServico(s.servico)}`}
                    className="campo w-full py-2 text-sm sm:w-64"
                    placeholder="Detalhe (ex.: 500km de ida e 500km de volta)"
                    value={s.detalhe}
                    onChange={(e) =>
                      mudarComp({
                        ...comp,
                        servicos: comp.servicos.map((x, j) => (j === i ? { ...x, detalhe: e.target.value } : x)),
                      })
                    }
                  />
                  <span className="flex gap-1">
                    <button
                      type="button"
                      className="btn-secundario btn-pequeno"
                      aria-label={`Subir ${nomeDoServico(s.servico)}`}
                      disabled={i === 0}
                      onClick={() => moverServico(i, i - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn-secundario btn-pequeno"
                      aria-label={`Descer ${nomeDoServico(s.servico)}`}
                      disabled={i === comp.servicos.length - 1}
                      onClick={() => moverServico(i, i + 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn-perigo btn-pequeno"
                      onClick={() => mudarComp({ ...comp, servicos: comp.servicos.filter((_, j) => j !== i) })}
                    >
                      Tirar
                    </button>
                  </span>
                </li>
              ))}
            </ol>
            {foraDoPlano.length > 0 && (
              <div className="mt-3">
                <label htmlFor="incluir-servico" className="sr-only">
                  Incluir serviço
                </label>
                <select
                  id="incluir-servico"
                  className="campo sm:max-w-md"
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    mudarComp({ ...comp, servicos: [...comp.servicos, { servico: e.target.value, detalhe: "" }] });
                  }}
                >
                  <option value="">+ Incluir serviço…</option>
                  {foraDoPlano.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <h3 className="mt-6 font-bold">Adicionais oferecidos</h3>
            <p className="text-sm text-suave">O vendedor só consegue marcar os adicionais ligados aqui, pelo preço daqui.</p>
            <ul className="mt-3 space-y-2">
              {adicionais.map((a) => {
                const item = comp.adicionais.find((x) => x.adicional === a.id);
                const chave = `${aba}/${a.id}`;
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-linha p-2.5">
                    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-verde"
                        checked={Boolean(item)}
                        onChange={(e) =>
                          mudarComp({
                            ...comp,
                            adicionais: e.target.checked
                              ? [...comp.adicionais, { adicional: a.id, preco_centavos: a.preco_centavos }]
                              : comp.adicionais.filter((x) => x.adicional !== a.id),
                          })
                        }
                      />
                      {a.nome}
                    </label>
                    {item && (
                      <div className="relative w-36">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-suave">R$</span>
                        <input
                          aria-label={`Preço de ${a.nome}`}
                          inputMode="decimal"
                          className="campo num py-2 pl-10 text-sm"
                          value={precos[chave] ?? centavosParaCampo(item.preco_centavos)}
                          onChange={(e) => setPrecos({ ...precos, [chave]: e.target.value })}
                          onBlur={() => {
                            const centavos = reaisParaCentavos(precos[chave] ?? "");
                            const resto = { ...precos };
                            delete resto[chave];
                            setPrecos(resto);
                            if (centavos === null || centavos < 0) return;
                            mudarComp({
                              ...comp,
                              adicionais: comp.adicionais.map((x) =>
                                x.adicional === a.id ? { ...x, preco_centavos: centavos } : x,
                              ),
                            });
                          }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-linha bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primario" onClick={salvar} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar plano"}
          </button>
          <span className="text-sm text-suave">Salva os dados e a composição de todas as regionais de uma vez.</span>
        </div>
        <Mensagem estado={estado} />
      </div>
    </div>
  );
}
