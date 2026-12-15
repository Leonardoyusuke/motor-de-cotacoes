import type { Metadata } from "next";
import Link from "next/link";
import { BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho, NOMES_DOS_TIPOS } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { criarPlano } from "../acoes";

export const metadata: Metadata = { title: "Planos" };

export default async function PaginaDePlanos() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("planos")
    .select("id, nome, descricao, tipo_veiculo, ordem, planos_regionais(regionais(nome))")
    .order("ordem")
    .returns<
      {
        id: string;
        nome: string;
        descricao: string | null;
        tipo_veiculo: string;
        ordem: number;
        planos_regionais: { regionais: { nome: string } | null }[];
      }[]
    >();

  return (
    <>
      <Cabecalho
        titulo="Planos"
        descricao="Um plano é um pacote de serviços. Abra o plano pra definir o que ele inclui em cada regional e os adicionais que oferece."
      />
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(data ?? []).map((p) => (
          <li key={p.id} className="cartao flex flex-col p-5">
            <p className="sobrelinha">{NOMES_DOS_TIPOS[p.tipo_veiculo]} · ordem {p.ordem}</p>
            <h2 className="mt-1 text-xl font-bold">{p.nome}</h2>
            {p.descricao && <p className="text-sm text-suave">{p.descricao}</p>}
            <p className="mt-3 text-sm">
              <span className="text-suave">Atende: </span>
              {p.planos_regionais.length
                ? p.planos_regionais.map((r) => r.regionais?.nome).filter(Boolean).join(", ")
                : "nenhuma regional"}
            </p>
            <Link href={`/config/planos/${p.id}`} className="btn-secundario mt-4 self-start">
              Editar composição
            </Link>
          </li>
        ))}
      </ul>

      <section className="cartao mt-5 border-dashed p-5">
        <h2 className="mb-3 text-lg font-bold">Novo plano</h2>
        <Formulario acao={criarPlano}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="novo-nome" className="rotulo">
                Nome
              </label>
              <input id="novo-nome" name="nome" required className="campo" placeholder="Ex.: Premium" />
            </div>
            <div>
              <label htmlFor="novo-descricao" className="rotulo">
                Frase de apresentação
              </label>
              <input id="novo-descricao" name="descricao" className="campo" placeholder="Ex.: Tudo incluído" />
            </div>
            <div>
              <label htmlFor="novo-tipo" className="rotulo">
                Tipo de veículo
              </label>
              <select id="novo-tipo" name="tipo_veiculo" className="campo" defaultValue="carro">
                <option value="carro">Carro</option>
                <option value="moto">Moto</option>
                <option value="caminhao">Caminhão</option>
              </select>
            </div>
          </div>
          <div className="mt-4">
            <BotaoEnviar enviando="Criando…">Criar plano e montar a composição</BotaoEnviar>
          </div>
        </Formulario>
      </section>
    </>
  );
}
