"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface Opcao {
  code: string;
  name: string;
}

function semAcento(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Campo de escolha com busca: digita um pedaço do nome e escolhe na lista.
 * Feito pra listas grandes (um fabricante tem centenas de modelos).
 */
export function Combo({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
  placeholder,
  desabilitado = false,
  carregando = false,
}: {
  rotulo: string;
  opcoes: Opcao[];
  valor: Opcao | null;
  aoEscolher: (opcao: Opcao | null) => void;
  placeholder?: string;
  desabilitado?: boolean;
  carregando?: boolean;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [destaque, setDestaque] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);

  const filtradas = useMemo(() => {
    const termos = semAcento(busca).split(/\s+/).filter(Boolean);
    const lista = termos.length
      ? opcoes.filter((o) => {
          const nome = semAcento(o.name);
          return termos.every((t) => nome.includes(t));
        })
      : opcoes;
    return lista.slice(0, 80);
  }, [busca, opcoes]);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  function escolher(opcao: Opcao) {
    aoEscolher(opcao);
    setBusca("");
    setAberto(false);
  }

  return (
    <div ref={raiz} className="relative">
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={aberto}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        autoComplete="off"
        className="campo"
        disabled={desabilitado}
        placeholder={carregando ? "Carregando…" : (valor?.name ?? placeholder ?? "Digite pra buscar")}
        value={aberto ? busca : (valor?.name ?? "")}
        onFocus={() => {
          setAberto(true);
          setBusca("");
          setDestaque(0);
        }}
        onChange={(e) => {
          setBusca(e.target.value);
          setAberto(true);
          setDestaque(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAberto(true);
            setDestaque((d) => Math.min(d + 1, filtradas.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setDestaque((d) => Math.max(d - 1, 0));
          } else if (e.key === "Enter") {
            if (aberto && filtradas[destaque]) {
              e.preventDefault();
              escolher(filtradas[destaque]);
            }
          } else if (e.key === "Escape") {
            setAberto(false);
          }
        }}
      />
      {aberto && !desabilitado && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-linha bg-white py-1 shadow-lg"
        >
          {filtradas.length === 0 && (
            <li className="px-3 py-2 text-sm text-suave">
              {carregando ? "Carregando…" : "Nada encontrado."}
            </li>
          )}
          {filtradas.map((o, i) => (
            <li
              key={o.code}
              role="option"
              aria-selected={valor?.code === o.code}
              onMouseDown={(e) => {
                e.preventDefault();
                escolher(o);
              }}
              onMouseEnter={() => setDestaque(i)}
              className={`cursor-pointer px-3 py-2 text-[15px] ${
                i === destaque ? "bg-verde-claro" : ""
              } ${valor?.code === o.code ? "font-semibold" : ""}`}
            >
              {o.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
