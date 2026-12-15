import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cotar, tetoDaCategoria } from "./cotar";
import type { Catalogo, EntradaCotacao } from "./tipos";

const dados = JSON.parse(
  readFileSync(join(process.cwd(), "dados", "dados.json"), "utf8"),
) as Catalogo & {
  tabelas: (Catalogo["tabelas"][number] & { teto_centavos: Record<string, number> })[];
  casos_de_conferencia: {
    casos: {
      id: string;
      titulo: string;
      entrada: EntradaCotacao;
      esperado: Record<string, unknown> & { planos?: Record<string, unknown>[] };
    }[];
  };
};

/** Confere que tudo o que o caso espera está no resultado, com o mesmo valor. */
function conferir(resultado: Record<string, unknown>, esperado: Record<string, unknown>) {
  for (const [chave, valor] of Object.entries(esperado)) {
    if (chave === "planos") continue;
    expect(resultado[chave], chave).toEqual(valor);
  }
}

describe("casos de conferência do dados.json", () => {
  const casos = dados.casos_de_conferencia.casos;

  it("traz os 10 casos", () => {
    expect(casos).toHaveLength(10);
  });

  for (const caso of casos) {
    it(`${caso.id} — ${caso.titulo}`, () => {
      const resultado = cotar(dados, caso.entrada) as unknown as Record<string, unknown>;
      conferir(resultado, caso.esperado);

      if (caso.esperado.planos) {
        const planos = resultado.planos as Record<string, unknown>[];
        expect(planos.map((p) => p.plano)).toEqual(caso.esperado.planos.map((p) => p.plano));
        caso.esperado.planos.forEach((esperado, i) => conferir(planos[i], esperado));
      }
    });
  }
});

describe("dados.json", () => {
  it("o teto calculado bate com o teto_centavos que vem pronto (R11)", () => {
    for (const tabela of dados.tabelas) {
      for (const [categoria, teto] of Object.entries(tabela.teto_centavos)) {
        expect(tetoDaCategoria(tabela, categoria), `${tabela.id}/${categoria}`).toBe(teto);
      }
    }
  });

  it("as faixas de cada categoria não têm buraco nem sobreposição", () => {
    for (const tabela of dados.tabelas) {
      const porCategoria = new Map<string, typeof tabela.faixas>();
      for (const f of tabela.faixas) {
        porCategoria.set(f.categoria, [...(porCategoria.get(f.categoria) ?? []), f]);
      }
      for (const faixas of porCategoria.values()) {
        const ordenadas = [...faixas].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
        for (let i = 1; i < ordenadas.length; i++) {
          expect(ordenadas[i].fipe_de_centavos).toBe(ordenadas[i - 1].fipe_ate_centavos + 1);
        }
      }
    }
  });
});
