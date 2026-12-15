import { describe, expect, it } from "vitest";
import { centavosParaCampo, formatarReais, reaisParaCentavos } from "./formato";

describe("dinheiro na tela", () => {
  it("formata centavos em reais sem deixar o R$ quebrar de linha", () => {
    expect(formatarReais(32905)).toBe("R$ 329,05");
    expect(formatarReais(15000000)).toBe("R$ 150.000,00");
    expect(formatarReais(5)).toBe("R$ 0,05");
    expect(formatarReais(null)).toBe("—");
  });

  it("no campo de digitação vai só o número", () => {
    expect(centavosParaCampo(24999)).toBe("249,99");
    expect(centavosParaCampo(7782900)).toBe("77.829,00");
    expect(centavosParaCampo(null)).toBe("");
  });

  it("lê o que o vendedor digita, de qualquer jeito, sem perder centavo", () => {
    expect(reaisParaCentavos("77.829,00")).toBe(7782900);
    expect(reaisParaCentavos("R$ 1.234,56")).toBe(123456);
    expect(reaisParaCentavos(formatarReais(123456))).toBe(123456);
    expect(reaisParaCentavos("1234,5")).toBe(123450);
    expect(reaisParaCentavos("1234.56")).toBe(123456);
    expect(reaisParaCentavos("1234")).toBe(123400);
    expect(reaisParaCentavos("0,29")).toBe(29);
    expect(reaisParaCentavos("")).toBeNull();
    expect(reaisParaCentavos("abc")).toBeNull();
  });
});
