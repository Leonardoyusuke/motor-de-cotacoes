import type { Metadata } from "next";
import Link from "next/link";
import { Simbolo } from "@/components/logo";

export const metadata: Metadata = { title: "Página não encontrada" };

/** Endereço que não existe, fora da área logada. */
export default function NaoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <Simbolo className="h-14 w-14" />
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="max-w-sm text-suave">
        Esse endereço não existe. Confira o link ou volte pro início.
      </p>
      <Link href="/" className="btn-primario">
        Ir pro início
      </Link>
    </main>
  );
}
