import { parseRuleset, type Ruleset } from "@arcano/rules";
import { rulesetExemplo } from "@arcano/rules/examples/exemplo";

/**
 * Ruleset usado pela demonstração enquanto o site não lê as regras do banco.
 * Falha cedo, no build, se o exemplo deixar de ser válido.
 */
function load(): Ruleset {
  const parsed = parseRuleset(rulesetExemplo);
  if (!parsed.ok) {
    const detail = parsed.errors.map((e) => `${e.path}: ${e.message}`).join("\n");
    throw new Error(`Ruleset de exemplo inválido:\n${detail}`);
  }
  return parsed.ruleset;
}

export const demoRuleset: Ruleset = load();
