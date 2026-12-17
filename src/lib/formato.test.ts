import { describe, expect, it } from "vitest";
import {
  celularNacional,
  centavosParaCampo,
  formatarCelular,
  formatarReais,
  linkDoWhatsApp,
  reaisParaCentavos,
  veiculoNaFrase,
} from "./formato";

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

describe("celular do cliente", () => {
  it("fica só com DDD e número quando vem com o 55 do país ou o 0 da operadora", () => {
    expect(celularNacional("+55 11 98765-4321")).toBe("11987654321");
    expect(celularNacional("5511987654321")).toBe("11987654321");
    expect(celularNacional("011 98765-4321")).toBe("11987654321");
    expect(celularNacional("+55 (011) 98765-4321")).toBe("11987654321");
    expect(celularNacional("55 11 3456-7890")).toBe("1134567890");
    expect(celularNacional("(11) 98765-4321")).toBe("11987654321");
    expect(celularNacional("")).toBe("");
    expect(celularNacional(null)).toBe("");
  });

  it("não confunde o DDD 55 (interior do RS) com o código do país", () => {
    expect(celularNacional("(55) 99123-4567")).toBe("55991234567");
    expect(celularNacional("55 3221-1234")).toBe("5532211234");
    expect(celularNacional("+55 55 99123-4567")).toBe("55991234567");
  });

  it("número comprido demais continua comprido, pra o servidor recusar", () => {
    expect(celularNacional("11 98765-4321 99").length).toBeGreaterThan(11);
  });

  it("formata enquanto o vendedor digita, inclusive começando pelo +55", () => {
    expect(formatarCelular("11")).toBe("11");
    expect(formatarCelular("119876")).toBe("(11) 9876");
    expect(formatarCelular("1134567890")).toBe("(11) 3456-7890");
    expect(formatarCelular("11987654321")).toBe("(11) 98765-4321");
    expect(formatarCelular("+55 11 98765-4321")).toBe("(11) 98765-4321");
    // Digitando dígito a dígito: o campo já formatado recebe mais um número.
    let campo = "";
    for (const tecla of "5511987654321") campo = formatarCelular(campo + tecla);
    expect(campo).toBe("(11) 98765-4321");
  });

  it("o link do WhatsApp leva ao número do cliente, com o 55 uma vez só", () => {
    expect(linkDoWhatsApp(celularNacional("+55 11 98765-4321"))).toBe("https://wa.me/5511987654321");
    expect(linkDoWhatsApp("11987654321", "Olá")).toBe("https://wa.me/5511987654321?text=Ol%C3%A1");
    // Número gravado por uma versão antiga, com o 0 na frente do DDD.
    expect(linkDoWhatsApp("01134567890")).toBe("https://wa.me/551134567890");
    expect(linkDoWhatsApp("1134567890")).toBe("https://wa.me/551134567890");
    expect(linkDoWhatsApp(null)).toBe("https://wa.me/");
  });
});

describe("como a proposta chama o veículo", () => {
  it("carro vai pelo modelo; moto e caminhão vão pelo tipo", () => {
    expect(veiculoNaFrase("carro", "Creta Attitude 1.6 16V Flex Aut.")).toEqual({ de: "do seu", nome: "Creta" });
    expect(veiculoNaFrase("moto", "CB 500F")).toEqual({ de: "da sua", nome: "moto" });
    expect(veiculoNaFrase("caminhao", "24-280 Constellation")).toEqual({ de: "do seu", nome: "caminhão" });
    expect(veiculoNaFrase(null, " Onix LT")).toEqual({ de: "do seu", nome: "Onix" });
  });
});
