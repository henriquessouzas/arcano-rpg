import { describe, expect, it } from "vitest";
import { rulesetArcano } from "../../rulesets/arcano";
import { rulesetSchema } from "../ruleset/schema";
import { assessTechnique } from "./budget";
import type { TechniqueInput } from "./schema";

const ruleset = rulesetSchema.parse(rulesetArcano);
const base: TechniqueInput = {
  id: "t1",
  name: "Descarga",
  rank: "intermediario",
  energy: "elemental",
  damage: "3d8",
  cost: 20,
  cooldown: 1,
};
const assess = (patch: Partial<TechniqueInput> = {}, stars?: number) =>
  assessTechnique(ruleset, { ...base, ...patch }, stars === undefined ? {} : { stars });

describe("orçamento de técnica", () => {
  it("igual à referência do rank fica dentro da curva", () => {
    const r = assess();
    expect(r.verdict).toBe("dentro");
    expect(r.ratio).toBeCloseTo(1);
    expect(r.reference).toMatchObject({ dice: 3, sides: 8, cost: 20 });
  });

  it("dano demais pelo custo fica acima; caro demais fica abaixo", () => {
    expect(assess({ damage: "5d8" }).verdict).toBe("acima");
    expect(assess({ cost: 40 }).verdict).toBe("abaixo");
  });

  it("área pode ser paga com um dado a menos ou com custo ×1,5", () => {
    expect(assess({ reach: "area", damage: "2d8" }).verdict).toBe("dentro");
    const porCusto = assess({ reach: "area", tradeoff: "custo", cost: 30 });
    expect(porCusto.reference?.cost).toBe(30);
    expect(porCusto.verdict).toBe("dentro");
  });

  it("controle, ação bônus, preparação e síntese mexem nos dados", () => {
    const r = assess({
      conditions: ["lento"],
      save: "CON",
      action: "bonus",
      preparation: true,
      synthesisWith: "vital",
    });
    // 3 − 1 (controle) − 1 (bônus) + 1 (preparação) + 1 (síntese)
    expect(r.reference?.dice).toBe(3);
    expect(r.lines.map((l) => l.text).join(" | ")).toMatch(
      /Controle.*Ação bônus.*Preparação.*Síntese/,
    );
  });

  it("síntese instável e recarga abaixo da típica encarecem", () => {
    expect(assess({ synthesisWith: "divina" }, 2).reference?.cost).toBe(25);
    expect(assess({ cooldown: 0 }).reference?.cost).toBe(25);
  });

  it("Suprema dobra os dados e triplica o custo", () => {
    const r = assess({ supreme: true, damage: "6d8", cost: 60 });
    expect(r.reference).toMatchObject({ dice: 6, cost: 60 });
    expect(r.verdict).toBe("dentro");
  });

  it("dano contínuo no máximo da regra vale o mesmo que o golpe base", () => {
    const r = assess({ damage: "", damageOverTime: "1d8+2", damageOverTimeTurns: 3 });
    expect(r.verdict).toBe("dentro");
    const dot = assess({ damage: "", damageOverTime: "3d8", damageOverTimeTurns: 3 });
    expect(dot.verdict).toBe("acima");
  });

  it("cura conta como o dano", () => {
    expect(assess({ damage: "", healing: "3d8", kind: "suporte" }).verdict).toBe("dentro");
  });

  it("sem dano nem cura, ou sem referência no rank, não julga", () => {
    expect(assess({ damage: "", kind: "utilidade" }).verdict).toBe("sem-referencia");
    expect(assess({ rank: "transcendente" }).verdict).toBe("sem-referencia");
  });

  it("dados digitados pela metade não quebram a conta", () => {
    expect(() => assess({ damage: "3d" })).not.toThrow();
  });
});
