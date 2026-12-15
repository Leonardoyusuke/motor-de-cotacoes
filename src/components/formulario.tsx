"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoDaAcao } from "@/lib/auth";

type Acao = (estado: EstadoDaAcao, dados: FormData) => Promise<EstadoDaAcao>;

/**
 * Formulário ligado a uma ação do servidor: mostra o erro ou o "salvo" que a
 * ação devolve, sem recarregar a página.
 */
export function Formulario({
  acao,
  children,
  className,
  limparAoSalvar = false,
}: {
  acao: Acao;
  children: React.ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
}) {
  const [estado, enviar] = useActionState(acao, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && limparAoSalvar) ref.current?.reset();
  }, [estado, limparAoSalvar]);

  return (
    <form ref={ref} action={enviar} className={className}>
      {children}
      <Mensagem estado={estado} />
    </form>
  );
}

export function Mensagem({ estado }: { estado: EstadoDaAcao }) {
  if (estado.erro) {
    return (
      <p role="alert" className="mt-3 rounded-lg bg-perigo-claro px-3 py-2 text-sm font-medium text-perigo">
        {estado.erro}
      </p>
    );
  }
  if (estado.ok) {
    return (
      <p role="status" className="mt-3 rounded-lg bg-verde-claro px-3 py-2 text-sm font-medium text-verde-forte">
        {estado.ok}
      </p>
    );
  }
  return null;
}

/** Botão de enviar que mostra que está trabalhando. */
export function BotaoEnviar({
  children,
  className = "btn-primario",
  enviando = "Salvando…",
  ...resto
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { enviando?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || resto.disabled} {...resto}>
      {pending ? enviando : children}
    </button>
  );
}

/** Botão que pede confirmação antes de enviar (apagar, por exemplo). */
export function BotaoConfirmar({
  children,
  pergunta,
  className = "btn-perigo btn-pequeno",
  ...resto
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pergunta: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(pergunta)) e.preventDefault();
      }}
      {...resto}
    >
      {children}
    </button>
  );
}
