import { z } from "zod";
import { compileFormula } from "../formula/formula.js";

const key = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]*$/, "Use letras, números e _ (começando por letra)");

const formula = z.string().superRefine((source, ctx) => {
  try {
    compileFormula(source);
  } catch (error) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: (error as Error).message });
  }
});

const dice = z.string().regex(/^\s*\d*d\d+(\s*[+-]\s*(\d*d\d+|\d+))*\s*$/i, "Dados inválidos");

const named = { key, name: z.string().min(1) };

export const rankSchema = z.object({
  ...named,
  /** Pontos de atributo recebidos ao alcançar este rank (o primeiro rank usa creation.points). */
  attributePoints: z.number().int().min(0),
  pvBonus: z.number().int(),
  energyBonus: z.number().int(),
  relics: z.number().int().min(0).optional(),
  spirits: z.number().int().min(0).optional(),
});

export const rulesetSchema = z
  .object({
    id: key,
    name: z.string().min(1),
    version: z.string().regex(/^\d+\.\d+\.\d+$/, "Versão no formato 1.2.3"),

    attributes: z.array(z.object(named)).min(1),
    attributeMax: z.number().int().positive(),
    /** Fórmula do bônus de um atributo; a variável `value` é o valor do atributo. */
    bonus: formula,
    lowAttribute: z.object({ below: z.number().int(), effect: z.string() }).optional(),

    /** Atributos derivados. Variáveis: atributos, `rank.*`, `armor`, função `bonus(X)`. */
    derived: z.record(key, formula),

    energies: z.array(z.object({ ...named, keyAttribute: key })),
    /** Reserva por afinidade. Variáveis extras: `keyAttribute`, `rank.energyBonus`. */
    energyPool: formula,
    /** Estrelas (1–5) entre pares de energias. Basta declarar um sentido. */
    compatibility: z.record(key, z.record(key, z.number().int().min(1).max(5))).default({}),
    maxAffinities: z.number().int().min(1).default(2),

    ranks: z.array(rankSchema).min(1),

    skills: z.array(z.object({ ...named, group: z.string() })).default([]),
    skillMastery: z.record(key, z.number().int()),

    creation: z.object({
      points: z.number().int().positive(),
      racialAttributeMax: z.number().int().min(0),
      /** Quantas perícias de cada nível de maestria na criação. */
      skills: z.record(key, z.number().int().min(0)),
      equipmentCost: z.record(key, z.number().int().min(0)).default({}),
      forbiddenRarities: z.array(key).default([]),
    }),

    techniqueBudget: z.record(key, z.object({ dice, cost: z.number().positive() })).default({}),

    stacking: z
      .object({
        damagePercentCap: z.number().positive(),
        damageReductionCap: z.record(key, z.number().min(0).max(100)),
      })
      .optional(),

    difficulty: z.record(key, z.number().int()).default({}),
  })
  .superRefine((r, ctx) => {
    const attrs = new Set(r.attributes.map((a) => a.key));
    const energies = new Set(r.energies.map((e) => e.key));
    const ranks = new Set(r.ranks.map((x) => x.key));

    const unique = (list: { key: string }[], path: string) => {
      const seen = new Set<string>();
      for (const item of list) {
        if (seen.has(item.key))
          ctx.addIssue({ code: "custom", path: [path], message: `Chave repetida "${item.key}"` });
        seen.add(item.key);
      }
    };
    unique(r.attributes, "attributes");
    unique(r.energies, "energies");
    unique(r.ranks, "ranks");
    unique(r.skills, "skills");

    for (const e of r.energies) {
      if (!attrs.has(e.keyAttribute))
        ctx.addIssue({
          code: "custom",
          path: ["energies", e.key],
          message: `Atributo-chave desconhecido "${e.keyAttribute}"`,
        });
    }
    for (const [a, row] of Object.entries(r.compatibility)) {
      for (const b of [a, ...Object.keys(row)]) {
        if (!energies.has(b))
          ctx.addIssue({
            code: "custom",
            path: ["compatibility", a],
            message: `Energia desconhecida "${b}"`,
          });
      }
    }
    for (const level of Object.keys(r.creation.skills)) {
      if (!(level in r.skillMastery))
        ctx.addIssue({
          code: "custom",
          path: ["creation", "skills", level],
          message: `Nível de maestria desconhecido "${level}"`,
        });
    }
    for (const rank of Object.keys(r.techniqueBudget)) {
      if (!ranks.has(rank))
        ctx.addIssue({
          code: "custom",
          path: ["techniqueBudget", rank],
          message: `Rank desconhecido "${rank}"`,
        });
    }
  });

export type Ruleset = z.output<typeof rulesetSchema>;
export type RulesetInput = z.input<typeof rulesetSchema>;
export type Rank = z.output<typeof rankSchema>;

export type ParseRulesetResult =
  { ok: true; ruleset: Ruleset } | { ok: false; errors: { path: string; message: string }[] };

/** Valida um ruleset vindo do banco ou de um arquivo, com mensagens em português. */
export function parseRuleset(input: unknown): ParseRulesetResult {
  const result = rulesetSchema.safeParse(input);
  if (result.success) return { ok: true, ruleset: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  };
}
