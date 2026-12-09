import { describe, expect, it } from "vitest";
import { computeSheet, parseRuleset } from "../index";
import { rulesetArcano } from "../../rulesets/arcano";

const parsed = parseRuleset(rulesetArcano);

describe("ruleset Arcano", () => {
  it("é válido", () => {
    expect(parsed.ok ? [] : parsed.errors).toEqual([]);
  });

  it("tem os 8 ranks do Manual, em ordem", () => {
    if (!parsed.ok) throw new Error("ruleset inválido");
    expect(parsed.ruleset.ranks.map((r) => r.name)).toEqual([
      "Iniciante",
      "Intermediário",
      "Avançado",
      "Santo",
      "Rei",
      "Imperador",
      "Semi-transcendente",
      "Transcendente",
    ]);
  });

  it("PV e energia batem com a tabela: CON 35 Intermediário dá 130 PV", () => {
    if (!parsed.ok) throw new Error("ruleset inválido");
    const sheet = computeSheet(parsed.ruleset, {
      rank: "intermediario",
      attributes: { base: { CON: 35, PER: 40 } },
      affinities: ["elemental"],
    });
    expect(sheet.derived.pv).toBe(130);
    expect(sheet.energies).toEqual([{ key: "elemental", name: "Elemental", pool: 120 }]);
  });
});
