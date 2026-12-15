import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cotador } from "@/components/cotador";
import { Cabecalho, NOMES_DOS_TIPOS } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { formatarReais, hojeEmBrasilia, NOMES_DAS_UFS } from "@/lib/formato";
import { AJUSTES_VAZIOS, rotuloDoAno, type Negociacao } from "@/lib/negociacoes";
import { simularCotacao } from "../../acoes";

export const metadata: Metadata = { title: "Cotar" };

export default async function PaginaDeCotar({ params }: PageProps<"/negociacoes/[id]/cotar">) {
  const { id } = await params;
  const { supabase } = await exigirUsuario();

  const { data: n } = await supabase
    .from("negociacoes")
    .select("*")
    .eq("id", id)
    .maybeSingle<Negociacao>();
  if (!n) notFound();

  const { resultado, data } = await simularCotacao(id, AJUSTES_VAZIOS);
  const fechada = n.etapa === "venda" || n.etapa === "perdida";

  return (
    <>
      <Cabecalho
        titulo="Cotar"
        voltar={{ href: `/negociacoes/${id}`, rotulo: `Negociação de ${n.cliente_nome}` }}
      >
        <Link href={`/negociacoes/${id}/editar`} className="btn-secundario btn-pequeno">
          Editar dados
        </Link>
      </Cabecalho>

      <section className="cartao mb-5 grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="sobrelinha">Cliente</p>
          <p className="mt-0.5 font-semibold">{n.cliente_nome}</p>
        </div>
        <div>
          <p className="sobrelinha">Veículo</p>
          <p className="mt-0.5 font-semibold">
            {n.veiculo_marca} {n.veiculo_modelo}
          </p>
          <p className="text-suave">
            {NOMES_DOS_TIPOS[n.veiculo_tipo]} · {rotuloDoAno(n.veiculo_ano)}
            {n.veiculo_placa ? ` · ${n.veiculo_placa}` : ""}
          </p>
        </div>
        <div>
          <p className="sobrelinha">Valor FIPE</p>
          <p className="num mt-0.5 font-semibold">{formatarReais(n.veiculo_valor_fipe_centavos)}</p>
        </div>
        <div>
          <p className="sobrelinha">Circula em</p>
          <p className="mt-0.5 font-semibold">
            {n.veiculo_uf ? NOMES_DAS_UFS[n.veiculo_uf] : "Estado não informado"}
          </p>
        </div>
      </section>

      {fechada ? (
        <div className="cartao p-6">
          <p className="font-semibold">
            Essa negociação está fechada ({n.etapa === "venda" ? "venda" : "perdida"}).
          </p>
          <p className="mt-1 text-sm text-suave">
            Pra cotar de novo, reabra a negociação movendo ela de etapa.
          </p>
          <Link href={`/negociacoes/${id}`} className="btn-primario mt-4">
            Ver a negociação
          </Link>
        </div>
      ) : (
        <Cotador
          key={`${n.atualizado_em}`}
          negociacaoId={id}
          resultadoInicial={resultado}
          dataInicial={data}
          hoje={hojeEmBrasilia()}
        />
      )}
    </>
  );
}
