/**
 * R7 — normalização de marca e modelo: tira acento, passa pra maiúscula e
 * apaga tudo que não for letra ou número.
 * "VW - VolksWagen" → "VWVOLKSWAGEN"; "Toro Freedom 2.0 16V" → "TOROFREEDOM2016V".
 */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * R17 — divisão inteira com meio centavo pra cima.
 * Trabalha só com inteiros pra não depender de ponto flutuante.
 */
export function dividirMeioPraCima(numerador: number, divisor: number): number {
  return Math.floor((2 * numerador + divisor) / (2 * divisor));
}

/** Soma dias a uma data AAAA-MM-DD, sem fuso horário no caminho. */
export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return d.toISOString().slice(0, 10);
}

/** Confere se a string é uma data AAAA-MM-DD que existe no calendário. */
export function dataValida(data: unknown): data is string {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
  );
}
