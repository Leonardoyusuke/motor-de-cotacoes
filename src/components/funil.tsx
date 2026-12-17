"use client";

import Link from "next/link";
import { useState } from "react";
import { formatarReais } from "@/lib/formato";
import { useMoverEtapa } from "./mover-etapa";
import { ETAPAS } from "./ui";

export interface CartaoDoFunil {
  id: string;
  numero: number;
  etapa: string;
  cliente: string;
  veiculo: string;
  valorFipe: number;
  vendedor: string | null;
  /** Resumo da última cotação: "Principal · R$ 329,05/mês", "Fora da tabela"… */
  cotacao: string | null;
  atualizado: string;
}

export function Funil({ cartoes, mostrarVendedor }: { cartoes: CartaoDoFunil[]; mostrarVendedor: boolean }) {
  const { mover, pendente, mensagem, dialogo, fecharMensagem } = useMoverEtapa();
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  // No celular, uma etapa por vez.
  // No celular aparece uma etapa por vez: abre na primeira que tem negociação.
  const [aba, setAba] = useState<string>(
    () => ETAPAS.find((e) => cartoes.some((c) => c.etapa === e.id))?.id ?? ETAPAS[0].id,
  );

  const porEtapa = (etapa: string) => cartoes.filter((c) => c.etapa === etapa);

  return (
    <div className={pendente ? "opacity-80" : ""}>
      {/* Gruda no alto da tela: quem moveu um cartão lá embaixo precisa ver a recusa. */}
      {mensagem.erro && (
        <div
          role="alert"
          className="sticky top-[68px] z-10 mb-3 flex items-start justify-between gap-3 rounded-lg border border-perigo/30 bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo shadow-sm lg:top-3"
        >
          <span>{mensagem.erro}</span>
          <button type="button" onClick={fecharMensagem} className="-my-3 shrink-0 py-3 font-semibold underline underline-offset-2">
            Fechar
          </button>
        </div>
      )}

      <div role="tablist" aria-label="Etapas" className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            role="tab"
            type="button"
            aria-selected={aba === e.id}
            onClick={() => setAba(e.id)}
            className={`min-h-11 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-semibold ${
              aba === e.id ? "border-tinta bg-tinta text-white" : "border-linha bg-white"
            }`}
          >
            {e.nome} <span className="num opacity-70">{porEtapa(e.id).length}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        {ETAPAS.map((e) => {
          const lista = porEtapa(e.id);
          return (
            <section
              key={e.id}
              aria-label={e.nome}
              onDragOver={(ev) => {
                if (!arrastando) return;
                ev.preventDefault();
                setSobre(e.id);
              }}
              onDragLeave={() => setSobre((s) => (s === e.id ? null : s))}
              onDrop={(ev) => {
                ev.preventDefault();
                const id = arrastando;
                setArrastando(null);
                setSobre(null);
                const cartao = cartoes.find((c) => c.id === id);
                if (id && cartao && cartao.etapa !== e.id) mover(id, e.id);
              }}
              className={`rounded-2xl border p-2 transition-colors ${
                aba === e.id ? "block" : "hidden"
              } lg:block ${sobre === e.id ? "border-verde bg-verde-claro" : "border-linha bg-white/60"}`}
            >
              <h2 className="flex items-center justify-between px-2 py-1.5 text-sm font-bold">
                <span className={`etiqueta ${e.cor}`}>{e.nome}</span>
                <span className="num text-suave">{lista.length}</span>
              </h2>
              <ul className="mt-1 space-y-2">
                {lista.length === 0 && (
                  <li className="rounded-xl border border-dashed border-linha px-3 py-6 text-center text-xs text-suave">
                    Nada por aqui.
                  </li>
                )}
                {lista.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.effectAllowed = "move";
                      ev.dataTransfer.setData("text/plain", c.id);
                      setArrastando(c.id);
                    }}
                    onDragEnd={() => {
                      setArrastando(null);
                      setSobre(null);
                    }}
                    className={`rounded-xl border border-linha bg-white p-3 shadow-xs ${
                      arrastando === c.id ? "opacity-50" : ""
                    }`}
                  >
                    <Link href={`/negociacoes/${c.id}`} className="block hover:underline">
                      <p className="font-semibold leading-snug">{c.cliente}</p>
                    </Link>
                    <p className="mt-0.5 text-xs leading-snug text-suave">{c.veiculo}</p>
                    <p className="num mt-1 text-xs text-suave">FIPE {formatarReais(c.valorFipe)}</p>
                    {c.cotacao && <p className="num mt-1.5 text-sm font-semibold">{c.cotacao}</p>}
                    {mostrarVendedor && c.vendedor && (
                      <p className="mt-1 text-xs text-suave">{c.vendedor}</p>
                    )}
                    <label className="mt-2 block">
                      <span className="sr-only">Mover {c.cliente} para</span>
                      <select
                        className="w-full cursor-pointer rounded-lg border border-linha bg-papel px-2 py-2 text-xs font-semibold"
                        value=""
                        disabled={pendente}
                        onChange={(ev) => {
                          if (ev.target.value) mover(c.id, ev.target.value);
                        }}
                      >
                        <option value="">Mover para…</option>
                        {ETAPAS.filter((x) => x.id !== c.etapa).map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {dialogo}
    </div>
  );
}
