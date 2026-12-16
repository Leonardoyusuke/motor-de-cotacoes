"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./logo";

interface Item {
  href: string;
  rotulo: string;
  exato?: boolean;
}

interface Grupo {
  titulo?: string;
  itens: Item[];
}

function grupos(admin: boolean): Grupo[] {
  const lista: Grupo[] = [
    { itens: [{ href: "/", rotulo: "Início", exato: true }] },
    {
      titulo: "Negociações",
      itens: [
        { href: "/negociacoes", rotulo: "Funil", exato: true },
        { href: "/negociacoes/nova", rotulo: "Nova negociação" },
      ],
    },
    { titulo: "Cotações", itens: [{ href: "/cotacoes", rotulo: "Histórico e propostas" }] },
  ];
  if (admin) {
    lista.push({
      titulo: "Configuração",
      itens: [
        { href: "/config/regionais", rotulo: "Regionais" },
        { href: "/config/bases", rotulo: "Bases" },
        { href: "/config/servicos", rotulo: "Serviços" },
        { href: "/config/adicionais", rotulo: "Adicionais" },
        { href: "/config/planos", rotulo: "Planos" },
        { href: "/config/tabelas", rotulo: "Tabelas de preços" },
        { href: "/config/veiculos", rotulo: "Lista de veículos" },
        { href: "/config/usuarios", rotulo: "Usuários" },
        { href: "/config/conferencia", rotulo: "Conferência" },
      ],
    });
  }
  return lista;
}

/** Mostra na hora que o toque no link pegou, enquanto a página nova não chega. */
function Carregando() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      aria-hidden="true"
      className="ml-2 inline-block size-3 animate-spin rounded-full border-2 border-white/30 border-t-white align-[-1px]"
    />
  );
}

function Links({ admin, aoNavegar }: { admin: boolean; aoNavegar?: () => void }) {
  const caminho = usePathname();
  return (
    <nav className="space-y-5">
      {grupos(admin).map((grupo, i) => (
        <div key={i}>
          {grupo.titulo && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45">
              {grupo.titulo}
            </p>
          )}
          <ul className="space-y-0.5">
            {grupo.itens.map((item) => {
              const ativo = item.exato
                ? caminho === item.href
                : caminho === item.href || caminho.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    // O menu do celular fecha sozinho quando a página troca; aqui só
                    // fecha se o link é o da página em que a pessoa já está.
                    onClick={() => {
                      if (caminho === item.href) aoNavegar?.();
                    }}
                    aria-current={ativo ? "page" : undefined}
                    className={`block rounded-lg px-3 py-2 text-[15px] font-medium transition-colors ${
                      ativo
                        ? "bg-white/12 text-white"
                        : "text-white/75 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    {item.rotulo}
                    <Carregando />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Navegacao({
  admin,
  nome,
  papel,
  sair,
}: {
  admin: boolean;
  nome: string;
  papel: string;
  sair: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname();

  // Trocar de página fecha o menu do celular.
  const [caminhoVisto, setCaminhoVisto] = useState(caminho);
  if (caminho !== caminhoVisto) {
    setCaminhoVisto(caminho);
    setAberto(false);
  }

  const rodape = (
    <div className="border-t border-white/10 pt-4">
      <p className="truncate px-3 text-sm font-semibold text-white">{nome}</p>
      <p className="px-3 text-xs text-white/55">{papel}</p>
      <form action={sair} className="mt-2">
        <button
          type="submit"
          className="w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium text-white/75 hover:bg-white/8 hover:text-white"
        >
          Sair
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Celular: barra no topo com o menu */}
      <header className="nao-imprimir sticky top-0 z-30 flex items-center justify-between bg-tinta px-4 py-3 lg:hidden">
        <Link href="/" aria-label="Início">
          <Logo claro />
        </Link>
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-controls="menu-celular"
          className="cursor-pointer rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white"
        >
          {aberto ? "Fechar" : "Menu"}
        </button>
      </header>
      {aberto && (
        <div
          id="menu-celular"
          className="nao-imprimir fixed inset-x-0 top-[60px] bottom-0 z-20 flex flex-col justify-between gap-6 overflow-y-auto bg-tinta p-4 lg:hidden"
        >
          <Links admin={admin} aoNavegar={() => setAberto(false)} />
          {rodape}
        </div>
      )}

      {/* Computador: menu lateral fixo */}
      <aside className="nao-imprimir fixed inset-y-0 left-0 z-20 hidden w-64 flex-col justify-between gap-6 overflow-y-auto bg-tinta p-4 lg:flex">
        <div>
          <Link href="/" className="mb-7 block px-2 pt-2" aria-label="Início">
            <Logo claro />
          </Link>
          <Links admin={admin} />
        </div>
        {rodape}
      </aside>
    </>
  );
}
