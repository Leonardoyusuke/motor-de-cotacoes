import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cotar } from "./motor/cotar";
import type { Catalogo, CotacaoOk, EntradaCotacao } from "./motor/tipos";
import { adesaoVariaPorPlano, impressaoDaCotacao } from "./negociacoes";
import { resumoCurto, resumoDaCotacao } from "./resumos";
import type { Retrato } from "./negociacoes";

const dados = JSON.parse(
  readFileSync(join(process.cwd(), "dados", "dados.json"), "utf8"),
) as Catalogo & { casos_de_conferencia: { casos: { id: string; entrada: EntradaCotacao }[] } };

/** Um caso de conferência que cota com dois planos (carro em São Paulo). */
const base = dados.casos_de_conferencia.casos
  .map((c) => c.entrada)
  .find((e) => {
    const r = cotar(dados, e);
    return r.status === "ok" && r.planos.length === 2;
  })!;

function cotarOk(entrada: EntradaCotacao): CotacaoOk {
  const r = cotar(dados, entrada);
  if (r.status !== "ok") throw new Error(`esperava cotação ok, veio ${r.status}`);
  return r;
}

describe("impressão da cotação (o que o vendedor viu é o que se grava)", () => {
  const limpa: EntradaCotacao = { ...base, plano: null, cupom_pct: null, adicionais: {}, adesoes: {} };
  const visto = cotarOk(limpa);
  const impressao = impressaoDaCotacao(visto, limpa.data);

  it("é a mesma para o mesmo resultado", () => {
    expect(impressaoDaCotacao(cotarOk(limpa), limpa.data)).toBe(impressao);
  });

  it("muda quando o valor FIPE cai em outra faixa", () => {
    const outra = cotarOk({ ...limpa, valor_fipe_centavos: visto.faixa[1] + 1 });
    expect(impressaoDaCotacao(outra, limpa.data)).not.toBe(impressao);
  });

  it("muda com cupom, com plano escolhido e com adesão combinada", () => {
    const plano = visto.planos[0].plano;
    expect(impressaoDaCotacao(cotarOk({ ...limpa, cupom_pct: 5 }), limpa.data)).not.toBe(impressao);
    expect(impressaoDaCotacao(cotarOk({ ...limpa, plano }), limpa.data)).not.toBe(impressao);
    expect(
      impressaoDaCotacao(cotarOk({ ...limpa, adesoes: { [plano]: 100 } }), limpa.data),
    ).not.toBe(impressao);
  });

  it("muda com a data, mesmo que os preços sejam iguais", () => {
    expect(impressaoDaCotacao(visto, "2026-12-01")).not.toBe(impressaoDaCotacao(visto, "2026-12-02"));
  });

  it("distingue cotação, fora da tabela e erro", () => {
    const fora = cotar(dados, { ...limpa, valor_fipe_centavos: 99_999_999_00 });
    const erro = cotar(dados, { ...limpa, data: "2020-01-01" });
    expect(fora.status).toBe("fora_da_tabela");
    expect(erro.status).toBe("erro");
    const tres = new Set([
      impressao,
      impressaoDaCotacao(fora, limpa.data),
      impressaoDaCotacao(erro, "2020-01-01"),
    ]);
    expect(tres.size).toBe(3);
  });
});

describe("adesão conforme o plano", () => {
  const limpa: EntradaCotacao = { ...base, plano: null, cupom_pct: null, adicionais: {}, adesoes: {} };
  const plano = cotarOk(limpa).planos[0].plano;

  it("sem adesão combinada, a adesão é uma só", () => {
    expect(adesaoVariaPorPlano(cotarOk(limpa))).toBe(false);
  });

  it("adesão combinada num plano, sem plano escolhido: varia por plano", () => {
    expect(adesaoVariaPorPlano(cotarOk({ ...limpa, adesoes: { [plano]: 100 } }))).toBe(true);
  });

  it("com plano escolhido vale a adesão dele", () => {
    expect(adesaoVariaPorPlano(cotarOk({ ...limpa, plano, adesoes: { [plano]: 100 } }))).toBe(false);
  });
});

describe("resumo da cotação nas listas", () => {
  const limpa: EntradaCotacao = { ...base, plano: null, cupom_pct: null, adicionais: {}, adesoes: {} };

  it("sem plano escolhido mostra a menor mensalidade", () => {
    const r = cotarOk(limpa);
    const menor = Math.min(...r.planos.map((p) => p.mensalidade_final_centavos));
    const texto = resumoDaCotacao({ resultado: r } as unknown as Retrato);
    expect(texto).toBe(resumoCurto("ok", { plano: null, centavos: menor }));
    expect(texto).toMatch(/^A partir de R\$/);
  });

  it("com plano escolhido mostra o nome e a mensalidade dele", () => {
    const r = cotarOk({ ...limpa, plano: cotarOk(limpa).planos[1].plano });
    const escolhido = r.planos.find((p) => p.selecionado)!;
    expect(resumoDaCotacao({ resultado: r } as unknown as Retrato)).toBe(
      resumoCurto("ok", { plano: escolhido.nome, centavos: escolhido.mensalidade_final_centavos }),
    );
  });

  it("fora da tabela e sem resumo", () => {
    expect(resumoCurto("fora_da_tabela", null)).toBe("Fora da tabela");
    expect(resumoCurto("ok", null)).toBeNull();
  });
});
