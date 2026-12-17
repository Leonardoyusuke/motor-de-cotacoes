/** Formatação e leitura de valores, sempre em pt-BR. Dinheiro em centavos inteiros. */

export function formatarReais(centavos: number | null | undefined): string {
  if (centavos == null) return "—";
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const reais = Math.floor(abs / 100).toLocaleString("pt-BR");
  const resto = String(abs % 100).padStart(2, "0");
  return `${negativo ? "-" : ""}R$\u00a0${reais},${resto}`;
}

/** Só o número, sem o "R$": pra campos de formulário. */
export function centavosParaCampo(centavos: number | null | undefined): string {
  if (centavos == null) return "";
  return formatarReais(centavos).replace(/R\$\s/, "");
}

/**
 * Lê "R$ 1.234,56", "1234,56", "1234.56" ou "1234" e devolve centavos inteiros.
 * Devolve null se não for um valor.
 */
export function reaisParaCentavos(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  let limpo = String(texto).replace(/[^\d.,-]/g, "");
  if (!limpo || limpo === "-") return null;
  if (limpo.includes(",")) {
    limpo = limpo.replace(/\./g, "").replace(",", ".");
  } else if ((limpo.match(/\./g) ?? []).length > 1 || /\.\d{3}$/.test(limpo)) {
    // "1.234" ou "1.234.567": ponto de milhar
    limpo = limpo.replace(/\./g, "");
  }
  const valor = Number(limpo);
  if (!Number.isFinite(valor)) return null;
  return Math.round(valor * 100);
}

/** AAAA-MM-DD → DD/MM/AAAA. */
export function formatarData(data: string | null | undefined): string {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

const FUSO = "America/Sao_Paulo";

/** Data e hora no horário de Brasília. */
export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** O dia de hoje em Brasília, AAAA-MM-DD. */
export function hojeEmBrasilia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date());
}

/** O dia (AAAA-MM-DD, em Brasília) de um instante. */
export function diaEmBrasilia(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(iso));
}

export function soDigitos(texto: string | null | undefined): string {
  return (texto ?? "").replace(/\D/g, "");
}

/**
 * Só o DDD e o número. Quem cola o celular como o WhatsApp mostra traz o 55 do
 * país na frente, e há quem escreva o DDD com 0 ("011"). Nenhum DDD começa por
 * 0 e nenhum número nacional passa de 11 dígitos, então os dois saem.
 * Com 12 ou 13 dígitos começando por 55, o 55 é lido como o país: num número de
 * DDD 55 já completo, um dígito a mais muda a leitura em vez de ser ignorado.
 */
export function celularNacional(texto: string | null | undefined): string {
  let d = soDigitos(texto).replace(/^0+/, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2).replace(/^0+/, "");
  return d;
}

/** 11988887777 → (11) 98888-7777. */
export function formatarCelular(texto: string | null | undefined): string {
  const d = celularNacional(texto).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/**
 * Como a proposta e a mensagem chamam o veículo do cliente: "do seu Creta".
 * Em moto e caminhão a primeira palavra do modelo é um código ("CB", "24-280"),
 * então vai o tipo: "da sua moto", "do seu caminhão".
 */
export function veiculoNaFrase(
  tipo: string | null | undefined,
  modelo: string,
): { de: string; nome: string } {
  if (tipo === "moto") return { de: "da sua", nome: "moto" };
  if (tipo === "caminhao") return { de: "do seu", nome: "caminhão" };
  return { de: "do seu", nome: modelo.trim().split(" ")[0] };
}

/** ABC1D23 ou ABC1234, em maiúsculas e sem traço. */
export function formatarPlaca(texto: string | null | undefined): string {
  return (texto ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
}

export function numeroDaCotacao(numero: number): string {
  return String(numero).padStart(6, "0");
}

/** Link do WhatsApp com mensagem pronta. Número brasileiro sem o 55 ganha o 55. */
export function linkDoWhatsApp(celular: string | null | undefined, mensagem?: string): string {
  let numero = celularNacional(celular);
  if (numero.length === 10 || numero.length === 11) numero = `55${numero}`;
  const texto = mensagem ? `?text=${encodeURIComponent(mensagem)}` : "";
  return `https://wa.me/${numero}${texto}`;
}

/** "Citroën C3" → "citroen-c3": pra criar o id de um cadastro novo. */
export function slug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

export const NOMES_DAS_UFS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
  MG: "Minas Gerais", MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará",
  PB: "Paraíba", PE: "Pernambuco", PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul",
  SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo", TO: "Tocantins",
};
