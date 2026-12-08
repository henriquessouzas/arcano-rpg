import { describe, expect, it } from "vitest";
import { rulesetArcano } from "../../rulesets/arcano";
import { rulesetSchema } from "../ruleset/schema";
import { validateCharacter } from "../sheet/sheet";
import { castCost, learningInfo, ranksAbove, techniqueIssues } from "./checks";
import type { TechniqueInput } from "./schema";

const ruleset = rulesetSchema.parse(rulesetArcano);
const owner = { rank: "intermediario", affinities: ["elemental", "vital"] };
const base: TechniqueInput = {
  id: "t1",
  name: "Punho de Brasa",
  rank: "intermediario",
  energy: "elemental",
  damage: "3d8",
  cost: 20,
  cooldown: 1,
};
const codes = (patch: Partial<TechniqueInput>, who = owner) =>
  techniqueIssues(ruleset, { ...base, ...patch }, who).map((i) => `${i.severity}:${i.code}`);

describe("técnicas do personagem", () => {
  it("técnica comum não tem problemas", () => {
    expect(codes({})).toEqual([]);
  });

  it("um rank acima avisa do custo dobrado; dois ranks acima só como teoria", () => {
    expect(codes({ rank: "avancado", damage: "5d8", cost: 35, cooldown: 2 })).toEqual([
      "aviso:tecnica-acima-do-rank",
    ]);
    expect(castCost(ruleset, { ...base, rank: "avancado", cost: 35 }, owner.rank)).toBe(70);
    expect(codes({ rank: "santo", damage: "7d8", cost: 55, cooldown: 3 })).toContain(
      "erro:tecnica-acima-do-rank",
    );
    expect(
      codes({ rank: "santo", damage: "7d8", cost: 55, cooldown: 3, status: "teoria" }),
    ).toEqual([]);
    expect(ranksAbove(ruleset, { ...base, rank: "santo" }, "intermediario")).toBe(2);
  });

  it("síntese pede as duas afinidades e avisa quando a combinação é instável ou neutra", () => {
    expect(codes({ synthesisWith: "vital" })).toEqual([]);
    expect(codes({ synthesisWith: "arcana" })).toContain("erro:sintese-sem-afinidade");
    expect(codes({ synthesisWith: "elemental" })).toContain("erro:sintese-mesma-energia");
    const morrigan = { rank: "intermediario", affinities: ["divina", "elemental"] };
    expect(codes({ synthesisWith: "divina" }, morrigan)).toContain("aviso:sintese-instavel");
    const lyra = { rank: "intermediario", affinities: ["arcana", "vital"] };
    expect(codes({ energy: "arcana", synthesisWith: "vital" }, lyra)).toContain(
      "aviso:sintese-neutra",
    );
  });

  it("condição sem teste de resistência é erro", () => {
    expect(codes({ conditions: ["preso"], damage: "2d8" })).toContain("erro:condicao-sem-teste");
    expect(codes({ conditions: ["preso"], damage: "2d8", save: "FOR" })).toEqual([]);
  });

  it("avisa quando passa da curva", () => {
    expect(codes({ damage: "6d8" })).toEqual(["aviso:tecnica-acima-da-curva"]);
  });

  it("aprender: técnica própria tem CD maior e outra afinidade pede mais progressos", () => {
    expect(learningInfo(ruleset, base, owner.affinities)).toEqual({
      dc: 18,
      progressNeeded: 3,
      sameAffinity: true,
    });
    expect(
      learningInfo(ruleset, { ...base, energy: "arcana", custom: false }, owner.affinities),
    ).toEqual({
      dc: 15,
      progressNeeded: 5,
      sameAffinity: false,
    });
  });

  it("a ficha acusa Supremas demais", () => {
    const issues = validateCharacter(ruleset, {
      rank: "intermediario",
      affinities: ["elemental"],
      techniques: [
        { ...base, id: "a", supreme: true, damage: "6d8", cost: 60 },
        { ...base, id: "b", supreme: true, damage: "6d8", cost: 60 },
      ],
    });
    expect(issues.map((i) => i.code)).toContain("supremas-demais");
  });
});
