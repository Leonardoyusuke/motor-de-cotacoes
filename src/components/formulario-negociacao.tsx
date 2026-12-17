"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BotaoEnviar, Formulario } from "@/components/formulario";
import type { EstadoDaAcao } from "@/lib/auth";
import {
  centavosParaCampo,
  formatarCelular,
  formatarPlaca,
  NOMES_DAS_UFS,
  reaisParaCentavos,
  UFS,
} from "@/lib/formato";
import type { Negociacao } from "@/lib/negociacoes";
import { Combo, type Opcao } from "./combo";

type Tipo = "carro" | "moto" | "caminhao";

const TIPOS: { id: Tipo; nome: string; fipe: string }[] = [
  { id: "carro", nome: "Carro", fipe: "cars" },
  { id: "moto", nome: "Moto", fipe: "motorcycles" },
  { id: "caminhao", nome: "Caminhão", fipe: "trucks" },
];

async function buscarNaFipe<T>(caminho: string): Promise<T> {
  const resposta = await fetch(`/api/fipe/${caminho}`);
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(corpo.erro ?? "A FIPE não respondeu. Digite os dados à mão.");
  return corpo as T;
}

interface ValorFipe {
  price: string;
  brand: string;
  model: string;
  modelYear: number;
  fuel: string;
  codeFipe: string;
  referenceMonth: string;
}

