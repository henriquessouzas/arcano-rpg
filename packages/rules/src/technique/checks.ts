import type { Ruleset } from "../ruleset/schema";
import type { Issue } from "../sheet/sheet";
import { assessTechnique, withTechniqueDefaults } from "./budget";
import type { TechniqueInput } from "./schema";

/** O personagem que conhece a técnica, visto só pelo que importa a ela. */
export interface TechniqueOwner {
  readonly rank: string;
  readonly affinities: readonly string[];
}

/** Estrelas entre duas energias, em qualquer sentido em que o ruleset declarou. */
export function energyStars(ruleset: Ruleset, a: string, b: string): number | undefined {
  if (a === b) return 5;
  return ruleset.compatibility[a]?.[b] ?? ruleset.compatibility[b]?.[a];
}

const rankIndex = (ruleset: Ruleset, key: string) => ruleset.ranks.findIndex((r) => r.key === key);

/** Quantos ranks a técnica está acima do personagem (0 quando está no rank ou abaixo). */
export function ranksAbove(ruleset: Ruleset, technique: TechniqueInput, ownerRank: string): number {
  const t = rankIndex(ruleset, technique.rank);
  const o = rankIndex(ruleset, ownerRank);
  return t < 0 || o < 0 ? 0 : Math.max(0, t - o);
}

export interface LearningInfo {
  /** CD do teste de aprendizado, ou undefined se o ruleset não define para o rank. */
  readonly dc?: number;
  readonly progressNeeded: number;
  /** Afinidade do personagem com a energia da técnica. */
  readonly sameAffinity: boolean;
}

/** Como se aprende esta técnica: CD (técnica própria é mais difícil) e progressos. */
export function learningInfo(
  ruleset: Ruleset,
  technique: TechniqueInput,
  affinities: readonly string[],
): LearningInfo {
  const t = withTechniqueDefaults(technique);
  const rules = ruleset.techniqueRules.learning;
  const base = rules.dc[t.rank];
  const sameAffinity = affinities.includes(t.energy);
  return {
    ...(base === undefined ? {} : { dc: base + (t.custom ? rules.customDcBonus : 0) }),
    progressNeeded: sameAffinity ? rules.progress : rules.progressOtherAffinity,
    sameAffinity,
  };
}

/** Custo para conjurar, já com a regra de conjuração acima do rank. */
export function castCost(ruleset: Ruleset, technique: TechniqueInput, ownerRank: string): number {
  const t = withTechniqueDefaults(technique);
  return ranksAbove(ruleset, t, ownerRank) > 0
    ? Math.ceil(t.cost * ruleset.techniqueRules.aboveRank.costMultiplier)
    : t.cost;
}

/**
 * Problemas de uma técnica para um personagem. `path` aponta para `techniques.<i>`
 * quando o índice é informado, para a tela levar o jogador até ela.
 */
