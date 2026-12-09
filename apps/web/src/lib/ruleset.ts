import { parseRuleset, type Ruleset, type RulesetInput } from "@arcano/rules";
import { rulesetArcano } from "@arcano/rules/rulesets/arcano";

/** Ponto de partida das mesas novas e regras de quem cria personagem sem mesa. */
export const ARCANO_DEFAULTS: RulesetInput = rulesetArcano;

/** Falha cedo, no build, se as regras padrão deixarem de ser válidas. */
function load(): Ruleset {
  const parsed = parseRuleset(rulesetArcano);
  if (!parsed.ok) {
    const detail = parsed.errors.map((e) => `${e.path}: ${e.message}`).join("\n");
    throw new Error(`Ruleset Arcano inválido:\n${detail}`);
  }
  return parsed.ruleset;
}

export const arcanoRuleset: Ruleset = load();