export function FormularioNegociacao({
  acao,
  inicial,
  cancelar,
  bases,
  basePadrao,
  marcasDasListas = [],
}: {
  acao: (estado: EstadoDaAcao, dados: FormData) => Promise<EstadoDaAcao>;
  inicial?: Negociacao;
  cancelar: string;
  /** Só vem pro administrador: ele pode cotar por qualquer base. */
  bases?: { id: string; nome: string }[];
  basePadrao?: string | null;
  /** Marcas das listas de veículos, pra sugerir a grafia no modo "digitar à mão". */
  marcasDasListas?: string[];
}) {
  const editando = Boolean(inicial);
  // De preferência uma marca que a FIPE escreve diferente do dia a dia.
  const exemploDeMarca = marcasDasListas.find((m) => m.includes(" - ")) ?? marcasDasListas[0];

  const [celular, setCelular] = useState(formatarCelular(inicial?.cliente_celular));
  const [placa, setPlaca] = useState(inicial?.veiculo_placa ?? "");
  const [tipo, setTipo] = useState<Tipo>(inicial?.veiculo_tipo ?? "carro");

  // Editando, os dados já existem: começa no modo "à mão", com tudo preenchido.
  const [modo, setModo] = useState<"fipe" | "manual">(editando ? "manual" : "fipe");
  const [marca, setMarca] = useState(inicial?.veiculo_marca ?? "");
  const [modelo, setModelo] = useState(inicial?.veiculo_modelo ?? "");
  const [ano, setAno] = useState(inicial?.veiculo_ano != null ? String(inicial.veiculo_ano) : "");
  const [valor, setValor] = useState(centavosParaCampo(inicial?.veiculo_valor_fipe_centavos));
  const [fipeCodigo, setFipeCodigo] = useState(inicial?.veiculo_fipe_codigo ?? "");
  const [fipeReferencia, setFipeReferencia] = useState(inicial?.veiculo_fipe_referencia ?? "");

  const [marcas, setMarcas] = useState<Opcao[]>([]);
  const [marcasDe, setMarcasDe] = useState("");
  const [modelos, setModelos] = useState<Opcao[]>([]);
  const [anos, setAnos] = useState<Opcao[]>([]);
  const [marcaFipe, setMarcaFipe] = useState<Opcao | null>(null);
  const [modeloFipe, setModeloFipe] = useState<Opcao | null>(null);
  const [anoFipe, setAnoFipe] = useState<Opcao | null>(null);
  const [carregando, setCarregando] = useState<"" | "modelos" | "anos" | "valor">("");
  const [avisoFipe, setAvisoFipe] = useState("");

  const tipoFipe = TIPOS.find((t) => t.id === tipo)!.fipe;

  // Cada escolha na FIPE ganha um número. Resposta de uma escolha anterior, que
  // chega atrasada, é ignorada: senão ela trocaria o ano e o valor do veículo
  // por baixo do que o vendedor está vendo.
  const pedido = useRef(0);

  function limparVeiculo() {
    setMarca("");
    setModelo("");
    setAno("");
    setValor("");
    setFipeCodigo("");
    setFipeReferencia("");
  }

  function falhaNaFipe(e: unknown) {
    setAvisoFipe(e instanceof Error ? e.message : "A FIPE não respondeu. Digite os dados à mão.");
    setModo("manual");
    setCarregando("");
  }

  // Marcas do tipo escolhido.
  useEffect(() => {
    if (modo !== "fipe") return;
    let vivo = true;
    buscarNaFipe<Opcao[]>(`${tipoFipe}/brands`).then(
      (lista) => {
        if (!vivo) return;
        setMarcas(lista);
        setMarcasDe(tipoFipe);
      },
      (e) => vivo && falhaNaFipe(e),
    );
    return () => {
      vivo = false;
    };
  }, [modo, tipoFipe]);

  function trocarTipo(novo: Tipo) {
    if (novo === tipo) return;
    pedido.current++;
    setTipo(novo);
    setMarcaFipe(null);
    setModeloFipe(null);
    setAnoFipe(null);
    setModelos([]);
    setAnos([]);
    if (modo === "fipe") limparVeiculo();
  }

  async function escolherMarca(opcao: Opcao | null) {
    const meu = ++pedido.current;
    setMarcaFipe(opcao);
    setModeloFipe(null);
    setAnoFipe(null);
    setModelos([]);
    setAnos([]);
    limparVeiculo();
    if (!opcao) return;
    setMarca(opcao.name);
    setCarregando("modelos");
    try {
      const lista = await buscarNaFipe<Opcao[]>(`${tipoFipe}/brands/${opcao.code}/models`);
      if (meu !== pedido.current) return;
      setModelos(lista);
      setCarregando("");
    } catch (e) {
      if (meu === pedido.current) falhaNaFipe(e);
    }
  }

  async function escolherModelo(opcao: Opcao | null) {
    const meu = ++pedido.current;
    setModeloFipe(opcao);
    setAnoFipe(null);
    setAnos([]);
    setAno("");
    setValor("");
    if (!opcao || !marcaFipe) return;
    setModelo(opcao.name);
    setCarregando("anos");
    try {
      const lista = await buscarNaFipe<Opcao[]>(
        `${tipoFipe}/brands/${marcaFipe.code}/models/${opcao.code}/years`,
      );
      if (meu !== pedido.current) return;
      setAnos(lista);
      setCarregando("");
    } catch (e) {
      if (meu === pedido.current) falhaNaFipe(e);
    }
  }

  async function escolherAno(opcao: Opcao | null) {
    const meu = ++pedido.current;
    setAnoFipe(opcao);
    if (!opcao || !marcaFipe || !modeloFipe) {
      // Voltou pro "escolha o ano": o ano e o valor de antes não valem mais.
      setAno("");
      setValor("");
      setCarregando("");
      return;
    }
    setCarregando("valor");
    try {
      const v = await buscarNaFipe<ValorFipe>(
        `${tipoFipe}/brands/${marcaFipe.code}/models/${modeloFipe.code}/years/${opcao.code}`,
      );
      if (meu !== pedido.current) return;
      // Marca e modelo vão escritos como a FIPE escreve: é assim que a lista de veículos casa.
      setMarca(v.brand);
      setModelo(v.model);
      setAno(String(v.modelYear));
      setValor(centavosParaCampo(reaisParaCentavos(v.price)));
      setFipeCodigo(v.codeFipe);
      setFipeReferencia(v.referenceMonth);
      setCarregando("");
    } catch (e) {
      if (meu === pedido.current) falhaNaFipe(e);
    }
  }

  return (
    <Formulario acao={acao} className="space-y-6">
      {inicial && <input type="hidden" name="id" value={inicial.id} />}
      <input type="hidden" name="veiculo_tipo" value={tipo} />
      <input type="hidden" name="veiculo_fipe_codigo" value={fipeCodigo} />
      <input type="hidden" name="veiculo_fipe_referencia" value={fipeReferencia} />

      <section className="cartao p-5 sm:p-6">
        <p className="sobrelinha">1 · Cliente</p>
        <h2 className="mt-1 text-lg font-bold">Quem está cotando</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="cliente_nome" className="rotulo">
              Nome
            </label>
            <input
              id="cliente_nome"
              name="cliente_nome"
              required
              autoComplete="off"
              defaultValue={inicial?.cliente_nome}
              className="campo"
              placeholder="Nome completo"
            />
          </div>
          <div>
            <label htmlFor="cliente_celular" className="rotulo">
              Celular (WhatsApp)
            </label>
            <input
              id="cliente_celular"
              name="cliente_celular"
              required
              inputMode="tel"
              autoComplete="off"
              value={celular}
              onChange={(e) => setCelular(formatarCelular(e.target.value))}
              className="campo"
              placeholder="(11) 98888-7777"
            />
          </div>
          <div>
            <label htmlFor="cliente_email" className="rotulo">
              E-mail <span className="font-normal text-suave">(opcional)</span>
            </label>
            <input
              id="cliente_email"
              name="cliente_email"
              type="email"
              autoComplete="off"
              defaultValue={inicial?.cliente_email ?? ""}
              className="campo"
              placeholder="cliente@email.com"
            />
          </div>
        </div>
      </section>

      <section className="cartao p-5 sm:p-6">
        <p className="sobrelinha">2 · Veículo</p>
        <h2 className="mt-1 text-lg font-bold">O que vai ser protegido</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="rotulo">Tipo</legend>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={tipo === t.id}
                  onClick={() => trocarTipo(t.id)}
                  className={`min-h-11 cursor-pointer rounded-lg border px-1 py-2 text-sm font-semibold transition-colors min-[360px]:px-3 min-[360px]:text-[15px] ${
                    tipo === t.id
                      ? "border-verde bg-verde text-white"
                      : "border-linha bg-white text-tinta hover:bg-papel"
                  }`}
                >
                  {t.nome}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="veiculo_uf" className="rotulo">
              Estado onde circula
            </label>
            <select
              id="veiculo_uf"
              name="veiculo_uf"
              defaultValue={inicial?.veiculo_uf ?? ""}
              className="campo"
            >
              <option value="">Escolha o estado</option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {NOMES_DAS_UFS[uf]} ({uf})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-suave">
              É o estado que define a regional e a tabela. Sem ele, só dá pra cotar se a base
              atende uma regional só.
            </p>
          </div>
          {bases && (
            <div>
              <label htmlFor="base_id" className="rotulo">
                Base <span className="font-normal text-suave">(só o administrador troca)</span>
              </label>
              <select
                id="base_id"
                name="base_id"
                defaultValue={inicial?.base_id ?? basePadrao ?? ""}
                required
                className="campo"
              >
                <option value="" disabled>
                  Escolha a base
                </option>
                {bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-suave">A base precisa atender a regional do estado.</p>
            </div>
          )}
          <div>
            <label htmlFor="veiculo_placa" className="rotulo">
              Placa <span className="font-normal text-suave">(opcional)</span>
            </label>
            <input
              id="veiculo_placa"
              name="veiculo_placa"
              autoComplete="off"
              value={placa}
              onChange={(e) => setPlaca(formatarPlaca(e.target.value))}
              className="campo uppercase"
              placeholder="ABC1D23"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-linha pt-5">
          <p className="text-[15px] font-semibold">
            {modo === "fipe" ? "Buscar na tabela FIPE" : "Dados digitados à mão"}
          </p>
          <button
            type="button"
            className="cursor-pointer text-sm font-semibold text-verde hover:underline"
            onClick={() => {
              setAvisoFipe("");
              setModo(modo === "fipe" ? "manual" : "fipe");
              if (modo === "manual") {
                setMarcaFipe(null);
                setModeloFipe(null);
                setAnoFipe(null);
                limparVeiculo();
              }
            }}
          >
            {modo === "fipe" ? "Digitar à mão" : "Buscar na FIPE"}
          </button>
        </div>

        {avisoFipe && (
          <p role="status" className="mt-3 rounded-lg bg-ambar-claro px-3 py-2 text-sm text-amber-900">
            {avisoFipe}
          </p>
        )}

        {modo === "fipe" ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Combo
              rotulo="Marca"
              opcoes={marcasDe === tipoFipe ? marcas : []}
              valor={marcaFipe}
              aoEscolher={escolherMarca}
              carregando={marcasDe !== tipoFipe}
              placeholder="Digite a marca"
            />
            <Combo
              rotulo="Modelo"
              opcoes={modelos}
              valor={modeloFipe}
              aoEscolher={escolherModelo}
              desabilitado={!marcaFipe}
              carregando={carregando === "modelos"}
              placeholder={marcaFipe ? "Digite um pedaço do modelo" : "Escolha a marca primeiro"}
            />
            <div>
              <label htmlFor="ano_fipe" className="rotulo">
                Ano
              </label>
              <select
                id="ano_fipe"
                className="campo"
                disabled={!modeloFipe || carregando === "anos"}
                value={anoFipe?.code ?? ""}
                onChange={(e) => escolherAno(anos.find((a) => a.code === e.target.value) ?? null)}
              >
                <option value="">
                  {carregando === "anos"
                    ? "Carregando…"
                    : modeloFipe
                      ? "Escolha o ano"
                      : "Escolha o modelo primeiro"}
                </option>
                {anos.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.name.replace(/^32000/, "Zero km")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="veiculo_valor_fipe" className="rotulo">
                Valor FIPE
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-suave">
                  R$
                </span>
                <input
                  id="veiculo_valor_fipe"
                  name="veiculo_valor_fipe"
                  inputMode="decimal"
                  autoComplete="off"
                  required
                  value={carregando === "valor" ? "" : valor}
                  placeholder={carregando === "valor" ? "Buscando…" : "0,00"}
                  onChange={(e) => setValor(e.target.value)}
                  onBlur={() => setValor(centavosParaCampo(reaisParaCentavos(valor)))}
                  className="campo num pl-10"
                />
              </div>
              {fipeReferencia && (
                <p className="mt-1 text-xs text-suave">
                  FIPE de {fipeReferencia}
                  {fipeCodigo ? ` · código ${fipeCodigo}` : ""}. Dá pra corrigir à mão.
                </p>
              )}
            </div>
            <input type="hidden" name="veiculo_marca" value={marca} />
            <input type="hidden" name="veiculo_modelo" value={modelo} />
            <input type="hidden" name="veiculo_ano" value={ano} />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="veiculo_marca" className="rotulo">
                Marca
              </label>
              <input
                id="veiculo_marca"
                name="veiculo_marca"
                required
                autoComplete="off"
                list="marcas-das-listas"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                className="campo"
                placeholder={exemploDeMarca ? `Ex.: ${exemploDeMarca}` : undefined}
              />
              <datalist id="marcas-das-listas">
                {marcasDasListas.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <p className="mt-1 text-xs text-suave">
                Como a FIPE escreve{exemploDeMarca ? ` (${exemploDeMarca})` : ""}. Comece a digitar e
                escolha na lista.
              </p>
            </div>
            <div>
              <label htmlFor="veiculo_modelo" className="rotulo">
                Modelo
              </label>
              <input
                id="veiculo_modelo"
                name="veiculo_modelo"
                required
                autoComplete="off"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                className="campo"
                placeholder="Ex.: Creta Attitude 1.6 16V Flex Aut."
              />
              <p className="mt-1 text-xs text-suave">
                Escreva como está na tabela FIPE: é o nome que acha o plano certo.
              </p>
            </div>
            <div>
              <label htmlFor="veiculo_ano" className="rotulo">
                Ano do modelo
              </label>
              <input
                id="veiculo_ano"
                name="veiculo_ano"
                inputMode="numeric"
                autoComplete="off"
                value={ano}
                onChange={(e) => setAno(e.target.value.replace(/\D/g, "").slice(0, 5))}
                className="campo num"
                placeholder="Ex.: 2018"
              />
            </div>
            <div>
              <label htmlFor="veiculo_valor_fipe" className="rotulo">
                Valor FIPE
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-suave">
                  R$
                </span>
                <input
                  id="veiculo_valor_fipe"
                  name="veiculo_valor_fipe"
                  inputMode="decimal"
                  autoComplete="off"
                  required
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  onBlur={() => setValor(centavosParaCampo(reaisParaCentavos(valor)))}
                  className="campo num pl-10"
                  placeholder="0,00"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelar} className="btn-secundario">
          Cancelar
        </Link>
        <BotaoEnviar className="btn-primario sm:min-w-56" enviando="Abrindo a cotação…">
          {editando ? "Salvar e cotar de novo" : "Salvar e cotar"}
        </BotaoEnviar>
      </div>
    </Formulario>
  );
}