export function techniqueIssues(
  ruleset: Ruleset,
  technique: TechniqueInput,
  owner: TechniqueOwner,
  index?: number,
): Issue[] {
  const t = withTechniqueDefaults(technique);
  const issues: Issue[] = [];
  const where = index === undefined ? "techniques" : `techniques.${index}`;
  const label = `"${t.name || "Sem nome"}"`;
  const error = (code: string, message: string) =>
    issues.push({ severity: "erro", code, message, path: where });
  const warn = (code: string, message: string) =>
    issues.push({ severity: "aviso", code, message, path: where });

  const rules = ruleset.techniqueRules;
  const energies = new Map(ruleset.energies.map((e) => [e.key, e.name]));
  const attributes = new Set(ruleset.attributes.map((a) => a.key));

  if (rankIndex(ruleset, t.rank) < 0) error("tecnica-rank", `${label}: rank desconhecido`);
  if (!energies.has(t.energy)) error("tecnica-energia", `${label}: energia desconhecida`);

  if (t.synthesisWith) {
    const stars = energyStars(ruleset, t.energy, t.synthesisWith);
    if (!energies.has(t.synthesisWith)) {
      error("tecnica-energia", `${label}: energia da síntese desconhecida`);
    } else if (t.synthesisWith === t.energy) {
      error("sintese-mesma-energia", `${label}: a síntese precisa de duas energias diferentes`);
    } else if (
      !owner.affinities.includes(t.energy) ||
      !owner.affinities.includes(t.synthesisWith)
    ) {
      error("sintese-sem-afinidade", `${label}: síntese exige afinidade com as duas energias`);
    } else if (stars !== undefined && stars < rules.synthesis.neutralStars) {
      const dc = rules.synthesis.unstableDc[String(stars)];
      warn(
        "sintese-instavel",
        `${label}: ${energies.get(t.energy)} e ${energies.get(t.synthesisWith)} são instáveis (${stars}★)` +
          (dc ? `; usar pede teste de Controle CD ${dc}` : ""),
      );
    } else if (stars !== undefined && stars < rules.synthesis.minStars) {
      warn(
        "sintese-neutra",
        `${label}: combinação neutra (${stars}★); síntese só com um traço especial aprovado pelo mestre`,
      );
    }
  }

  const above = ranksAbove(ruleset, t, owner.rank);
  if (above > rules.aboveRank.maxRanks && t.status !== "teoria") {
    error(
      "tecnica-acima-do-rank",
      `${label} está ${above} ranks acima do personagem: só pode ficar como Teoria`,
    );
  } else if (above > 0 && t.status !== "teoria") {
    warn(
      "tecnica-acima-do-rank",
      `${label} está acima do rank: conjurar custa ${castCost(ruleset, t, owner.rank)} e tem risco (${rules.aboveRank.risk})`,
    );
  }

  if (t.conditions.length > 0 && !t.save) {
    error("condicao-sem-teste", `${label}: condições pedem um teste de resistência do alvo`);
  }
  for (const attr of [t.save, t.attribute]) {
    if (attr && !attributes.has(attr))
      error("tecnica-atributo", `${label}: atributo desconhecido "${attr}"`);
  }
  if (t.damageOverTime && t.damageOverTimeTurns > rules.adjustments.damageOverTimeTurns) {
    error(
      "dano-continuo-longo",
      `${label}: dano contínuo dura no máximo ${rules.adjustments.damageOverTimeTurns} turnos`,
    );
  }

  const stars = t.synthesisWith ? energyStars(ruleset, t.energy, t.synthesisWith) : undefined;
  const report = assessTechnique(ruleset, t, stars === undefined ? {} : { stars });
  if (report.verdict === "acima") {
    warn(
      "tecnica-acima-da-curva",
      `${label} está acima da curva (${Math.round(report.ratio * 100)}%): o mestre decide`,
    );
  }
  return issues;
}

/** Problemas do conjunto de técnicas: além de cada uma, o limite de Supremas. */
export function techniqueSetIssues(
  ruleset: Ruleset,
  techniques: readonly TechniqueInput[],
  owner: TechniqueOwner,
): Issue[] {
  const issues = techniques.flatMap((t, i) => techniqueIssues(ruleset, t, owner, i));
  const supreme = techniques.filter((t) => t.supreme).length;
  const max = ruleset.techniqueRules.supreme.perCharacter;
  if (supreme > max) {
    issues.push({
      severity: "erro",
      code: "supremas-demais",
      message: `No máximo ${max} Técnica${max === 1 ? "" : "s"} Suprema${max === 1 ? "" : "s"} por personagem`,
      path: "techniques",
    });
  }
  const ids = new Set<string>();
  for (const t of techniques) {
    if (ids.has(t.id))
      issues.push({
        severity: "erro",
        code: "tecnica-repetida",
        message: "Técnica repetida",
        path: "techniques",
      });
    ids.add(t.id);
  }
  return issues;
}
