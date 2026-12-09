import { compileFormula, type FormulaEnv } from "../formula/formula";
import type { Rank, Ruleset } from "../ruleset/schema";
import { characterChoicesSchema, type CharacterChoicesInput } from "./choices";
import { techniqueSetIssues } from "../technique/checks";

export interface AttributeValue {
  readonly key: string;
  readonly name: string;
  readonly value: number;
  readonly bonus: number;
  /** Abaixo do mínimo do ruleset (ex.: dá desvantagem). */
  readonly low: boolean;
}

export interface Sheet {
  readonly rank: Rank;
  readonly attributes: Readonly<Record<string, AttributeValue>>;
  readonly derived: Readonly<Record<string, number>>;
  readonly energies: readonly { key: string; name: string; pool: number }[];
  readonly skills: readonly { key: string; name: string; mastery: string; bonus: number }[];
  readonly points: {
    readonly creation: { readonly spent: number; readonly available: number };
    readonly progression: { readonly spent: number; readonly available: number };
    readonly racial: { readonly spent: number; readonly max: number };
  };
}

export type IssueSeverity = "erro" | "aviso";

export interface Issue {
  readonly severity: IssueSeverity;
  readonly code: string;
  readonly message: string;
  readonly path?: string;
}

const sum = (record: Readonly<Record<string, number>>) =>
  Object.values(record).reduce((a, b) => a + b, 0);

/** Estrelas de compatibilidade entre duas energias (a mesma energia vale 5). */
export function compatibilityStars(ruleset: Ruleset, a: string, b: string): number | undefined {
  if (a === b) return 5;
  return ruleset.compatibility[a]?.[b] ?? ruleset.compatibility[b]?.[a];
}

function rankIndex(ruleset: Ruleset, key: string): number {
  const i = ruleset.ranks.findIndex((r) => r.key === key);
  return i === -1 ? 0 : i;
}

/**
 * Calcula a ficha a partir das escolhas. Nunca lança por causa de escolhas inválidas:
 * chaves desconhecidas são ignoradas aqui e apontadas por `validateCharacter`.
 */
export function computeSheet(ruleset: Ruleset, input: CharacterChoicesInput): Sheet {
  const choices = characterChoicesSchema.parse(input);
  const rIndex = rankIndex(ruleset, choices.rank);
  const rank = ruleset.ranks[rIndex]!;
  const bonusFormula = compileFormula(ruleset.bonus);
  const bonusOf = (value: number) => bonusFormula.evaluate({ vars: { value } });

  const attributes: Record<string, AttributeValue> = {};
  const vars: Record<string, number> = {
    "rank.pvBonus": rank.pvBonus,
    "rank.energyBonus": rank.energyBonus,
    armor: choices.armor,
  };
  for (const attr of ruleset.attributes) {
    const { base, racial, progression } = choices.attributes;
    const value = (base[attr.key] ?? 0) + (racial[attr.key] ?? 0) + (progression[attr.key] ?? 0);
    const low = ruleset.lowAttribute ? value < ruleset.lowAttribute.below : false;
    attributes[attr.key] = { key: attr.key, name: attr.name, value, bonus: bonusOf(value), low };
    vars[attr.key] = value;
  }

  const env: FormulaEnv = {
    vars,
    functions: {
      // bonus(X) recebe o valor de X (a variável já foi resolvida pelo avaliador).
      bonus: (value: number) => bonusOf(value),
    },
  };

  const derived: Record<string, number> = {};
  for (const [key, source] of Object.entries(ruleset.derived)) {
    derived[key] = compileFormula(source).evaluate(env);
  }

  const energyFormula = compileFormula(ruleset.energyPool);
  const energies = choices.affinities.flatMap((key) => {
    const energy = ruleset.energies.find((e) => e.key === key);
    if (!energy) return [];
    const keyAttribute = attributes[energy.keyAttribute]?.value ?? 0;
    const pool = energyFormula.evaluate({ ...env, vars: { ...vars, keyAttribute } });
    return [{ key, name: energy.name, pool }];
  });

  const skills = Object.entries(choices.skills).flatMap(([key, mastery]) => {
    const skill = ruleset.skills.find((s) => s.key === key);
    const bonus = ruleset.skillMastery[mastery];
    if (!skill || bonus === undefined) return [];
    return [{ key, name: skill.name, mastery, bonus }];
  });

  const equipmentCost = choices.startingEquipment.reduce(
    (total, item) => total + (item.rarity ? (ruleset.creation.equipmentCost[item.rarity] ?? 0) : 0),
    0,
  );
  const progressionAvailable =
    ruleset.ranks.slice(1, rIndex + 1).reduce((total, r) => total + r.attributePoints, 0) +
    choices.bonusPoints;

  return {
    rank,
    attributes,
    derived,
    energies,
    skills,
    points: {
      creation: {
        spent: sum(choices.attributes.base) + equipmentCost,
        available: ruleset.creation.points,
      },
      progression: { spent: sum(choices.attributes.progression), available: progressionAvailable },
      racial: { spent: sum(choices.attributes.racial), max: ruleset.creation.racialAttributeMax },
    },
  };
}

export interface ValidateOptions {
  /**
   * "criacao" (padrão) aplica as regras de criação: limite de perícias por maestria,
   * raridades proibidas e aviso de pontos sobrando. "evolucao" é para fichas já em jogo.
   */
  readonly phase?: "criacao" | "evolucao";
}

/**
 * Confere as escolhas contra o ruleset. `erro` bloqueia o envio da ficha;
 * `aviso` só alerta o jogador e o mestre.
 */
