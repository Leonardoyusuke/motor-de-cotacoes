import type { Metadata } from "next";
import { BotaoConfirmar, BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { excluirBase, salvarBase } from "../acoes";

export const metadata: Metadata = { title: "Bases" };

interface Regional {
  id: string;
  nome: string;
}

function Campos({
  base,
  regionais,
}: {
  base?: { id: string; nome: string; publico: string; regionais: string[] };
  regionais: Regional[];
}) {
  const sufixo = base?.id ?? "nova";
  return (
    <>
      {base && <input type="hidden" name="id" value={base.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <div>
          <label htmlFor={`nome-${sufixo}`} className="rotulo">
            Nome da base
          </label>
          <input id={`nome-${sufixo}`} name="nome" defaultValue={base?.nome} required className="campo" />
        </div>
        <div>
          <label htmlFor={`publico-${sufixo}`} className="rotulo">
            Equipe
          </label>
          <select id={`publico-${sufixo}`} name="publico" defaultValue={base?.publico ?? "interno"} className="campo">
            <option value="interno">Interna</option>
            <option value="externo">Externa</option>
          </select>
        </div>
      </div>
      <fieldset className="mt-4">
        <legend className="rotulo">Regionais que a base atende</legend>
        <div className="flex flex-wrap gap-2">
          {regionais.map((r) => (
            <label
              key={r.id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-linha px-3 text-sm font-medium has-checked:border-verde has-checked:bg-verde-claro"
            >
              <input
                type="checkbox"
                name="regionais"
                value={r.id}
                defaultChecked={base ? base.regionais.includes(r.id) : true}
                className="h-4 w-4 accent-verde"
              />
              {r.nome}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export default async function PaginaDeBases() {
  const { supabase } = await exigirAdmin();
  const [{ data: bases }, { data: regionais }] = await Promise.all([
    supabase
      .from("bases")
      .select("id, nome, publico, bases_regionais(regional_id), perfis(id)")
      .order("nome")
      .returns<
        { id: string; nome: string; publico: string; bases_regionais: { regional_id: string }[]; perfis: { id: string }[] }[]
      >(),
    supabase.from("regionais").select("id, nome").order("nome"),
  ]);

  return (
    <>
      <Cabecalho
        titulo="Bases"
        descricao="A base é a equipe de vendas. Ela só cota veículos das regionais que atende. Sem estado informado, vale a regional da base, se for uma só."
      />
      <div className="space-y-4">
        {(bases ?? []).map((b) => (
          <section key={b.id} className="cartao p-5">
            <Formulario acao={salvarBase}>
              <Campos
                base={{ ...b, regionais: b.bases_regionais.map((x) => x.regional_id) }}
                regionais={regionais ?? []}
              />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <BotaoEnviar>Salvar base</BotaoEnviar>
                <span className="text-sm text-suave">
                  {b.perfis.length} {b.perfis.length === 1 ? "usuário" : "usuários"} nessa base
                </span>
              </div>
            </Formulario>
            <Formulario acao={excluirBase} className="mt-3 border-t border-linha pt-3">
              <input type="hidden" name="id" value={b.id} />
              <BotaoConfirmar pergunta={`Apagar a base ${b.nome}? Os usuários dela ficam sem base.`}>
                Apagar base
              </BotaoConfirmar>
            </Formulario>
          </section>
        ))}

        <section className="cartao border-dashed p-5">
          <h2 className="mb-3 text-lg font-bold">Nova base</h2>
          <Formulario acao={salvarBase} limparAoSalvar>
            <Campos regionais={regionais ?? []} />
            <div className="mt-4">
              <BotaoEnviar>Criar base</BotaoEnviar>
            </div>
          </Formulario>
        </section>
      </div>
    </>
  );
}
