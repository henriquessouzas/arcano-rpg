import type { CharacterChoicesInput, Issue, Rank, Ruleset } from "@arcano/rules";
import { z } from "zod";

/**
 * Limites de criação de personagem de uma mesa, por cima das regras.
 * "livre": liberdade total (qualquer rank inicial, qualquer energia), bom para one-shots.
 * "restrito": o mestre escolhe os ranks iniciais e as energias liberadas.
 */
export const creationRulesSchema = z.object({
  mode: z.enum(["livre", "restrito"]).default("restrito"),
  /** Ranks em que dá para criar. Vazio = só o primeiro rank. */
  startingRanks: z.array(z.string()).default([]),
  /** Energias liberadas. Vazio = todas. */
  energies: z.array(z.string()).default([]),
  /** Se o jogador pode propor técnicas próprias na criação. */
  customTechniques: z.boolean().default(true),
  /** Quantos personagens cada jogador pode ter na mesa. null = sem limite. */
  charactersPerPlayer: z.number().int().min(1).max(20).nullable().default(null),
  /** Orientação do mestre que aparece no começo da criação. */
  note: z.string().trim().max(1000).default(""),
});
export type CreationRules = z.output<typeof creationRulesSchema>;

export const DEFAULT_TABLE_RULES: CreationRules = creationRulesSchema.parse({});

/** Fora de uma mesa a criação é limitada: só o primeiro rank e sem técnicas próprias. */
export const STANDALONE_RULES: CreationRules = creationRulesSchema.parse({
  mode: "restrito",
  customTechniques: false,
});

/** Lê o JSON salvo na campanha; formato inválido vira o padrão em vez de quebrar a página. */
export function parseCreationRules(stored: unknown): CreationRules {
  const parsed = creationRulesSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : DEFAULT_TABLE_RULES;
}

export function allowedRanks(rules: CreationRules, ruleset: Ruleset): Rank[] {
  if (rules.mode === "livre") return [...ruleset.ranks];
  const chosen = ruleset.ranks.filter((r) => rules.startingRanks.includes(r.key));
  return chosen.length > 0 ? chosen : ruleset.ranks.slice(0, 1);
}

export function allowedEnergies(rules: CreationRules, ruleset: Ruleset): Ruleset["energies"] {
  if (rules.mode === "livre" || rules.energies.length === 0) return [...ruleset.energies];
  const chosen = ruleset.energies.filter((e) => rules.energies.includes(e.key));
  return chosen.length > 0 ? chosen : [...ruleset.energies];
}

/** Problemas que vêm dos limites da mesa, no mesmo formato dos do motor de regras. */
export function creationIssues(
  rules: CreationRules,
  ruleset: Ruleset,
  choices: CharacterChoicesInput,
): Issue[] {
  const issues: Issue[] = [];
  const ranks = allowedRanks(rules, ruleset);
  if (!ranks.some((r) => r.key === choices.rank)) {
    issues.push({
      severity: "erro",
      code: "rank-fora-da-mesa",
      message: `Nesta mesa a criação é em: ${ranks.map((r) => r.name).join(", ")}`,
      path: "rank",
    });
  }
  const energies = new Set(allowedEnergies(rules, ruleset).map((e) => e.key));
  for (const affinity of choices.affinities ?? []) {
    if (!energies.has(affinity)) {
      const name = ruleset.energies.find((e) => e.key === affinity)?.name ?? affinity;
      issues.push({
        severity: "erro",
        code: "energia-fora-da-mesa",
        message: `${name} não está liberada nesta mesa`,
        path: "affinities",
      });
    }
  }
  return issues;
}
