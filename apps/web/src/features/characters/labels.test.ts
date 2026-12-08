import { expect, it } from "vitest";
import { derivedLabel, masteryLabel } from "./labels";

it("deixa as chaves de valores derivados legíveis", () => {
  expect(derivedLabel("pv")).toBe("PV");
  expect(derivedLabel("testeDeMorte")).toBe("Teste de morte");
  expect(derivedLabel("defesa")).toBe("Defesa");
});

it("dá nome às maestrias, inclusive as criadas pelo mestre", () => {
  expect(masteryLabel("avancado")).toBe("Avançado");
  expect(masteryLabel("treinado")).toBe("Treinado");
  expect(masteryLabel("grandeMestre")).toBe("Grande mestre");
});
