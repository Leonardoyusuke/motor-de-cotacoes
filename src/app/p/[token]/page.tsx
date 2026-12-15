import type { Metadata } from "next";
import { Proposta } from "@/components/proposta";
import { Simbolo } from "@/components/logo";
import { hojeEmBrasilia } from "@/lib/formato";
import { MARCA } from "@/lib/marca";
import type { Retrato } from "@/lib/negociacoes";
import { criarClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Sua proposta · ${MARCA.nomeCompleto}`,
  description: `Proposta de proteção veicular da ${MARCA.nome}.`,
  robots: { index: false, follow: false },
};

interface PropostaPublica {
  numero: number;
  data: string;
  valida_ate: string;
  retrato: Retrato;
}

/**
 * A proposta que o cliente abre pelo link, sem login.
 * O banco só devolve o retrato da cotação daquele token (função proposta_publica).
 */
export default async function PaginaDaProposta({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("proposta_publica", { p_token: token });
  const proposta = data as PropostaPublica | null;

  if (!proposta) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <Simbolo className="h-14 w-14" />
        <h1 className="text-2xl font-bold">Proposta não encontrada</h1>
        <p className="max-w-sm text-suave">
          O link pode estar incompleto. Peça ao seu vendedor pra enviar a proposta de novo.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-papel print:bg-white">
      <Proposta
        numero={proposta.numero}
        validaAte={proposta.valida_ate}
        retrato={proposta.retrato}
        hoje={hojeEmBrasilia()}
      />
    </main>
  );
}
