import { describe, expect, it } from "vitest";
import { cotar } from "./cotar";
import { dividirMeioPraCima, normalizar, somarDias } from "./normalizar";
import type { Catalogo, CotacaoOk, EntradaCotacao } from "./tipos";

/** Catálogo pequeno, inventado, só pra exercitar cada regra isolada. */
function catalogo(): Catalogo {
  const comp = {
    servicos: [{ servico: "guincho", detalhe: "500km de ida e 500km de volta" }, { servico: "colisao" }],
    adicionais: [
      { adicional: "vidros", preco_centavos: 6000 },
      { adicional: "reserva15", preco_centavos: 5000 },
      { adicional: "reserva30", preco_centavos: 9000 },
    ],
  };
  return {
    regionais: [
      { id: "sul", nome: "Sul", ufs: ["PR", "SC"] },
      { id: "norte", nome: "Norte", ufs: ["PA"] },
      { id: "vazia", nome: "Sem tabela", ufs: ["AC"] },
    ],
    bases: [
      { id: "todas", nome: "Todas", regionais: ["sul", "norte", "vazia"] },
      { id: "so-sul", nome: "Só Sul", regionais: ["sul"] },
    ],
    categorias: [
      { id: "carro", nome: "Carro", tipo_veiculo: "carro", desempate: 4 },
      { id: "importado", nome: "Importado", tipo_veiculo: "carro", desempate: 3 },
      { id: "caminhonete_especial", nome: "Caminhonete", tipo_veiculo: "carro", desempate: 1 },
      { id: "van", nome: "Van", tipo_veiculo: "carro", desempate: 2 },
      { id: "caminhao", nome: "Caminhão", tipo_veiculo: "caminhao", desempate: 1 },
      { id: "moto", nome: "Moto", tipo_veiculo: "moto", desempate: 1 },
    ],
    servicos: [
      { id: "guincho", nome: "Guincho/Reboque" },
      { id: "colisao", nome: "Colisão" },
    ],
    adicionais: [
      { id: "vidros", nome: "Vidros 75%", preco_centavos: 6000, conflita_com: [] },
      { id: "reserva15", nome: "Reserva +15", preco_centavos: 5000, conflita_com: ["reserva30"] },
      { id: "reserva30", nome: "Reserva +30", preco_centavos: 9000, conflita_com: [] },
      { id: "fora", nome: "Fora da composição", preco_centavos: 9999, conflita_com: [] },
    ],
    planos: [
      { id: "principal", nome: "Principal", ordem: 20, regionais: ["sul", "norte"], composicao: { sul: comp, norte: comp } },
      { id: "essencial", nome: "Essencial", ordem: 10, regionais: ["sul"], composicao: { sul: comp } },
    ],
    tabelas: [
      {
        id: "sul-velha", regional: "sul", nome: "Sul velha", vigente_de: "2026-01-01", vigente_ate: "2026-06-30",
        adesao_padrao_centavos: 10000, lista_de_veiculos: "lista",
        faixas: [
          { categoria: "carro", fipe_de_centavos: 0, fipe_ate_centavos: 5000000, adesao_centavos: null, participacao: { tipo: "fixa", centavos: 100000 }, cobra_rastreador: false, mensalidades: { essencial: 5000, principal: 7000 } },
        ],
      },
      {
        id: "sul-nova", regional: "sul", nome: "Sul nova", vigente_de: "2026-06-30", vigente_ate: null,
        adesao_padrao_centavos: 24999, lista_de_veiculos: "lista",
        faixas: [
          { categoria: "carro", fipe_de_centavos: 0, fipe_ate_centavos: 2500000, adesao_centavos: null, participacao: { tipo: "fixa", centavos: 150000 }, cobra_rastreador: false, mensalidades: { essencial: 8200, principal: 12192 } },
          { categoria: "carro", fipe_de_centavos: 2500001, fipe_ate_centavos: 5000000, adesao_centavos: 19900, participacao: { tipo: "percentual", bps: 700 }, cobra_rastreador: true, mensalidades: { essencial: 26467, principal: 33090 } },
          { categoria: "importado", fipe_de_centavos: 0, fipe_ate_centavos: 9000000, adesao_centavos: null, participacao: { tipo: "percentual", bps: 700 }, cobra_rastreador: false, mensalidades: { principal: 40000 } },
          { categoria: "caminhonete_especial", fipe_de_centavos: 0, fipe_ate_centavos: 9000000, adesao_centavos: null, participacao: { tipo: "percentual", bps: 700 }, cobra_rastreador: false, mensalidades: { principal: 30000 } },
          { categoria: "moto", fipe_de_centavos: 0, fipe_ate_centavos: 3000000, adesao_centavos: null, participacao: { tipo: "fixa", centavos: 120000 }, cobra_rastreador: false, mensalidades: { fantasma: 9000 } },
        ],
      },
      {
        id: "norte", regional: "norte", nome: "Norte", vigente_de: "2026-01-01", vigente_ate: null,
        adesao_padrao_centavos: 24999, lista_de_veiculos: "lista",
        faixas: [
          { categoria: "carro", fipe_de_centavos: 0, fipe_ate_centavos: 5000000, adesao_centavos: null, participacao: { tipo: "fixa", centavos: 150000 }, cobra_rastreador: false, mensalidades: { essencial: 8000, principal: 12000 } },
        ],
      },
    ],
    listas_de_veiculos: {
      lista: {
        carro: [
          { marca: "VW - VolksWagen", ano_minimo: null, familias: ["GOL", "T-CROSS"], versoes: ["Saveiro Robust 1.6"] },
          { marca: "FORD", ano_minimo: 1993, familias: ["KA"], versoes: [] },
          { marca: "CITROËN", ano_minimo: null, familias: ["C3"], versoes: [] },
        ],
        importado: [
          { marca: "VW - VolksWagen", ano_minimo: null, familias: ["GOL GTI"], versoes: [] },
        ],
        caminhonete_especial: [
          { marca: "VW - VolksWagen", ano_minimo: null, familias: ["T-CROSS", "SAVEIRO"], versoes: [] },
        ],
        van: [{ marca: "VW - VolksWagen", ano_minimo: null, familias: ["KOMBI"], versoes: [] }],
        moto: [{ marca: "HONDA", ano_minimo: null, familias: [], versoes: ["CB 500F"] }],
      },
    },
  };
}

