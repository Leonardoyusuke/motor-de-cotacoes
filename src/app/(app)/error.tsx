"use client";

import Link from "next/link";

/** Falha inesperada numa tela da área logada: em português e com saída. */
export default function Erro({
  retry,
  reset,
}: {
  error: unknown;
  /** Busca os dados de novo e redesenha a tela. */
  retry?: () => void;
  reset?: () => void;
}) {
  return (
    <div role="alert" className="cartao mx-auto max-w-xl p-8 text-center">
      <p className="sobrelinha text-perigo">Algo deu errado</p>
      <h1 className="mt-1 text-xl font-bold">Não deu pra carregar esta tela.</h1>
      <p className="mt-2 text-sm text-suave">
        Pode ter sido a conexão. Nada do que já estava gravado foi perdido.
      </p>
      <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
        <button type="button" className="btn-primario" onClick={() => (retry ?? reset)?.()}>
          Tentar de novo
        </button>
        <Link href="/" className="btn-secundario">
          Ir pro início
        </Link>
      </div>
    </div>
  );
}
