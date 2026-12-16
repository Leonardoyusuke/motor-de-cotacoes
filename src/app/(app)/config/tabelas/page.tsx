import type { Metadata } from "next";
import Link from "next/link";
import { BotaoEnviar, Formulario } from "@/components/formulario";
import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { formatarData, formatarReais, hojeEmBrasilia } from "@/lib/formato";
import { criarTabela } from "../acoes";

export const metadata: Metadata = { title: "Tabelas de preços" };

interface Tabela {
  id: string;
  regional_id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  faixas: { count: number }[];
}

function situacao(t: Tabela, hoje: string, vigenteId: string | undefined) {
  if (t.id === vigenteId) return { nome: "Vigente", cor: "bg-verde-claro text-verde-forte" };
  if (t.vigente_de > hoje) return { nome: "Futura", cor: "bg-sky-100 text-sky-800" };
  if (t.vigente_ate && t.vigente_ate < hoje) return { nome: "Encerrada", cor: "bg-slate-100 text-slate-600" };
  return { nome: "Substituída", cor: "bg-slate-100 text-slate-600" };
}

export default async function PaginaDeTabelas() {
  const { supabase } = await exigirAdmin();
  const [{ data: regionais }, { data: tabelas }, { data: listas }] = await Promise.all([
    supabase.from("regionais").select("id, nome").order("nome"),
    supabase
      .from("tabelas")
      .select("id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, faixas(count)")
      .order("vigente_de", { ascending: false })
      .returns<Tabela[]>(),
    supabase.from("listas_de_veiculos").select("id").order("id"),
  ]);
  const hoje = hojeEmBrasilia();

  return (
    <>
      <Cabecalho
        titulo="Tabelas de preços"
        descricao="Cada regional tem as suas tabelas, com vigência. A cotação usa a que vale no dia. Pra mudar preço, duplique a vigente com a nova data: as cotações antigas continuam como foram emitidas."
      />

      <div className="space-y-6">
        {(regionais ?? []).map((r) => {
          const daRegional = (tabelas ?? []).filter((t) => t.regional_id === r.id);
          // A vigente hoje: período inclui o dia; entre várias, a de início mais recente (R4).
          const vigente = daRegional.find(
            (t) => t.vigente_de <= hoje && (!t.vigente_ate || hoje <= t.vigente_ate),
          );
          return (
            <section key={r.id}>
              <h2 className="mb-2 text-lg font-bold">{r.nome}</h2>
              {daRegional.length === 0 ? (
                <p className="cartao border-dashed p-5 text-sm text-suave shadow-none">
                  Nenhuma tabela. Veículo dessa regional não consegue cotar.
                </p>
              ) : (
                <ul className="cartao divide-y divide-linha">
                  {daRegional.map((t) => {
                    const s = situacao(t, hoje, vigente?.id);
                    return (
                      <li key={t.id} className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold">
                              {t.nome} <span className={`etiqueta ml-1 ${s.cor}`}>{s.nome}</span>
                            </p>
                            <p className="num text-sm text-suave">
                              De {formatarData(t.vigente_de)} {t.vigente_ate ? `até ${formatarData(t.vigente_ate)}` : "em diante"} ·{" "}
                              {t.faixas?.[0]?.count ?? 0} faixas · adesão {formatarReais(t.adesao_padrao_centavos)}
                            </p>
                          </div>
                          <Link href={`/config/tabelas/${t.id}`} className="btn-secundario btn-pequeno">
                            Editar faixas
                          </Link>
                        </div>
                        <details className="mt-2 text-sm">
                          <summary className="cursor-pointer font-semibold text-verde">Duplicar com nova vigência</summary>
                          <Formulario acao={criarTabela} className="mt-3 rounded-xl bg-papel p-4">
                            <input type="hidden" name="origem" value={t.id} />
                            <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
                              <div>
                                <label htmlFor={`de-${t.id}`} className="rotulo">
                                  Nova tabela vale a partir de
                                </label>
                                <input id={`de-${t.id}`} name="vigente_de" type="date" required className="campo num" />
                              </div>
                              <div>
                                <label htmlFor={`nome-${t.id}`} className="rotulo">
                                  Nome <span className="font-normal text-suave">(opcional)</span>
                                </label>
                                <input id={`nome-${t.id}`} name="nome" className="campo" placeholder="Se vazio, o sistema dá o nome" />
                              </div>
                            </div>
                            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5">
                              <input type="checkbox" name="encerrar_origem" defaultChecked className="h-4 w-4 accent-verde" />
                              Encerrar esta tabela no dia anterior
                            </label>
                            <BotaoEnviar className="btn-primario mt-2" enviando="Duplicando…">
                              Duplicar e editar os preços
                            </BotaoEnviar>
                          </Formulario>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}

        <section className="cartao border-dashed p-5">
          <h2 className="mb-3 text-lg font-bold">Nova tabela em branco</h2>
          <Formulario acao={criarTabela}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="nova-regional" className="rotulo">
                  Regional
                </label>
                <select id="nova-regional" name="regional" required className="campo" defaultValue="">
                  <option value="" disabled>
                    Escolha
                  </option>
                  {(regionais ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="nova-nome" className="rotulo">
                  Nome
                </label>
                <input id="nova-nome" name="nome" required className="campo" placeholder="Ex.: Tabela 2027 — Sul" />
              </div>
              <div>
                <label htmlFor="nova-de" className="rotulo">
                  Vale a partir de
                </label>
                <input id="nova-de" name="vigente_de" type="date" required className="campo num" />
              </div>
              <div>
                <label htmlFor="nova-adesao" className="rotulo">
                  Adesão padrão (R$)
                </label>
                <input id="nova-adesao" name="adesao_padrao" inputMode="decimal" required className="campo num" placeholder="0,00" />
              </div>
              <div>
                <label htmlFor="nova-lista" className="rotulo">
                  Lista de veículos
                </label>
                <select id="nova-lista" name="lista_de_veiculos" required className="campo">
                  {(listas ?? []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <BotaoEnviar className="btn-primario mt-4" enviando="Criando…">
              Criar tabela e cadastrar as faixas
            </BotaoEnviar>
          </Formulario>
        </section>
      </div>
    </>
  );
}
