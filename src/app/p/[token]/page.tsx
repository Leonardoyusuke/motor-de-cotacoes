import type { Metadata } from "next";
import { headers } from "next/headers";
import { Proposta } from "@/components/proposta";
import { Simbolo } from "@/components/logo";
import { hojeEmBrasilia } from "@/lib/formato";
import { MARCA } from "@/lib/marca";
import type { Retrato } from "@/lib/negociacoes";
import { criarClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { absolute: `Sua proposta · ${MARCA.nomeCompleto}` },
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
 * Aplicativos de conversa buscam o link sozinhos pra montar a prévia da
 * mensagem. Lista fechada de propósito: um padrão genérico como "bot" pegaria
 * navegador de gente de verdade.
 */
const ROBO_DE_PREVIA =
  /^WhatsApp\/|facebookexternalhit|Facebot|TelegramBot|Slackbot|Twitterbot|LinkedInBot|Discordbot|SkypeUriPreview/i;

/**
 * A proposta que o cliente abre pelo link, sem login.
 * O banco só devolve o retrato da cotação daquele token (função proposta_publica).
 */
export default async function PaginaDaProposta({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;

  // A prévia da mensagem não conta como "o cliente abriu a proposta": o robô
  // recebe só o título (que vem do metadata) e o banco nem é consultado.
  const agente = (await headers()).get("user-agent") ?? "";
  if (ROBO_DE_PREVIA.test(agente)) {
    return <main className="p-6">{metadata.description}</main>;
  }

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
