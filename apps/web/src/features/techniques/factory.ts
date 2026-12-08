import {
  techniqueSchema,
  withTechniqueDefaults,
  type Ruleset,
  type Technique,
  type TechniqueOwner,
} from "@arcano/rules";

const makeId = () =>
  `t-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 12)}`;

/**
 * Técnica nova já na curva do rank do personagem: dados, custo e recarga da referência,
 * energia da primeira afinidade e o bônus do atributo-chave dela.
 */
export function newTechnique(ruleset: Ruleset, owner?: TechniqueOwner): Technique {
  const rank = owner?.rank ?? ruleset.ranks[0]?.key ?? "";
  const entry = ruleset.techniqueBudget[rank];
  const energyKey = owner?.affinities[0] ?? ruleset.energies[0]?.key ?? "";
  const energy = ruleset.energies.find((e) => e.key === energyKey);
  return withTechniqueDefaults({
    id: makeId(),
    name: "",
    rank,
    energy: energyKey,
    damage: entry?.dice ?? "2d8",
    attribute: energy?.keyAttribute,
    cost: entry?.cost ?? 10,
    cooldown: entry?.cooldown ?? 0,
    effect: "projetil",
  });
}

/** A técnica pode ser guardada? Devolve a primeira mensagem de problema de formato. */
export function techniqueFormatError(t: Technique): string | null {
  const parsed = techniqueSchema.safeParse(t);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Confira os campos");
}
