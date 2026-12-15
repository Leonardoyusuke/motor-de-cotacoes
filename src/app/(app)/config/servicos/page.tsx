import type { Metadata } from "next";
import { BotaoConfirmar, BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { excluirServico, salvarServico } from "../acoes";

export const metadata: Metadata = { title: "Serviços" };

function Campos({ s }: { s?: { id: string; nome: string; tipo: string; descricao: string | null } }) {
  const sufixo = s?.id ?? "novo";
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <div>
          <label htmlFor={`nome-${sufixo}`} className="rotulo">
            Nome (é o texto que aparece na proposta)
          </label>
          <input id={`nome-${sufixo}`} name="nome" defaultValue={s?.nome} required className="campo" />
        </div>
        <div>
          <label htmlFor={`tipo-${sufixo}`} className="rotulo">
            Tipo
          </label>
          <select id={`tipo-${sufixo}`} name="tipo" defaultValue={s?.tipo ?? "beneficio"} className="campo">
            <option value="beneficio">Benefício</option>
            <option value="assistencia">Assistência 24h</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`descricao-${sufixo}`} className="rotulo">
            Descrição <span className="font-normal text-suave">(opcional, uso interno)</span>
          </label>
          <input id={`descricao-${sufixo}`} name="descricao" defaultValue={s?.descricao ?? ""} className="campo" />
        </div>
      </div>
    </>
  );
}

export default async function PaginaDeServicos() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("servicos")
    .select("id, nome, tipo, descricao, planos_servicos(plano_id)")
    .order("tipo")
    .order("nome")
    .returns<{ id: string; nome: string; tipo: string; descricao: string | null; planos_servicos: { plano_id: string }[] }[]>();
  const servicos = data ?? [];

  return (
    <>
      <Cabecalho
        titulo="Serviços"
        descricao="O catálogo do que um plano pode incluir. Quais serviços entram em cada plano, e em qual regional, você define em Planos."
      />

      <section className="cartao mb-5 border-dashed p-5">
        <h2 className="mb-3 text-lg font-bold">Novo serviço</h2>
        <Formulario acao={salvarServico} limparAoSalvar>
          <Campos />
          <div className="mt-4">
            <BotaoEnviar>Criar serviço</BotaoEnviar>
          </div>
        </Formulario>
      </section>

      <ul className="cartao divide-y divide-linha">
        {servicos.map((s) => {
          const planos = new Set(s.planos_servicos.map((p) => p.plano_id)).size;
          return (
            <li key={s.id}>
              <details className="group">
                <summary className="flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-papel">
                  <span className="font-medium">{s.nome}</span>
                  <span className="flex items-center gap-2 text-xs text-suave">
                    <span className={`etiqueta ${s.tipo === "assistencia" ? "bg-sky-100 text-sky-800" : "bg-verde-claro text-verde-forte"}`}>
                      {s.tipo === "assistencia" ? "Assistência 24h" : "Benefício"}
                    </span>
                    {planos === 0 ? "em nenhum plano" : `em ${planos} ${planos === 1 ? "plano" : "planos"}`}
                    <span className="font-semibold text-verde group-open:hidden">Editar</span>
                  </span>
                </summary>
                <div className="border-t border-linha bg-papel/60 p-5">
                  <Formulario acao={salvarServico}>
                    <Campos s={s} />
                    <div className="mt-4">
                      <BotaoEnviar>Salvar serviço</BotaoEnviar>
                    </div>
                  </Formulario>
                  <Formulario acao={excluirServico} className="mt-3">
                    <input type="hidden" name="id" value={s.id} />
                    <BotaoConfirmar
                      pergunta={`Apagar "${s.nome}"? Ele sai de todos os planos. As cotações já geradas não mudam.`}
                    >
                      Apagar serviço
                    </BotaoConfirmar>
                  </Formulario>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
