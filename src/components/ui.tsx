import Link from "next/link";

export function Cabecalho({
  titulo,
  descricao,
  children,
  voltar,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  children?: React.ReactNode;
  voltar?: { href: string; rotulo: string };
}) {
  return (
    <header className="mb-6">
      {voltar && (
        <Link href={voltar.href} className="mb-2 inline-block text-sm font-semibold text-verde hover:underline">
          ← {voltar.rotulo}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-[28px]">{titulo}</h1>
          {descricao && <p className="mt-1 max-w-2xl text-[15px] text-suave">{descricao}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="cartao border-dashed p-8 text-center shadow-none">
      <p className="font-display text-lg font-semibold">{titulo}</p>
      {children && <div className="mt-2 text-sm text-suave">{children}</div>}
    </div>
  );
}

export const ETAPAS = [
  { id: "novo_lead", nome: "Novo lead", cor: "bg-slate-100 text-slate-700" },
  { id: "cotacao", nome: "Cotação", cor: "bg-ambar-claro text-amber-900" },
  { id: "em_negociacao", nome: "Em negociação", cor: "bg-sky-100 text-sky-800" },
  { id: "venda", nome: "Venda", cor: "bg-verde-claro text-verde-forte" },
  { id: "perdida", nome: "Perdida", cor: "bg-perigo-claro text-perigo" },
] as const;

export type EtapaId = (typeof ETAPAS)[number]["id"];

export function nomeDaEtapa(id: string): string {
  return ETAPAS.find((e) => e.id === id)?.nome ?? id;
}

export function EtiquetaDeEtapa({ etapa }: { etapa: string }) {
  const e = ETAPAS.find((x) => x.id === etapa);
  return <span className={`etiqueta ${e?.cor ?? "bg-slate-100 text-slate-700"}`}>{e?.nome ?? etapa}</span>;
}

export const NOMES_DOS_TIPOS: Record<string, string> = {
  carro: "Carro",
  moto: "Moto",
  caminhao: "Caminhão",
};

export const MOTIVOS_FORA_DA_TABELA: Record<string, string> = {
  nao_coberto: "Sem plano pra esse veículo",
  ano_nao_coberto: "Ano não coberto",
  sem_faixa: "Categoria sem preço na tabela",
  acima_do_teto: "Acima do teto",
};
