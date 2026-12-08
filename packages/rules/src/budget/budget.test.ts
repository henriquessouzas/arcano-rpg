import { describe, expect, it } from "vitest";
import { rulesetExemplo } from "../../examples/exemplo.js";
import { rulesetSchema } from "../ruleset/schema.js";
import { assessTechnique } from "./budget.js";

const ruleset = rulesetSchema.parse(rulesetExemplo);

describe("assessTechnique", () => {
  it("considera dentro da curva uma técnica igual à referência", () => {
    const report = assessTechnique(ruleset, { rank: "veterano", damage: "3d8", cost: 20 });
    expect(report.verdict).toBe("dentro");
    expect(report.ratio).toBeCloseTo(1);
  });

  it("aponta técnica barata demais para o dano", () => {
    expect(assessTechnique(ruleset, { rank: "novato", damage: "4d8", cost: 10 }).verdict).toBe(
      "acima",
    );
  });

  it("aponta técnica cara demais", () => {
    expect(assessTechnique(ruleset, { rank: "novato", damage: "2d8", cost: 20 }).verdict).toBe(
      "abaixo",
    );
  });

  it("pesa área e recarga", () => {
    const area = assessTechnique(ruleset, { rank: "novato", damage: "2d8", cost: 10, area: true });
    expect(area.verdict).toBe("acima");
    const areaComRecarga = assessTechnique(ruleset, {
      rank: "novato",
      damage: "2d8",
      cost: 10,
      area: true,
      cooldown: 3,
    });
    expect(areaComRecarga.ratio).toBeCloseTo(1.05);
    expect(areaComRecarga.verdict).toBe("dentro");
  });

  it("não julga técnicas sem dano ou sem referência no rank", () => {
    expect(assessTechnique(ruleset, { rank: "novato", cost: 5 }).verdict).toBe("sem-referencia");
    expect(assessTechnique(ruleset, { rank: "lenda", damage: "2d8", cost: 5 }).verdict).toBe(
      "sem-referencia",
    );
  });
});
