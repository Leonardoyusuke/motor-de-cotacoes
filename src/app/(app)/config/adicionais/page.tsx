import type { Metadata } from "next";
import { BotaoConfirmar, BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { centavosParaCampo, formatarReais } from "@/lib/formato";
import { excluirAdicional, salvarAdicional } from "../acoes";

export const metadata: Metadata = { title: "Adicionais" };

interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

function Campos({ a, todos }: { a?: Adicional; todos: Adicional[] }) {
  const sufixo = a?.id ?? "novo";
  const outros = todos.filter((x) => x.id !== a?.id);
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <div>
          <label htmlFor={`nome-${sufixo}`} className="rotulo">
            Nome
          </label>
          <input id={`nome-${sufixo}`} name="nome" defaultValue={a?.nome} required className="campo" />
        </div>
        <div>
          <label htmlFor={`preco-${sufixo}`} className="rotulo">
            Preço por mês
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-suave">R$</span>
            <input
              id={`preco-${sufixo}`}
              name="preco"
              inputMode="decimal"
              defaultValue={a ? centavosParaCampo(a.preco_centavos) : ""}
              required
              className="campo num pl-10"
              placeholder="0,00"
            />
          </div>
        </div>
      </div>
      {a && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" name="aplicar_nos_planos" defaultChecked className="h-4 w-4 accent-verde" />
          Aplicar esse preço em todos os planos que oferecem o adicional
        </label>
      )}
      {outros.length > 0 && (
        <fieldset className="mt-3">
          <legend className="rotulo">Não pode ir junto com</legend>
          <div className="flex flex-wrap gap-2">
            {outros.map((o) => (
              <label
                key={o.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-linha bg-white px-3 text-sm has-checked:border-perigo has-checked:bg-perigo-claro"
              >
                <input
                  type="checkbox"
                  name="conflita_com"
                  value={o.id}
                  defaultChecked={Boolean(
                    a && (a.conflita_com.includes(o.id) || o.conflita_com.includes(a.id)),
                  )}
                  className="h-4 w-4 accent-perigo"
                />
                {o.nome}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-suave">
            Dois adicionais que se excluem não podem ser marcados no mesmo plano.
          </p>
        </fieldset>
      )}
    </>
  );
}

export default async function PaginaDeAdicionais() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("adicionais")
    .select("id, nome, preco_centavos, conflita_com, planos_adicionais(plano_id)")
    .order("nome")
    .returns<(Adicional & { planos_adicionais: { plano_id: string }[] })[]>();
  const adicionais = data ?? [];

  return (
    <>
      <Cabecalho
        titulo="Adicionais"
        descricao="Serviços extras, com preço próprio, que somam na mensalidade. Em Planos você escolhe quais cada plano oferece, e pode dar um preço diferente por regional."
      />
      <div className="space-y-4">
        {adicionais.map((a) => {
          const planos = new Set(a.planos_adicionais.map((p) => p.plano_id)).size;
          return (
            <section key={a.id} className="cartao p-5">
              <p className="mb-3 text-sm text-suave">
                <span className="num font-semibold text-tinta">
                  {a.preco_centavos > 0 ? formatarReais(a.preco_centavos) : "Sem custo"}
                </span>{" "}
                · {planos === 0 ? "nenhum plano oferece" : `oferecido em ${planos} ${planos === 1 ? "plano" : "planos"}`}
              </p>
              <Formulario acao={salvarAdicional}>
                <Campos a={a} todos={adicionais} />
                <div className="mt-4">
                  <BotaoEnviar>Salvar adicional</BotaoEnviar>
                </div>
              </Formulario>
              <Formulario acao={excluirAdicional} className="mt-3 border-t border-linha pt-3">
                <input type="hidden" name="id" value={a.id} />
                <BotaoConfirmar
                  pergunta={`Apagar "${a.nome}"? Ele sai de todos os planos. As cotações já geradas não mudam.`}
                >
                  Apagar adicional
                </BotaoConfirmar>
              </Formulario>
            </section>
          );
        })}

        <section className="cartao border-dashed p-5">
          <h2 className="mb-3 text-lg font-bold">Novo adicional</h2>
          <Formulario acao={salvarAdicional} limparAoSalvar>
            <Campos todos={adicionais} />
            <div className="mt-4">
              <BotaoEnviar>Criar adicional</BotaoEnviar>
            </div>
          </Formulario>
        </section>
      </div>
    </>
  );
}
