import { parseRuleset, type Ruleset, type TechniqueInput } from "@arcano/rules";
import { rulesetArcano } from "@arcano/rules/rulesets/arcano";
import { describe, expect, it } from "vitest";
import { costText, effectText, energyText, reachText } from "./labels";

const parsed = parseRuleset(rulesetArcano);
if (!parsed.ok) throw new Error("ruleset inválido");
const arcano: Ruleset = parsed.ruleset;

const base: TechniqueInput = {
  id: "t",
  name: "Trovão",
  rank: "intermediario",
  energy: "elemental",
  cost: 20,
};

describe("textos da técnica", () => {
  it("energia com síntese", () => {
    expect(energyText(arcano, base)).toBe("Elemental");
    expect(energyText(arcano, { ...base, synthesisWith: "vital" })).toBe("Elemental + Vital (Ki)");
  });

  it("alcance", () => {
    expect(reachText({ ...base, reach: "corpo" })).toBe("Corpo a corpo");
    expect(reachText({ ...base, reach: "distancia", range: 18 })).toBe("À distância, 18 m");
    expect(reachText({ ...base, reach: "area", areaShape: "cone", range: 6 })).toBe(
      "Área: cone de 6 m",
    );
  });

  it("efeito em uma linha", () => {
    expect(
      effectText(arcano, {
        ...base,
        damage: "3d8",
        attribute: "PER",
        damageOverTime: "1d6",
        damageOverTimeTurns: 3,
        conditions: ["lento"],
        save: "CON",
      }),
    ).toBe("3d8 + bônus de PER de dano · 1d6 por turno (3 turnos) · Lento (teste de CON)");
    expect(effectText(arcano, { ...base, kind: "defesa", percent: 30, durationTurns: 2 })).toBe(
      "30% de redução de dano · dura 2 turnos",
    );
    expect(effectText(arcano, base)).toBe("Sem efeito mecânico descrito");
  });

  it("custo e recarga", () => {
    expect(costText({ ...base, cooldown: 0 })).toBe("Custo 20 · sem recarga");
    expect(costText({ ...base, cooldown: 2 })).toBe("Custo 20 · recarga 2");
  });
});