const base: EntradaCotacao = {
  data: "2026-12-14",
  base: "todas",
  uf: "PR",
  tipo: "carro",
  marca: "VW - VolksWagen",
  modelo: "Gol City (Trend) 1.0",
  ano_modelo: 2015,
  valor_fipe_centavos: 2000000,
};

const ok = (entrada: Partial<EntradaCotacao>) => {
  const r = cotar(catalogo(), { ...base, ...entrada });
  expect(r.status, JSON.stringify(r)).toBe("ok");
  return r as CotacaoOk;
};
const codigo = (entrada: Partial<EntradaCotacao>) => {
  const r = cotar(catalogo(), { ...base, ...entrada });
  return r.status === "erro" ? r.codigo : r.status === "fora_da_tabela" ? r.motivo : "ok";
};

describe("utilitários", () => {
  it("R7: normaliza marca e modelo", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("Citroën")).toBe("CITROEN");
  });
  it("R17: meio centavo arredonda pra cima", () => {
    expect(dividirMeioPraCima(2580150 * 700, 10000)).toBe(180611); // 1.806,105 → 1.806,11
    expect(dividirMeioPraCima(26467 * 90, 100)).toBe(23820); // 238,203 → 238,20
    expect(dividirMeioPraCima(5, 10)).toBe(1);
    expect(dividirMeioPraCima(4, 10)).toBe(0);
  });
  it("R25: soma dias virando o mês e o ano", () => {
    expect(somarDias("2026-09-25", 7)).toBe("2026-10-02");
    expect(somarDias("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("regional (R1 a R3)", () => {
  it("R1: a regional sai da UF, maiúscula ou minúscula", () => {
    expect(ok({ uf: "pr" }).regional).toBe("sul");
    expect(ok({ uf: " Pa " }).regional).toBe("norte");
  });
  it("R1: UF fora de qualquer regional", () => {
    expect(codigo({ uf: "XX" })).toBe("uf_sem_regional");
  });
  it("R2: sem UF vale a regional única da base", () => {
    expect(ok({ uf: null, base: "so-sul" }).regional).toBe("sul");
    expect(ok({ uf: "", base: "so-sul" }).regional).toBe("sul");
  });
  it("R2: sem UF e base com mais de uma regional", () => {
    expect(codigo({ uf: undefined })).toBe("uf_obrigatoria");
  });
  it("R3: base precisa atender a regional e existir", () => {
    expect(codigo({ uf: "PA", base: "so-sul" })).toBe("regional_fora_da_base");
    expect(codigo({ base: "nao-existe" })).toBe("base_inexistente");
  });
});

describe("tabela (R4)", () => {
  it("as duas pontas da vigência valem e, se duas servem, vence a mais recente", () => {
    expect(ok({ data: "2026-06-29" }).tabela).toBe("sul-velha");
    expect(ok({ data: "2026-06-30" }).tabela).toBe("sul-nova");
    expect(ok({ data: "2026-01-01" }).tabela).toBe("sul-velha");
  });
  it("sem tabela vigente", () => {
    expect(codigo({ data: "2025-12-31" })).toBe("sem_tabela_vigente");
    expect(codigo({ uf: "AC" })).toBe("sem_tabela_vigente");
  });
});

describe("categoria (R5 a R9)", () => {
  it("R8: versão exata vence família", () => {
    // SAVEIRO é família de caminhonete, mas a versão exata está em carro.
    expect(ok({ modelo: "Saveiro Robust 1.6" }).categoria).toBe("carro");
    expect(ok({ modelo: "Saveiro Cross 1.6" }).categoria).toBe("caminhonete_especial");
  });
  it("R8: entre famílias vence a mais longa", () => {
    expect(ok({ modelo: "Gol GTi 2.0" }).categoria).toBe("importado");
    expect(ok({ modelo: "Gol City 1.0" }).categoria).toBe("carro");
  });
  it("R8: empate entre categorias vence o menor desempate", () => {
    expect(ok({ modelo: "T-Cross Sense 200 TSI" }).categoria).toBe("caminhonete_especial");
  });
  it("R8: fora da lista e marca fora da lista não têm plano", () => {
    expect(codigo({ modelo: "Fusca 1300" })).toBe("nao_coberto");
    expect(codigo({ marca: "BYD", modelo: "Dolphin" })).toBe("nao_coberto");
    // a busca é só na marca do veículo
    expect(codigo({ marca: "Ford", modelo: "Gol City" })).toBe("nao_coberto");
  });
  it("R7: a marca com acento casa com a sem acento", () => {
    expect(ok({ marca: "Citroen", modelo: "C3 Origine 1.5" }).categoria).toBe("carro");
  });
  it("R5: o tipo limita as categorias", () => {
    expect(codigo({ tipo: "moto" })).toBe("nao_coberto");
    expect(codigo({ tipo: "carro", marca: "Honda", modelo: "CB 500F" })).toBe("nao_coberto");
  });
  it("R9: ano mínimo da marca na categoria", () => {
    const r = cotar(catalogo(), { ...base, marca: "Ford", modelo: "Ka 1.0", ano_modelo: 1992 });
    expect(r).toMatchObject({ status: "fora_da_tabela", motivo: "ano_nao_coberto", cobre_desde: 1993, categoria: "carro" });
    expect(codigo({ marca: "Ford", modelo: "Ka 1.0", ano_modelo: 1993 })).toBe("ok");
    // sem ano informado, não confere
    expect(codigo({ marca: "Ford", modelo: "Ka 1.0", ano_modelo: null })).toBe("ok");
  });
});

describe("faixa e teto (R10 e R11)", () => {
  it("R10: as duas pontas são da faixa", () => {
    expect(ok({ valor_fipe_centavos: 2500000 }).faixa).toEqual([0, 2500000]);
    expect(ok({ valor_fipe_centavos: 2500001 }).faixa).toEqual([2500001, 5000000]);
    expect(ok({ valor_fipe_centavos: 0 }).faixa).toEqual([0, 2500000]);
  });
  it("R10: categoria sem faixa (van e caminhão)", () => {
    expect(codigo({ modelo: "Kombi Standard 1.4" })).toBe("sem_faixa");
    const r = cotar(catalogo(), { ...base, tipo: "caminhao", marca: "Qualquer", modelo: "Qualquer" });
    expect(r).toMatchObject({ status: "fora_da_tabela", motivo: "sem_faixa", categoria: "caminhao" });
  });
  it("R11: acima do teto não cota e informa o teto", () => {
    const r = cotar(catalogo(), { ...base, valor_fipe_centavos: 5000001 });
    expect(r).toMatchObject({ status: "fora_da_tabela", motivo: "acima_do_teto", teto_centavos: 5000000 });
    expect(codigo({ valor_fipe_centavos: 5000000 })).toBe("ok");
  });
});

describe("planos (R12 e R13)", () => {
  it("R12: só planos com preço na faixa e que atendem a regional, na ordem", () => {
    expect(ok({}).planos.map((p) => p.plano)).toEqual(["essencial", "principal"]);
    // essencial tem preço na faixa do Norte, mas não atende a regional
    expect(ok({ uf: "PA" }).planos.map((p) => p.plano)).toEqual(["principal"]);
  });
  it("R13: faixa sem nenhum plano", () => {
    expect(codigo({ tipo: "moto", marca: "Honda", modelo: "CB 500F" })).toBe("sem_plano_na_faixa");
  });
  it("R13: plano escolhido precisa estar entre os que apareceram", () => {
    expect(codigo({ uf: "PA", plano: "essencial" })).toBe("plano_indisponivel");
    expect(ok({ plano: "essencial" }).planos[0].selecionado).toBe(true);
  });
});

describe("adesão, participação e rastreador (R14 a R17)", () => {
  it("R14: adesão da faixa, ou a padrão da tabela", () => {
    expect(ok({}).adesao_final_centavos).toBe(24999);
    expect(ok({ valor_fipe_centavos: 3000000 }).adesao_final_centavos).toBe(19900);
  });
  it("R15 e R17: participação fixa ou percentual do valor FIPE", () => {
    expect(ok({}).participacao).toEqual({ tipo: "fixa", bps: null, valor_centavos: 150000 });
    expect(ok({ valor_fipe_centavos: 2580150 }).participacao).toEqual({ tipo: "percentual", bps: 700, valor_centavos: 180611 });
  });
  it("R16: rastreador só informa", () => {
    expect(ok({}).cobra_rastreador).toBe(false);
    expect(ok({ valor_fipe_centavos: 3000000 }).cobra_rastreador).toBe(true);
  });
});

describe("serviços e adicionais (R18 a R21)", () => {
  it("R18: serviço como texto, com o detalhe", () => {
    expect(ok({}).planos[0].servicos).toEqual(["Guincho/Reboque — 500km de ida e 500km de volta", "Colisão"]);
  });
  it("R19: adicional fora da composição é ignorado", () => {
    const p = ok({ adicionais: { essencial: ["fora", "nao_existe", "vidros"] } }).planos[0];
    expect(p.adicionais_marcados).toEqual(["vidros"]);
    expect(p.adicionais.map((a) => a.adicional)).toEqual(["vidros", "reserva15", "reserva30"]);
  });
  it("R20: adicional soma na final do plano dele, não mexe na original nem na adesão", () => {
    const r = ok({ adicionais: { essencial: ["vidros", "reserva15"] } });
    expect(r.planos[0]).toMatchObject({ mensalidade_original_centavos: 8200, adicionais_centavos: 11000, mensalidade_final_centavos: 19200, adesao_final_centavos: 24999 });
    expect(r.planos[1]).toMatchObject({ adicionais_centavos: 0, mensalidade_final_centavos: 12192 });
  });
  it("R21: adicionais que se excluem, em qualquer direção", () => {
    expect(codigo({ adicionais: { principal: ["reserva30", "reserva15"] } })).toBe("adicionais_conflitantes");
    // em planos diferentes pode
    expect(codigo({ adicionais: { principal: ["reserva30"], essencial: ["reserva15"] } })).toBe("ok");
  });
});

describe("desconto e valores combinados (R22 a R24)", () => {
  it("R22: cupom em todos os planos, já com adicionais, só na mensalidade", () => {
    const r = ok({ valor_fipe_centavos: 3000000, cupom_pct: 10, adicionais: { principal: ["vidros"] } });
    expect(r.planos[0].mensalidade_final_centavos).toBe(23820); // 264,67 × 0,9 = 238,203
    expect(r.planos[1].mensalidade_final_centavos).toBe(35181); // (330,90 + 60) × 0,9
    expect(r.planos[1].mensalidade_original_centavos).toBe(33090);
    expect(r.adesao_final_centavos).toBe(19900);
    expect(r.participacao.valor_centavos).toBe(210000);
  });
  it("R22: outro percentual é entrada inválida", () => {
    expect(codigo({ cupom_pct: 7 })).toBe("entrada_invalida");
    expect(codigo({ cupom_pct: 0 })).toBe("entrada_invalida");
    for (const pct of [5, 10, 15]) expect(codigo({ cupom_pct: pct })).toBe("ok");
  });
  it("R23: adesão combinada por plano; a da cotação é a do plano escolhido", () => {
    const r = ok({ plano: "essencial", adesoes: { essencial: 0, principal: 15000 } });
    expect(r.planos[0]).toMatchObject({ adesao_original_centavos: 24999, adesao_final_centavos: 0 });
    expect(r.planos[1]).toMatchObject({ adesao_original_centavos: 24999, adesao_final_centavos: 15000 });
    expect(r.adesao_final_centavos).toBe(0);
    // sem plano escolhido, a de tabela
    expect(ok({ adesoes: { essencial: 0 } }).adesao_final_centavos).toBe(24999);
    expect(codigo({ adesoes: { essencial: -1 } })).toBe("entrada_invalida");
  });
});

describe("validade (R25)", () => {
  it("vale até a data da cotação + 7 dias", () => {
    expect(ok({}).valida_ate).toBe("2026-12-21");
  });
});

describe("entrada inválida", () => {
  it("recusa data, tipo e valor ruins", () => {
    expect(codigo({ data: "14/12/2026" })).toBe("entrada_invalida");
    expect(codigo({ data: "2026-02-30" })).toBe("entrada_invalida");
    expect(codigo({ tipo: "barco" as never })).toBe("entrada_invalida");
    expect(codigo({ valor_fipe_centavos: -1 })).toBe("entrada_invalida");
    expect(codigo({ valor_fipe_centavos: 100.5 })).toBe("entrada_invalida");
  });

  it("nunca quebra: tipo herdado de objeto e campos de tipo trocado também são entrada inválida", () => {
    for (const tipo of ["constructor", "toString", "hasOwnProperty", "valueOf", "__proto__"]) {
      expect(codigo({ tipo: tipo as never })).toBe("entrada_invalida");
    }
    expect(codigo({ tipo: 1 as never })).toBe("entrada_invalida");
    expect(codigo({ uf: 35 as never })).toBe("entrada_invalida");
    expect(codigo({ uf: {} as never })).toBe("entrada_invalida");
    expect(codigo({ marca: 123 as never })).toBe("entrada_invalida");
    expect(codigo({ modelo: [] as never })).toBe("entrada_invalida");
    expect(codigo({ adicionais: { principal: 5 } as never })).toBe("entrada_invalida");
  });

  it("campo de texto vazio ou ausente continua valendo como antes", () => {
    // Sem estado, a base de uma regional só responde por ela (R2); aqui a base atende várias.
    expect(codigo({ uf: undefined })).toBe("uf_obrigatoria");
    expect(codigo({ uf: null as never })).toBe("uf_obrigatoria");
  });
});
