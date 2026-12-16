import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BotaoEnviar, Formulario } from "@/components/formulario";
import { Logo } from "@/components/logo";
import { obterSessao } from "@/lib/auth";
import { MARCA } from "@/lib/marca";
import { entrar } from "./acoes";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaDeLogin({ searchParams }: PageProps<"/login">) {
  const { perfil } = await obterSessao();
  if (perfil) redirect("/");
  const { motivo } = await searchParams;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-tinta p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo claro tamanho="lg" />
        <div>
          <p className="max-w-md font-display text-4xl font-semibold leading-tight">
            Do primeiro contato à proposta no WhatsApp do cliente.
          </p>
          <p className="mt-4 max-w-md text-white/70">
            Cadastre o cliente e o veículo, compare os planos com o preço certo da tabela e
            envie uma proposta que dá gosto de abrir.
          </p>
        </div>
        <p className="text-sm text-white/50">{MARCA.assinatura}</p>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -bottom-40 h-[28rem] w-[28rem] rounded-full border-[56px] border-ambar/90"
        />
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo tamanho="lg" />
          </div>
          <h1 className="text-2xl font-bold">Entrar</h1>
          <p className="mt-1 text-sm text-suave">Use o acesso que o administrador criou pra você.</p>
          {motivo === "sessao" && (
            <p role="status" className="mt-4 rounded-lg bg-ambar-claro px-3 py-2 text-sm text-amber-900">
              Sua sessão terminou. Entre de novo pra continuar.
            </p>
          )}

          <Formulario acao={entrar} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="rotulo">
                E-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                className="campo"
              />
            </div>
            <div>
              <label htmlFor="senha" className="rotulo">
                Senha
              </label>
              <input
                id="senha"
                name="senha"
                type="password"
                autoComplete="current-password"
                required
                className="campo"
              />
            </div>
            <BotaoEnviar className="btn-primario w-full" enviando="Entrando…">
              Entrar
            </BotaoEnviar>
          </Formulario>
        </div>
      </section>
    </main>
  );
}
