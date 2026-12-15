import { MARCA } from "@/lib/marca";

/** O símbolo: um baluarte (a torre da muralha) com o "confere" dentro. */
export function Simbolo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0e2a24" />
      <path
        d="M14 16h8v6h6v-6h8v6h6v-6h8v20c0 9-7 15-18 19-11-4-18-10-18-19Z"
        fill="#f2a93b"
      />
      <path
        d="M24 35l6 6 11-13"
        fill="none"
        stroke="#0e2a24"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  claro = false,
  tamanho = "md",
}: {
  claro?: boolean;
  tamanho?: "md" | "lg";
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Simbolo className={tamanho === "lg" ? "h-11 w-11" : "h-8 w-8"} />
      <span className="leading-none">
        <span
          className={`block font-display font-bold tracking-tight ${tamanho === "lg" ? "text-2xl" : "text-lg"} ${claro ? "text-white" : "text-tinta"}`}
        >
          {MARCA.nome}
        </span>
        <span
          className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.14em] ${claro ? "text-white/60" : "text-suave"}`}
        >
          Proteção Veicular
        </span>
      </span>
    </span>
  );
}
