import { describe, expect, it } from "vitest";
import { compileFormula, evaluateFormula, FormulaError } from "./formula.js";

const env = { vars: { CON: 20, "rank.pvBonus": 20, value: 48 } };

describe("evaluateFormula", () => {
  it("respeita precedência e parênteses", () => {
    expect(evaluateFormula("2 + 3 * 4", env)).toBe(14);
    expect(evaluateFormula("(2 + 3) * 4", env)).toBe(20);
    expect(evaluateFormula("-2 * -3", env)).toBe(6);
  });

  it("lê variáveis, inclusive caminhos com ponto", () => {
    expect(evaluateFormula("40 + 2 * CON + rank.pvBonus", env)).toBe(100);
  });

  it("usa funções embutidas", () => {
    expect(evaluateFormula("floor(value / 10) - 1", env)).toBe(3);
    expect(evaluateFormula("max(1, 5, 3)", env)).toBe(5);
  });

  it("aceita funções do ambiente", () => {
    const withFn = { ...env, functions: { dobro: (x: number) => x * 2 } };
    expect(evaluateFormula("dobro(CON)", withFn)).toBe(40);
  });

  it.each([
    ["variável desconhecida", "FOR + 1"],
    ["função desconhecida", "eval(1)"],
    ["texto sobrando", "1 2"],
    ["caractere inválido", "CON; process.exit()"],
    ["parêntese aberto", "(1 + 2"],
    ["divisão por zero", "1 / 0"],
  ])("rejeita %s", (_, source) => {
    expect(() => evaluateFormula(source, env)).toThrow(FormulaError);
  });
});

describe("compileFormula", () => {
  it("lista as variáveis usadas", () => {
    const f = compileFormula("40 + 2 * CON + rank.pvBonus + floor(CON / 10)");
    expect([...f.variables].sort()).toEqual(["CON", "rank.pvBonus"]);
  });
});
