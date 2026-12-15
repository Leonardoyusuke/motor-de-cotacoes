import type { ResultadoCotacao } from "./motor/tipos";

export interface Divergencia {
  campo: string;
  esperado: unknown;
  obtido: unknown;
}

/** Igualdade profunda, sem depender da ordem das chaves (o banco reordena o JSON). */
function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => iguais(item, b[i]));
  }
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const chaves = new Set([...Object.keys(objA), ...Object.keys(objB)]);
  return [...chaves].every((chave) => iguais(objA[chave], objB[chave]));
}

/**
 * Compara o resultado do motor com o esperado de um caso de conferência.
 * Tudo o que o caso espera precisa estar no resultado, com o mesmo valor.
 */
export function compararComEsperado(
  resultado: ResultadoCotacao,
  esperado: Record<string, unknown>,
): Divergencia[] {
  const obtido = resultado as unknown as Record<string, unknown>;
  const divergencias: Divergencia[] = [];

  for (const [campo, valor] of Object.entries(esperado)) {
    if (campo === "planos") continue;
    if (!iguais(obtido[campo], valor)) {
      divergencias.push({ campo, esperado: valor, obtido: obtido[campo] });
    }
  }

  const planosEsperados = esperado.planos as Record<string, unknown>[] | undefined;
  if (planosEsperados) {
    const planos = (obtido.planos as Record<string, unknown>[] | undefined) ?? [];
    if (!iguais(planos.map((p) => p.plano), planosEsperados.map((p) => p.plano))) {
      divergencias.push({
        campo: "planos",
        esperado: planosEsperados.map((p) => p.plano),
        obtido: planos.map((p) => p.plano),
      });
    } else {
      planosEsperados.forEach((planoEsperado, i) => {
        for (const [campo, valor] of Object.entries(planoEsperado)) {
          if (!iguais(planos[i][campo], valor)) {
            divergencias.push({
              campo: `${planoEsperado.plano}.${campo}`,
              esperado: valor,
              obtido: planos[i][campo],
            });
          }
        }
      });
    }
  }
  return divergencias;
}
