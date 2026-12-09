import { describe, expect, it } from "vitest";
import { rulesetExemplo } from "../../examples/exemplo";
import { parseRuleset } from "./schema";

describe("parseRuleset", () => {
  it("aceita o ruleset de exemplo", () => {
    const result = parseRuleset(rulesetExemplo);
    expect(result.ok).toBe(true);
  });

  it("aponta fórmula inválida", () => {
    const result = parseRuleset({ ...rulesetExemplo, derived: { pv: "40 + * CON" } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.path).toBe("derived.pv");
  });

  it("aponta referências quebradas entre partes do ruleset", () => {
    const result = parseRuleset({
      ...rulesetExemplo,
      energies: [{ key: "mana", name: "Mana", keyAttribute: "XYZ" }],
      techniqueBudget: { lenda: { dice: "2d8", cost: 10 } },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const messages = result.errors.map((e) => e.message).join(" | ");
      expect(messages).toContain('Atributo-chave desconhecido "XYZ"');
      expect(messages).toContain('Energia desconhecida "ki"');
      expect(messages).toContain('Rank desconhecido "lenda"');
    }
  });

  it("aponta chaves repetidas", () => {
    const result = parseRuleset({
      ...rulesetExemplo,
      attributes: [...rulesetExemplo.attributes, { key: "FOR", name: "Força de novo" }],
    });
    expect(result.ok).toBe(false);
  });

  it("completa as regras de técnica com os padrões quando faltam", () => {
    const result = parseRuleset(rulesetExemplo);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ruleset.techniqueRules.adjustments.areaCostMultiplier).toBe(1.5);
    expect(result.ruleset.techniqueRules.learning.progress).toBe(3);
  });

  it("aponta CD de aprendizado em rank que não existe", () => {
    const result = parseRuleset({
      ...rulesetExemplo,
      techniqueRules: { learning: { dc: { inexistente: 12 } } },
    });
    expect(result.ok).toBe(false);
  });
});
