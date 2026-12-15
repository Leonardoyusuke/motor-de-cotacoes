import type { Metadata } from "next";
import { BotaoConfirmar, BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { NOMES_DAS_UFS, UFS } from "@/lib/formato";
import { excluirRegional, salvarRegional } from "../acoes";

export const metadata: Metadata = { title: "Regionais" };

function Estados({ regionalId, donoDaUf }: { regionalId: string | null; donoDaUf: Map<string, { id: string; nome: string }> }) {
  return (
    <fieldset className="mt-4">
      <legend className="rotulo">Estados</legend>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-5 md:grid-cols-7">
        {UFS.map((uf) => {
          const dono = donoDaUf.get(uf);
          const minha = dono?.id === regionalId && regionalId !== null;
          return (
            <label
              key={uf}
              title={NOMES_DAS_UFS[uf]}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-linha px-2 text-sm has-checked:border-verde has-checked:bg-verde-claro"
            >
              <input type="checkbox" name="ufs" value={uf} defaultChecked={minha} className="h-4 w-4 accent-verde" />
              <span>
                <span className="font-semibold">{uf}</span>
                {dono && !minha && <span className="block text-[10px] leading-tight text-suave">{dono.nome}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-suave">
        Cada estado pertence a uma regional só. Marcar um estado que está em outra regional traz ele pra cá.
      </p>
    </fieldset>
  );
}

export default async function PaginaDeRegionais() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("regionais")
    .select("id, nome, regionais_ufs(uf), tabelas(id)")
    .order("nome")
    .returns<{ id: string; nome: string; regionais_ufs: { uf: string }[]; tabelas: { id: string }[] }[]>();
  const regionais = data ?? [];

  const donoDaUf = new Map<string, { id: string; nome: string }>();
  for (const r of regionais) for (const u of r.regionais_ufs) donoDaUf.set(u.uf, { id: r.id, nome: r.nome });
  const semRegional = UFS.filter((uf) => !donoDaUf.has(uf));

  return (
    <>
      <Cabecalho
        titulo="Regionais"
        descricao="A regional sai do estado onde o veículo circula. É ela que define a tabela de preços e a composição dos planos."
      />

      {semRegional.length > 0 && (
        <p role="status" className="mb-5 rounded-xl bg-ambar-claro px-4 py-3 text-sm text-amber-900">
          <strong>Estados sem regional:</strong> {semRegional.join(", ")}. Veículo desses estados não consegue cotar.
        </p>
      )}

      <div className="space-y-4">
        {regionais.map((r) => (
          <section key={r.id} className="cartao p-5">
            <Formulario acao={salvarRegional}>
              <input type="hidden" name="id" value={r.id} />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-48 flex-1">
                  <label htmlFor={`nome-${r.id}`} className="rotulo">
                    Nome da regional
                  </label>
                  <input id={`nome-${r.id}`} name="nome" defaultValue={r.nome} required className="campo" />
                </div>
                <p className="pb-2.5 text-sm text-suave">
                  {r.regionais_ufs.length} {r.regionais_ufs.length === 1 ? "estado" : "estados"} · {r.tabelas.length}{" "}
                  {r.tabelas.length === 1 ? "tabela" : "tabelas"}
                </p>
              </div>
              <Estados regionalId={r.id} donoDaUf={donoDaUf} />
              <div className="mt-4">
                <BotaoEnviar>Salvar regional</BotaoEnviar>
              </div>
            </Formulario>
            <Formulario acao={excluirRegional} className="mt-3 border-t border-linha pt-3">
              <input type="hidden" name="id" value={r.id} />
              <BotaoConfirmar pergunta={`Apagar a regional ${r.nome}? Os estados dela ficam sem regional.`}>
                Apagar regional
              </BotaoConfirmar>
            </Formulario>
          </section>
        ))}

        <section className="cartao border-dashed p-5">
          <h2 className="text-lg font-bold">Nova regional</h2>
          <Formulario acao={salvarRegional} limparAoSalvar>
            <div className="mt-3 max-w-sm">
              <label htmlFor="nome-nova" className="rotulo">
                Nome da regional
              </label>
              <input id="nome-nova" name="nome" required className="campo" placeholder="Ex.: Litoral" />
            </div>
            <Estados regionalId={null} donoDaUf={donoDaUf} />
            <div className="mt-4">
              <BotaoEnviar>Criar regional</BotaoEnviar>
            </div>
          </Formulario>
        </section>
      </div>
    </>
  );
}
