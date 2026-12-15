import type { Metadata, Viewport } from "next";
import { Manrope, Sora } from "next/font/google";
import { MARCA } from "@/lib/marca";
import "./globals.css";

const corpo = Manrope({ variable: "--font-corpo", subsets: ["latin"] });
const titulo = Sora({ variable: "--font-titulo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: MARCA.nomeCompleto, template: `%s · ${MARCA.nome}` },
  description: "Motor de cotações de proteção veicular.",
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: "#0e2a24",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${corpo.variable} ${titulo.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
