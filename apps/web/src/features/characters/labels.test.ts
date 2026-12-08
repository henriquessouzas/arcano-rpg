import { expect, it } from "vitest";
import { derivedLabel } from "./labels";

it("deixa as chaves de valores derivados legíveis", () => {
  expect(derivedLabel("pv")).toBe("PV");
  expect(derivedLabel("testeDeMorte")).toBe("Teste de morte");
  expect(derivedLabel("defesa")).toBe("Defesa");
});
