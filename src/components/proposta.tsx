import { Logo } from "@/components/logo";
import {
  diaEmBrasilia,
  formatarCelular,
  veiculoNaFrase,
  formatarData,
  formatarReais,
  linkDoWhatsApp,
  NOMES_DAS_UFS,
  numeroDaCotacao,
} from "@/lib/formato";
import { MARCA } from "@/lib/marca";
import type { PlanoCotado } from "@/lib/motor/tipos";
import { adesaoVariaPorPlano, rotuloDoAno, type Retrato } from "@/lib/negociacoes";

const SERVICOS_A_MOSTRAR = 6;

function Plano({ plano, destaque }: { plano: PlanoCotado; destaque: boolean }) {
  const marcados = plano.adicionais.filter((a) => a.marcado);
  const comDesconto = Boolean(plano.cupom_pct);
  const cheia = plano.mensalidade_original_centavos + plano.adicionais_centavos;

  return (
    <article
      className={`proposta-plano relative flex flex-col rounded-2xl border bg-white p-5 sm:p-6 ${
        destaque
          ? "border-tinta shadow-cartao ring-2 ring-tinta"
          : "border-linha"
      }`}
    >
      {destaque && (
        <span className="proposta-selo etiqueta absolute -top-3 left-5 bg-ambar px-3 py-1 text-tinta">
          Plano escolhido
        </span>
      )}
      <h3 className="text-xl font-bold">{plano.nome}</h3>
      {plano.descricao && (
        <p className="text-sm text-suave">{plano.descricao}</p>
      )}

      <p className="mt-4">
        <span className="num font-display text-4xl font-bold leading-none">
          {formatarReais(plano.mensalidade_final_centavos)}
        </span>
        <span className="text-suave">/mês</span>
      </p>
      {comDesconto && (
        <p className="mt-1.5 text-sm text-suave">
          <span className="num line-through">{formatarReais(cheia)}</span>{" "}
          <span className="etiqueta ml-1 bg-verde-claro text-verde-forte">
            {plano.cupom_pct}% de desconto
          </span>
        </p>
      )}

      {marcados.length > 0 && (
        <div className="mt-4 rounded-xl bg-ambar-claro p-3">
          <p className="sobrelinha text-amber-900">
            Adicionais incluídos na mensalidade
          </p>
          <ul className="mt-1.5 space-y-1 text-sm">
            {marcados.map((a) => (
              <li key={a.adicional} className="flex justify-between gap-3">
                <span>{a.nome}</span>
                <span className="num shrink-0 font-semibold">
                  {a.preco_centavos > 0
                    ? `+ ${formatarReais(a.preco_centavos)}`
                    : "sem custo"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="mt-4 space-y-2 text-[15px] print:hidden">
        {plano.servicos.slice(0, SERVICOS_A_MOSTRAR).map((s) => (
          <li key={s} className="flex gap-2.5">
            <span aria-hidden="true" className="font-bold text-verde">
              ✓
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ul>
      {plano.servicos.length > SERVICOS_A_MOSTRAR && (
        <details className="mt-2 text-[15px] print:hidden">
          <summary className="cursor-pointer py-1 font-semibold text-verde">
            + e mais {plano.servicos.length - SERVICOS_A_MOSTRAR} serviços
          </summary>
          <ul className="mt-2 space-y-2">
            {plano.servicos.slice(SERVICOS_A_MOSTRAR).map((s) => (
              <li key={s} className="flex gap-2.5">
                <span aria-hidden="true" className="font-bold text-verde">
                  ✓
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {/* No papel não tem "abrir": imprime a lista inteira, em colunas. */}
      <ul className="proposta-servicos mt-4 hidden print:block">
        {plano.servicos.map((s) => (
          <li key={s} className="flex gap-2 pb-1">
            <span aria-hidden="true" className="font-bold text-verde">
              ✓
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ul>

      <p className="mt-auto pt-4 text-sm text-suave">
        Adesão:{" "}
        <span className="num font-semibold text-tinta">
          {formatarReais(plano.adesao_final_centavos)}
        </span>
        {plano.adesao_final_centavos !== plano.adesao_original_centavos && " "}
        {plano.adesao_final_centavos !== plano.adesao_original_centavos && (
          <span className="num ml-0.5 line-through">
            {formatarReais(plano.adesao_original_centavos)}
          </span>
        )}
      </p>
    </article>
  );
}

function Dado({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="sobrelinha">{rotulo}</dt>
      <dd className="mt-1 font-semibold leading-snug">{children}</dd>
    </div>
  );
}

/**
 * A proposta, como documento. Tudo vem do retrato gravado na cotação:
 * se a tabela mudar depois, a proposta continua igual.
 */
export function Proposta({
  numero,
  validaAte,
  retrato,
  hoje,
}: {
  numero: number;
  validaAte: string;
  retrato: Retrato;
  hoje: string;
}) {
  const r = retrato.resultado;
  if (r.status !== "ok") return null;

  const vencida = hoje > validaAte;
  const escolhido = r.planos.find((p) => p.selecionado);
  const adesaoPorPlano = adesaoVariaPorPlano(r);
  // O dia em que a proposta foi gerada. A data da cotação pode ser outra (a
  // tabela de um dia passado ou futuro) e só define os preços e a validade.
  const emitidaEm = retrato.gerada_em ? diaEmBrasilia(retrato.gerada_em) : retrato.entrada.data;
  const primeiroNome = retrato.cliente.nome.trim().split(/\s+/)[0];
  const veiculo = veiculoNaFrase(retrato.veiculo.tipo, retrato.veiculo.modelo);
  const vendedorPrimeiroNome =
    retrato.vendedor.nome.trim().split(/\s+/)[0] || "o vendedor";
  const whatsapp = retrato.vendedor.whatsapp
    ? linkDoWhatsApp(
        retrato.vendedor.whatsapp,
        vencida
          ? `Olá, ${vendedorPrimeiroNome}! A proposta nº ${numeroDaCotacao(numero)} da ${MARCA.nome} venceu. Pode me mandar uma nova?`
          : `Olá, ${vendedorPrimeiroNome}! Vi a proposta nº ${numeroDaCotacao(numero)} da ${MARCA.nome}${escolhido ? ` (plano ${escolhido.nome})` : ""} e quero seguir.`,
      )
    : null;

  return (
    <div className="proposta mx-auto w-full max-w-3xl sm:py-8 print:max-w-none print:py-0">
      <article className="overflow-hidden bg-white sm:rounded-3xl sm:border sm:border-linha sm:shadow-cartao print:rounded-none print:border-0 print:shadow-none">
        <header className="bg-tinta px-5 py-6 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Logo claro />
            <p className="text-right text-sm leading-snug text-white/75">
              <span className="num block font-display text-base font-semibold text-white">
                Proposta nº {numeroDaCotacao(numero)}
              </span>
              válida até <span className="num">{formatarData(validaAte)}</span>
            </p>
          </div>
          <h1 className="mt-7 max-w-xl text-[26px] font-bold leading-tight sm:text-3xl">
            {primeiroNome}, aqui está a proteção {veiculo.de}{" "}
            <span className="text-ambar">{veiculo.nome}</span>.
          </h1>
        </header>

        {vencida && (
          <p
            role="status"
            className="bg-perigo-claro px-5 py-3 text-sm font-semibold text-perigo sm:px-8"
          >
            Esta proposta venceu em {formatarData(validaAte)}. Os valores podem
            ter mudado: peça uma nova ao seu vendedor.
          </p>
        )}

        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-b border-linha px-5 py-6 text-[15px] sm:grid-cols-4 sm:px-8">
          <Dado rotulo="Cliente">{retrato.cliente.nome}</Dado>
          <Dado rotulo="Veículo">
            {retrato.veiculo.marca} {retrato.veiculo.modelo}
            <span className="block font-normal text-suave">
              {rotuloDoAno(retrato.veiculo.ano_modelo)}
              {retrato.veiculo.placa ? ` · ${retrato.veiculo.placa}` : ""}
            </span>
          </Dado>
          <Dado rotulo="Valor FIPE">
            <span className="num">
              {formatarReais(retrato.veiculo.valor_fipe_centavos)}
            </span>
          </Dado>
          <Dado rotulo="Circula em">
            {retrato.veiculo.uf
              ? (NOMES_DAS_UFS[retrato.veiculo.uf] ?? retrato.veiculo.uf)
              : r.regional_nome}
          </Dado>
        </dl>

        <section className="bg-papel px-5 py-7 sm:px-8">
          <h2 className="proposta-titulo text-lg font-bold">
            {escolhido
              ? r.planos.length > 1
                ? "O plano que você escolheu, e a outra opção"
                : "O plano que você escolheu"
              : r.planos.length > 1
                ? "Escolha o plano que combina com você"
                : "O plano para o seu veículo"}
          </h2>
          <div
            className={`proposta-planos mt-5 grid gap-5 ${r.planos.length > 1 ? "md:grid-cols-2" : ""}`}
          >
            {[...r.planos]
              .sort((a, b) => Number(b.selecionado) - Number(a.selecionado))
              .map((p) => (
                <Plano key={p.plano} plano={p} destaque={p.selecionado} />
              ))}
          </div>
        </section>

        <section className="proposta-resumo grid gap-5 border-t border-linha px-5 py-6 sm:grid-cols-3 sm:px-8">
          <div>
            <p className="sobrelinha">Adesão (uma vez)</p>
            <p className="num mt-1 text-xl font-bold">
              {adesaoPorPlano ? "Conforme o plano" : formatarReais(r.adesao_final_centavos)}
            </p>
            <p className="text-sm text-suave">
              {adesaoPorPlano ? (
                "O valor está no cartão de cada plano. Paga só na entrada."
              ) : r.adesao_final_centavos !== r.adesao_original_centavos ? (
                <>
                  Condição combinada. De tabela:{" "}
                  <span className="num line-through">
                    {formatarReais(r.adesao_original_centavos)}
                  </span>
                </>
              ) : (
                "Paga só na entrada."
              )}
            </p>
          </div>
          <div>
            <p className="sobrelinha">Participação em evento</p>
            <p className="num mt-1 text-xl font-bold">
              {formatarReais(r.participacao.valor_centavos)}
            </p>
            <p className="text-sm text-suave">
              {r.participacao.tipo === "percentual" &&
              r.participacao.bps != null
                ? `${(r.participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE. `
                : ""}
              Só se você precisar acionar (batida, roubo…).
            </p>
          </div>
          <div>
            <p className="sobrelinha">Rastreador</p>
            <p className="mt-1 text-xl font-bold">
              {r.cobra_rastreador ? "Obrigatório" : "Não precisa"}
            </p>
            <p className="text-sm text-suave">
              {r.cobra_rastreador
                ? "Essa faixa de valor exige rastreador instalado."
                : "Essa faixa de valor não exige rastreador."}
            </p>
          </div>
        </section>

        <section className="proposta-vendedor flex flex-col gap-4 border-t border-linha bg-tinta px-5 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/55">
              Seu vendedor
            </p>
            <p className="mt-1 text-lg font-bold">
              {retrato.vendedor.nome || "Equipe de vendas"}
            </p>
            {retrato.vendedor.whatsapp && (
              <p className="num text-sm text-white/75">
                WhatsApp {formatarCelular(retrato.vendedor.whatsapp)}
              </p>
            )}
          </div>
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ambar nao-imprimir"
            >
              {vencida
                ? "Pedir nova proposta"
                : `Falar com ${vendedorPrimeiroNome} no WhatsApp`}
            </a>
          )}
        </section>

        <footer className="px-5 py-5 text-xs leading-relaxed text-suave sm:px-8">
          <p>
            Proposta nº <span className="num">{numeroDaCotacao(numero)}</span>,
            emitida em <span className="num">{formatarData(emitidaEm)}</span>
            {emitidaEm !== retrato.entrada.data && (
              <>
                {" "}
                com os preços de{" "}
                <span className="num">{formatarData(retrato.entrada.data)}</span>
              </>
            )}{" "}
            e válida até <span className="num">{formatarData(validaAte)}</span>.{" "}
            {MARCA.rodape}
          </p>
          <p className="mt-1.5 font-semibold text-tinta">
            {MARCA.nomeCompleto}
          </p>
        </footer>
      </article>
    </div>
  );
}