export function validateCharacter(
  ruleset: Ruleset,
  input: CharacterChoicesInput,
  { phase = "criacao" }: ValidateOptions = {},
): Issue[] {
  const creating = phase === "criacao";
  const parsed = characterChoicesSchema.safeParse(input);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => ({
      severity: "erro" as const,
      code: "formato",
      message: i.message,
      path: i.path.join("."),
    }));
  }
  const choices = parsed.data;
  const issues: Issue[] = [];
  const error = (code: string, message: string, path?: string) =>
    issues.push({ severity: "erro", code, message, ...(path ? { path } : {}) });
  const warn = (code: string, message: string, path?: string) =>
    issues.push({ severity: "aviso", code, message, ...(path ? { path } : {}) });

  if (!ruleset.ranks.some((r) => r.key === choices.rank)) {
    error("rank-desconhecido", `Rank desconhecido "${choices.rank}"`, "rank");
  }

  const attrKeys = new Set(ruleset.attributes.map((a) => a.key));
  for (const [group, values] of Object.entries(choices.attributes)) {
    for (const [key, value] of Object.entries(values)) {
      if (!attrKeys.has(key))
        error("atributo-desconhecido", `Atributo desconhecido "${key}"`, `attributes.${group}`);
      if (value < 0)
        error("atributo-negativo", `Pontos negativos em ${key}`, `attributes.${group}.${key}`);
    }
  }

  const sheet = computeSheet(ruleset, choices);

  for (const attr of Object.values(sheet.attributes)) {
    if (attr.value > ruleset.attributeMax) {
      error(
        "atributo-acima-do-limite",
        `${attr.name} ${attr.value} passa do limite de ${ruleset.attributeMax}`,
        `attributes.${attr.key}`,
      );
    }
    if (attr.low && ruleset.lowAttribute) {
      warn(
        "atributo-baixo",
        `${attr.name} abaixo de ${ruleset.lowAttribute.below}: ${ruleset.lowAttribute.effect} nos testes`,
        `attributes.${attr.key}`,
      );
    }
  }

  const { creation, progression, racial } = sheet.points;
  if (creation.spent > creation.available) {
    error(
      "pontos-de-criacao",
      `Pontos de criação gastos (${creation.spent}, incluindo equipamento) passam de ${creation.available}`,
      "attributes.base",
    );
  } else if (creating && creation.spent < creation.available) {
    warn(
      "pontos-sobrando",
      `Ainda há ${creation.available - creation.spent} pontos de criação para distribuir`,
      "attributes.base",
    );
  }
  if (progression.spent > progression.available) {
    error(
      "pontos-de-progressao",
      `Pontos de progressão gastos (${progression.spent}) passam dos disponíveis (${progression.available})`,
      "attributes.progression",
    );
  }
  if (racial.spent > racial.max) {
    error(
      "bonus-racial",
      `Bônus racial (${racial.spent}) passa do máximo de ${racial.max}`,
      "attributes.racial",
    );
  }

  const energyKeys = new Set(ruleset.energies.map((e) => e.key));
  if (new Set(choices.affinities).size !== choices.affinities.length) {
    error("afinidade-repetida", "Afinidade escolhida mais de uma vez", "affinities");
  }
  if (choices.affinities.length > ruleset.maxAffinities) {
    error(
      "afinidades-demais",
      `No máximo ${ruleset.maxAffinities} afinidades (escolhidas: ${choices.affinities.length})`,
      "affinities",
    );
  }
  for (const key of choices.affinities) {
    if (!energyKeys.has(key))
      error("energia-desconhecida", `Energia desconhecida "${key}"`, "affinities");
  }
  for (let i = 0; i < choices.affinities.length; i++) {
    for (let j = i + 1; j < choices.affinities.length; j++) {
      const a = choices.affinities[i]!;
      const b = choices.affinities[j]!;
      const stars = compatibilityStars(ruleset, a, b);
      if (stars !== undefined && stars <= 2) {
        warn(
          "afinidades-instaveis",
          `${a} e ${b} têm compatibilidade ${stars}★: combinação instável`,
          "affinities",
        );
      }
    }
  }

  const skillKeys = new Set(ruleset.skills.map((s) => s.key));
  const perLevel: Record<string, number> = {};
  for (const [key, mastery] of Object.entries(choices.skills)) {
    if (!skillKeys.has(key))
      error("pericia-desconhecida", `Perícia desconhecida "${key}"`, "skills");
    if (!(mastery in ruleset.skillMastery)) {
      error(
        "maestria-desconhecida",
        `Nível de maestria desconhecido "${mastery}"`,
        `skills.${key}`,
      );
    }
    perLevel[mastery] = (perLevel[mastery] ?? 0) + 1;
  }
  for (const [level, count] of creating ? Object.entries(perLevel) : []) {
    const limit = ruleset.creation.skills[level];
    if (limit === undefined && level in ruleset.skillMastery) {
      error(
        "maestria-na-criacao",
        `Maestria "${level}" não pode ser escolhida na criação`,
        "skills",
      );
    } else if (limit !== undefined && count > limit) {
      error(
        "pericias-demais",
        `No máximo ${limit} perícias em "${level}" (escolhidas: ${count})`,
        "skills",
      );
    }
  }

  choices.startingEquipment.forEach((item, i) => {
    if (creating && item.rarity && ruleset.creation.forbiddenRarities.includes(item.rarity)) {
      error(
        "raridade-proibida",
        `"${item.name}" é ${item.rarity}, raridade proibida na criação`,
        `startingEquipment.${i}`,
      );
    }
  });

  issues.push(
    ...techniqueSetIssues(ruleset, choices.techniques, {
      rank: choices.rank,
      affinities: choices.affinities,
    }),
  );

  return issues;
}

/** Atalho: a ficha pode ser enviada ao mestre? */
export function canSubmit(issues: readonly Issue[]): boolean {
  return !issues.some((i) => i.severity === "erro");
}
