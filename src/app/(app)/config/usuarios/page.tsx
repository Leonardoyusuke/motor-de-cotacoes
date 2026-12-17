import type { Metadata } from "next";
import { BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { formatarCelular } from "@/lib/formato";
import { salvarUsuario } from "../acoes";

export const metadata: Metadata = { title: "Usuários" };

interface Usuario {
  id: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  perfil: string;
  base_id: string | null;
  ativo: boolean;
}

function Campos({ u, bases, eu }: { u?: Usuario; bases: { id: string; nome: string }[]; eu?: boolean }) {
  const sufixo = u?.id ?? "novo";
  return (
    <>
      {u && <input type="hidden" name="id" value={u.id} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor={`nome-${sufixo}`} className="rotulo">
            Nome
          </label>
          <input id={`nome-${sufixo}`} name="nome" defaultValue={u?.nome} required autoComplete="off" className="campo" />
        </div>
        {!u && (
          <div>
            <label htmlFor="email-novo" className="rotulo">
              E-mail (é o login)
            </label>
            <input id="email-novo" name="email" type="email" required autoComplete="off" className="campo" />
          </div>
        )}
        <div>
          <label htmlFor={`whatsapp-${sufixo}`} className="rotulo">
            WhatsApp <span className="font-normal text-suave">(vai na proposta)</span>
          </label>
          <input
            id={`whatsapp-${sufixo}`}
            name="whatsapp"
            inputMode="tel"
            autoComplete="off"
            required={!u}
            defaultValue={formatarCelular(u?.whatsapp)}
            className="campo num"
            placeholder="(11) 98888-7777"
          />
        </div>
        <div>
          <label htmlFor={`perfil-${sufixo}`} className="rotulo">
            Perfil
          </label>
          <select id={`perfil-${sufixo}`} name="perfil" defaultValue={u?.perfil ?? "vendedor"} className="campo">
            <option value="vendedor">Vendedor</option>
            <option value="admin">Administrador</option>
          </select>
          <p className="mt-1 text-xs text-suave">
            Vendedor cota e acompanha as próprias negociações. Administrador vê tudo e mexe na Configuração.
          </p>
        </div>
        <div>
          <label htmlFor={`base-${sufixo}`} className="rotulo">
            Base
          </label>
          <select id={`base-${sufixo}`} name="base_id" defaultValue={u?.base_id ?? ""} required className="campo">
            <option value="" disabled>
              Escolha a base
            </option>
            {bases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`senha-${sufixo}`} className="rotulo">
            {u ? "Nova senha" : "Senha inicial"}{" "}
            {u && <span className="font-normal text-suave">(vazio = não muda)</span>}
          </label>
          <input
            id={`senha-${sufixo}`}
            name="senha"
            type="password"
            minLength={8}
            required={!u}
            autoComplete="new-password"
            className="campo"
            placeholder="Pelo menos 8 caracteres"
          />
        </div>
      </div>
      {u && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" name="ativo" defaultChecked={u.ativo} className="h-4 w-4 accent-verde" />
          Acesso ativo {eu && <span className="text-suave">(é você)</span>}
        </label>
      )}
    </>
  );
}

export default async function PaginaDeUsuarios() {
  const { supabase, perfil: eu } = await exigirAdmin();
  const [{ data: usuarios }, { data: bases }] = await Promise.all([
    supabase
      .from("perfis")
      .select("id, nome, email, whatsapp, perfil, base_id, ativo")
      .order("nome")
      .returns<Usuario[]>(),
    supabase.from("bases").select("id, nome").order("nome"),
  ]);

  return (
    <>
      <Cabecalho
        titulo="Usuários"
        descricao="Quem entra no sistema. Não existe cadastro aberto: só entra quem você criar aqui."
      />

      <section className="cartao mb-5 border-dashed p-5">
        <h2 className="mb-3 text-lg font-bold">Novo usuário</h2>
        <Formulario acao={salvarUsuario} limparAoSalvar>
          <Campos bases={bases ?? []} />
          <div className="mt-4">
            <BotaoEnviar enviando="Criando…">Criar usuário</BotaoEnviar>
          </div>
        </Formulario>
      </section>

      <ul className="cartao divide-y divide-linha">
        {(usuarios ?? []).map((u) => (
          <li key={u.id}>
            <details className="group">
              <summary className="flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-papel">
                <span>
                  <span className="block font-semibold">{u.nome || "(sem nome)"}</span>
                  <span className="block text-sm text-suave">{u.email}</span>
                </span>
                <span className="flex items-center gap-2 text-xs">
                  <span className={`etiqueta ${u.perfil === "admin" ? "bg-tinta text-white" : "bg-verde-claro text-verde-forte"}`}>
                    {u.perfil === "admin" ? "Administrador" : "Vendedor"}
                  </span>
                  {!u.ativo && <span className="etiqueta bg-perigo-claro text-perigo">Desativado</span>}
                  <span className="font-semibold text-verde group-open:hidden">Editar</span>
                </span>
              </summary>
              <div className="border-t border-linha bg-papel/60 p-5">
                <Formulario acao={salvarUsuario}>
                  <Campos u={u} bases={bases ?? []} eu={u.id === eu.id} />
                  <div className="mt-4">
                    <BotaoEnviar>Salvar usuário</BotaoEnviar>
                  </div>
                </Formulario>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
