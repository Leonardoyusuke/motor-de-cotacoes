"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { EstadoDaAcao } from "@/lib/auth";
import { chamarAcao } from "@/lib/chamar-acao";

type Acao = (estado: EstadoDaAcao, dados: FormData) => Promise<EstadoDaAcao>;

/** Diz aos botões do formulário que o envio está em andamento. */
const Enviando = createContext(false);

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
  // Antes de o JavaScript carregar (ou sem ele), o envio passa por aqui.
  const [estadoSemJs, enviarSemJs, enviandoSemJs] = useActionState(acao, {});
  // Com a página pronta, a ação é chamada direto (veja o onSubmit).
  const [estadoComJs, setEstadoComJs] = useState<EstadoDaAcao | null>(null);
  const [enviandoComJs, iniciar] = useTransition();
  const estado = estadoComJs ?? estadoSemJs;
  const enviando = enviandoComJs || enviandoSemJs;
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && limparAoSalvar) ref.current?.reset();
  }, [estado, limparAoSalvar]);

  return (
    <form
      ref={ref}
      // O "action" só vale antes de o JavaScript carregar (ou sem ele): o form
      // sai do servidor como POST, e a senha nunca vai parar na URL.
      action={enviarSemJs}
      className={className}
      // Com a página pronta, quem envia é o onSubmit: pelo "action" o React
      // limparia os campos quando a ação volta, mesmo com erro, e o vendedor
      // perderia o que digitou por causa de um celular incompleto. Se a conexão
      // cair no envio, o aviso aparece aqui e os campos continuam preenchidos.
      // Se o navegador barra um campo, o aviso do envio anterior não vale mais.
      onInvalid={() => setEstadoComJs({})}
      onSubmit={(evento) => {
        evento.preventDefault();
        const botao = (evento.nativeEvent as SubmitEvent).submitter;
        const dados = new FormData(evento.currentTarget, botao);
        iniciar(async () => {
          setEstadoComJs(await chamarAcao(() => acao(estado, dados)));
        });
      }}
    >
      <Enviando.Provider value={enviando}>
        {children}
        <Mensagem estado={estado} />
      </Enviando.Provider>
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
  const pending = useContext(Enviando);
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
  const pending = useContext(Enviando);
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
