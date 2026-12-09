import type { RulesetInput } from "@arcano/rules";

/**
 * Operações puras do editor de regras. Cada uma devolve um ruleset novo e mantém as
 * referências cruzadas em ordem (orçamento de técnicas por rank, compatibilidade
 * entre energias), para que o mestre mude quase tudo sem quebrar o resto.
 */

type Rank = RulesetInput["ranks"][number];
type Energy = RulesetInput["energies"][number];
type Attribute = RulesetInput["attributes"][number];
type Skill = NonNullable<RulesetInput["skills"]>[number];
type Budget = NonNullable<RulesetInput["techniqueBudget"]>[string];

/** Chave interna a partir de um nome: sem acento, camelCase, única e começando por letra. */
export function keyFrom(name: string, taken: Iterable<string>): string {
  const words = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  let base = words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
  if (!/^[A-Za-z]/.test(base)) base = `k${base}`;
  const used = new Set(taken);
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}${n}`;
  return key;
}

const move = <T>(list: readonly T[], index: number, delta: number): T[] => {
  const to = index + delta;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item!);
  return next;
};

const patchAt = <T>(list: readonly T[], index: number, patch: Partial<T>): T[] =>
  list.map((item, i) => (i === index ? { ...item, ...patch } : item));

// --- Ranks ---------------------------------------------------------------

export function addRank(r: RulesetInput, name = "Novo rank"): RulesetInput {
  const last = r.ranks.at(-1);
  const rank: Rank = {
    key: keyFrom(
      name,
      r.ranks.map((x) => x.key),
    ),
    name,
    attributePoints: last?.attributePoints ?? 0,
    pvBonus: last?.pvBonus ?? 0,
    energyBonus: last?.energyBonus ?? 0,
    relics: last?.relics,
    spirits: last?.spirits,
  };
  return { ...r, ranks: [...r.ranks, rank] };
}

export function updateRank(r: RulesetInput, index: number, patch: Partial<Rank>): RulesetInput {
  const { key: _ignored, ...safe } = patch;
  return { ...r, ranks: patchAt(r.ranks, index, safe) };
}

/** Remove o rank e o orçamento de técnica dele. Sempre sobra pelo menos um rank. */
export function removeRank(r: RulesetInput, index: number): RulesetInput {
  const rank = r.ranks[index];
  if (!rank || r.ranks.length <= 1) return r;
  const { [rank.key]: _gone, ...techniqueBudget } = r.techniqueBudget ?? {};
  const rules = r.techniqueRules;
  const dc = rules?.learning?.dc;
  const techniqueRules =
    rules && dc && rank.key in dc
      ? {
          ...rules,
          learning: {
            ...rules.learning,
            dc: Object.fromEntries(Object.entries(dc).filter(([key]) => key !== rank.key)),
          },
        }
      : rules;
  return {
    ...r,
    ranks: r.ranks.filter((_, i) => i !== index),
    techniqueBudget,
    ...(techniqueRules ? { techniqueRules } : {}),
  };
}

export const moveRank = (r: RulesetInput, index: number, delta: number): RulesetInput => ({
  ...r,
  ranks: move(r.ranks, index, delta),
});

/** Define (ou apaga, com null) o orçamento de técnica de um rank. */
export function setBudget(r: RulesetInput, rankKey: string, budget: Budget | null): RulesetInput {
  const { [rankKey]: _old, ...rest } = r.techniqueBudget ?? {};
  return { ...r, techniqueBudget: budget ? { ...rest, [rankKey]: budget } : rest };
}

// --- Atributos -----------------------------------------------------------

export function addAttribute(r: RulesetInput, name: string): RulesetInput {
  const key = keyFrom(
    name,
    r.attributes.map((a) => a.key),
  ).toUpperCase();
  return { ...r, attributes: [...r.attributes, { key, name }] };
}

export const updateAttribute = (r: RulesetInput, index: number, name: string): RulesetInput => ({
  ...r,
  attributes: patchAt<Attribute>(r.attributes, index, { name }),
});

/** Remove o atributo. Fórmulas que o usam passam a acusar erro na validação. */
export function removeAttribute(r: RulesetInput, index: number): RulesetInput {
  if (r.attributes.length <= 1) return r;
  return { ...r, attributes: r.attributes.filter((_, i) => i !== index) };
}

// --- Energias ------------------------------------------------------------

export function addEnergy(r: RulesetInput, name: string): RulesetInput {
  const energy: Energy = {
    key: keyFrom(
      name,
      r.energies.map((e) => e.key),
    ),
    name,
    keyAttribute: r.attributes[0]?.key ?? "",
  };
  return { ...r, energies: [...r.energies, energy] };
}

export function updateEnergy(
  r: RulesetInput,
  index: number,
  patch: Partial<Omit<Energy, "key">>,
): RulesetInput {
  return { ...r, energies: patchAt<Energy>(r.energies, index, patch) };
}

/** Remove a energia e todas as estrelas de compatibilidade ligadas a ela. */
export function removeEnergy(r: RulesetInput, index: number): RulesetInput {
  const energy = r.energies[index];
  if (!energy) return r;
  const compatibility: Record<string, Record<string, number>> = {};
  for (const [a, row] of Object.entries(r.compatibility ?? {})) {
    if (a === energy.key) continue;
    const { [energy.key]: _gone, ...rest } = row;
    if (Object.keys(rest).length > 0) compatibility[a] = rest;
  }
  return { ...r, energies: r.energies.filter((_, i) => i !== index), compatibility };
}

/** Estrelas entre duas energias (1–5), guardadas num único sentido; null apaga. */
export function setCompatibility(
  r: RulesetInput,
  a: string,
  b: string,
  stars: number | null,
): RulesetInput {
  const compatibility: Record<string, Record<string, number>> = {};
  for (const [x, row] of Object.entries(r.compatibility ?? {})) {
    const rest = { ...row };
    if (x === a) delete rest[b];
    if (x === b) delete rest[a];
    if (Object.keys(rest).length > 0) compatibility[x] = rest;
  }
  if (stars !== null && a !== b) compatibility[a] = { ...compatibility[a], [b]: stars };
  return { ...r, compatibility };
}

// --- Perícias ------------------------------------------------------------

export function addSkill(r: RulesetInput, name: string, group: string): RulesetInput {
  const skills = r.skills ?? [];
  const skill: Skill = {
    key: keyFrom(
      name,
      skills.map((s) => s.key),
    ),
    name,
    group,
  };
  return { ...r, skills: [...skills, skill] };
}

export const updateSkill = (
  r: RulesetInput,
  index: number,
  patch: Partial<Omit<Skill, "key">>,
): RulesetInput => ({ ...r, skills: patchAt<Skill>(r.skills ?? [], index, patch) });

export const removeSkill = (r: RulesetInput, index: number): RulesetInput => ({
  ...r,
  skills: (r.skills ?? []).filter((_, i) => i !== index),
});
