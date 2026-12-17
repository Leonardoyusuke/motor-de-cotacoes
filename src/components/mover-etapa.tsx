"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { moverEtapa } from "@/app/(app)/negociacoes/acoes";
import { chamarAcao } from "@/lib/chamar-acao";
import { MOTIVOS_DE_PERDA } from "@/lib/negociacoes";
import { ETAPAS } from "./ui";

/**
 * Hook com a lógica de mover de etapa. "Perdida" abre a janela que pede o
 * motivo; as outras movem direto.
 */
export function useMoverEtapa() {
  const [pendente, iniciar] = useTransition();
  const [mensagem, setMensagem] = useState<{ erro?: string; ok?: string }>({});
  const [perdendo, setPerdendo] = useState<string | null>(null);

  function mover(negociacaoId: string, etapa: string, motivo?: string) {
    if (etapa === "perdida" && !motivo) {
      setPerdendo(negociacaoId);
      return;
    }
    setMensagem({});
    iniciar(async () => {
      setMensagem(await chamarAcao(() => moverEtapa(negociacaoId, etapa, motivo)));
    });
  }

  const dialogo = perdendo ? (
    <DialogoDePerda
      aoCancelar={() => setPerdendo(null)}
      aoConfirmar={(motivo) => {
        const id = perdendo;
        setPerdendo(null);
        mover(id, "perdida", motivo);
      }}
    />
  ) : null;

  return { mover, pendente, mensagem, dialogo, fecharMensagem: () => setMensagem({}) };
}

function DialogoDePerda({
  aoCancelar,
  aoConfirmar,
}: {
  aoCancelar: () => void;
  aoConfirmar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState<string>(MOTIVOS_DE_PERDA[0]);
  const [detalhe, setDetalhe] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  // Ao abrir, o foco entra na janela; ao fechar, volta pra onde estava.
  useEffect(() => {
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.querySelector<HTMLElement>("input:checked")?.focus();
    return () => anterior?.focus();
  }, []);

  function aoTeclar(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      aoCancelar();
      return;
    }
    // O Tab dá a volta dentro da janela, sem escapar pra página de trás.
    if (e.key !== "Tab" || !ref.current) return;
    const focaveis = [...ref.current.querySelectorAll<HTMLElement>("input, button")].filter(
      (el) => !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked),
    );
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo?.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro?.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-tinta/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoCancelar();
      }}
      onKeyDown={aoTeclar}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-perda"
        className="max-h-dvh w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl"
      >
        <h2 id="titulo-perda" className="text-lg font-bold">
          Por que a negociação foi perdida?
        </h2>
        <p className="mt-1 text-sm text-suave">
          O motivo fica no histórico e ajuda a entender onde as vendas escapam.
        </p>
        <fieldset className="mt-4 space-y-1">
          <legend className="sr-only">Motivo</legend>
          {MOTIVOS_DE_PERDA.map((m) => (
            <label
              key={m}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[15px] hover:bg-papel"
            >
              <input
                type="radio"
                name="motivo"
                className="h-5 w-5 accent-verde"
                checked={motivo === m}
                onChange={() => setMotivo(m)}
              />
              {m}
            </label>
          ))}
        </fieldset>
        <label htmlFor="detalhe-perda" className="rotulo mt-3">
          Observação <span className="font-normal text-suave">(opcional)</span>
        </label>
        <input
          id="detalhe-perda"
          className="campo"
          value={detalhe}
          onChange={(e) => setDetalhe(e.target.value)}
          maxLength={200}
        />
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secundario" onClick={aoCancelar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-perigo"
            onClick={() => aoConfirmar(detalhe.trim() ? `${motivo} — ${detalhe.trim()}` : motivo)}
          >
            Marcar como perdida
          </button>
        </div>
      </div>
    </div>
  );
}

/** Botões de etapa na página da negociação. */
export function MoverEtapa({ negociacaoId, etapa }: { negociacaoId: string; etapa: string }) {
  const { mover, pendente, mensagem, dialogo } = useMoverEtapa();

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {ETAPAS.map((e) => {
          const atual = e.id === etapa;
          return (
            <button
              key={e.id}
              type="button"
              disabled={pendente || atual}
              aria-current={atual ? "step" : undefined}
              onClick={() => mover(negociacaoId, e.id)}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors disabled:cursor-default ${
                atual
                  ? "border-tinta bg-tinta text-white"
                  : "border-linha bg-white text-tinta hover:bg-papel disabled:opacity-60"
              }`}
            >
              {e.nome}
            </button>
          );
        })}
      </div>
      {mensagem.erro && (
        <p role="alert" className="mt-3 rounded-lg bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo">
          {mensagem.erro}
        </p>
      )}
      {dialogo}
    </div>
  );
}
