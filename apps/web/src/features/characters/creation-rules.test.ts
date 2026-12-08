import { parseRuleset, type Ruleset } from "@arcano/rules";
import { rulesetArcano } from "@arcano/rules/rulesets/arcano";
import { describe, expect, it } from "vitest";
import {
  allowedEnergies,
  allowedRanks,
  creationIssues,
  creationRulesSchema,
  parseCreationRules,
  STANDALONE_RULES,
} from "./creation-rules";

const parsed = parseRuleset(rulesetArcano);
if (!parsed.ok) throw new Error("ruleset inválido");
const arcano: Ruleset = parsed.ruleset;

describe("limites de criação", () => {
  it("padrão da mesa e personagem livre criam só no primeiro rank", () => {
    expect(allowedRanks(parseCreationRules({}), arcano).map((r) => r.key)).toEqual(["iniciante"]);
    expect(allowedRanks(STANDALONE_RULES, arcano).map((r) => r.key)).toEqual(["iniciante"]);
    expect(STANDALONE_RULES.customTechniques).toBe(false);
  });

  it("liberdade total aceita qualquer rank e energia", () => {
    const livre = creationRulesSchema.parse({ mode: "livre", energies: ["arcana"] });
    expect(allowedRanks(livre, arcano)).toHaveLength(8);
    expect(allowedEnergies(livre, arcano)).toHaveLength(5);
    expect(creationIssues(livre, arcano, { rank: "rei", affinities: ["eterea"] })).toEqual([]);
  });

  it("restrito aponta rank e energia fora da mesa", () => {
    const rules = creationRulesSchema.parse({
      startingRanks: ["intermediario"],
      energies: ["arcana", "vital"],
    });
    const issues = creationIssues(rules, arcano, { rank: "rei", affinities: ["arcana", "eterea"] });
    expect(issues.map((i) => i.code)).toEqual(["rank-fora-da-mesa", "energia-fora-da-mesa"]);
    expect(issues[0]!.message).toContain("Intermediário");
  });

  it("JSON inválido vira o padrão; chaves que sumiram das regras são ignoradas", () => {
    expect(parseCreationRules({ mode: "caos" }).mode).toBe("restrito");
    const rules = creationRulesSchema.parse({ startingRanks: ["naoExiste"] });
    expect(allowedRanks(rules, arcano).map((r) => r.key)).toEqual(["iniciante"]);
  });
});
