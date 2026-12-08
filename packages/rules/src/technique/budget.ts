import { averageOf, DiceError, parseDice } from "../dice/dice";
import type { Ruleset } from "../ruleset/schema";
import { techniqueSchema, type Technique, type TechniqueInput } from "./schema";

export type BudgetVerdict = "abaixo" | "dentro" | "acima" | "sem-referencia";

export interface BudgetLine {
  /** Ajuste aplicado, já em português (ex.: "Área: um dado a menos"). */
  readonly text: string;
}

export interface BudgetReference {
  /** Dados esperados depois dos ajustes (pode ser fracionário, ex.: 1,5 dado). */
  readonly dice: number;
  readonly sides: number;
  readonly cost: number;
  readonly average: number;
}

export interface BudgetReport {
  readonly verdict: BudgetVerdict;
  /** Valor da técnica dividido pelo da referência ajustada (1 = exatamente na curva). */
  readonly ratio: number;
  /** Dano (ou cura) médio que a técnica entrega, com o dano contínuo já pesado. */
  readonly average: number;
  readonly cost: number;
  readonly reference?: BudgetReference;
  readonly lines: readonly BudgetLine[];
}

const DEFAULTS = techniqueSchema.parse({ id: "-", name: "-", rank: "-", energy: "-", cost: 0 });

/** Completa o rascunho com os padrões sem rejeitar campos ainda inválidos (ex.: dados pela metade). */
export const withTechniqueDefaults = (input: TechniqueInput): Technique =>
  ({ ...DEFAULTS, ...input }) as Technique;

/** Margem de tolerância em torno da curva (±15%). */
const TOLERANCE = 0.15;

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const diceWord = (n: number) => (n === 1 ? "um dado" : `${fmt(n)} dados`);

const safeAverage = (expression: string | undefined): number => {
  if (!expression) return 0;
  try {
    return averageOf(expression);
  } catch (error) {
    if (error instanceof DiceError) return 0;
    throw error;
  }
};

/**
 * Mede a técnica contra a referência do rank, aplicando os ajustes do ruleset
 * (área, controle, ação bônus, preparação, síntese, recarga, suprema).
 * `stars` é a compatibilidade entre as energias de uma síntese, quando houver.
 */
export function assessTechnique(
  ruleset: Ruleset,
  input: TechniqueInput,
  { stars }: { stars?: number } = {},
): BudgetReport {
  const t = withTechniqueDefaults(input);
  const rules = ruleset.techniqueRules;
  const adj = rules.adjustments;
  const lines: BudgetLine[] = [];

  const dotWeight = 1 / (adj.damageOverTimeFraction * adj.damageOverTimeTurns || 1);
  const dotTurns = Math.min(t.damageOverTimeTurns, adj.damageOverTimeTurns);
  const average =
    safeAverage(t.damage) +
    safeAverage(t.healing) +
    safeAverage(t.damageOverTime) * dotTurns * dotWeight;

  const entry = ruleset.techniqueBudget[t.rank];
  if (!entry) return { verdict: "sem-referencia", ratio: 1, average, cost: t.cost, lines };

  const base = parseDice(entry.dice).dice[0];
  const sides = base?.sides ?? 8;
  let dice = base?.count ?? 1;
  let cost = entry.cost;
  const rankName = ruleset.ranks.find((r) => r.key === t.rank)?.name ?? t.rank;
  lines.push({ text: `Base de ${rankName}: ${entry.dice} por ${entry.cost}` });

  const payWithDice = t.tradeoff === "dados";
  if (t.reach === "area") {
    if (payWithDice) {
      dice -= adj.areaDice;
      lines.push({ text: `Área: ${diceWord(adj.areaDice)} a menos` });
    } else {
      cost *= adj.areaCostMultiplier;
      lines.push({ text: `Área: custo ×${fmt(adj.areaCostMultiplier)}` });
    }
  }
  if (t.conditions.length > 0) {
    if (payWithDice) {
      dice -= adj.controlDice;
      lines.push({ text: `Controle: ${diceWord(adj.controlDice)} a menos` });
    } else {
      cost += adj.controlCost;
      lines.push({ text: `Controle: custo +${fmt(adj.controlCost)}` });
    }
  }
  if (t.action !== "acao") {
    dice -= adj.bonusActionDice;
    const label = t.action === "bonus" ? "Ação bônus" : "Reação";
    lines.push({ text: `${label}: ${diceWord(adj.bonusActionDice)} a menos` });
  }
  if (t.preparation) {
    dice += adj.preparationDice;
    lines.push({ text: `Preparação de um turno: ${diceWord(adj.preparationDice)} a mais` });
  }
  if (t.synthesisWith) {
    dice += adj.synthesisDice;
    lines.push({
      text: `Síntese: ${diceWord(adj.synthesisDice)} a mais; o custo se divide entre as duas reservas`,
    });
    if (stars !== undefined && stars < rules.synthesis.neutralStars) {
      cost *= rules.synthesis.unstableCostMultiplier;
      lines.push({
        text: `Síntese instável (${stars}★): custo ×${fmt(rules.synthesis.unstableCostMultiplier)}`,
      });
    }
  }
  if (entry.cooldown !== undefined && t.cooldown < entry.cooldown) {
    cost *= adj.noCooldownCostMultiplier;
    lines.push({
      text: `Recarga menor que a típica (${entry.cooldown}): custo ×${fmt(adj.noCooldownCostMultiplier)}`,
    });
  }
  if (t.supreme) {
    dice *= rules.supreme.diceMultiplier;
    cost *= rules.supreme.costMultiplier;
    lines.push({
      text: `Suprema: dados ×${fmt(rules.supreme.diceMultiplier)}, custo ×${fmt(rules.supreme.costMultiplier)}`,
    });
  }
  if (t.damageOverTime && t.damageOverTimeTurns > 0) {
    lines.push({
      text: `Dano contínuo conta ${fmt(dotWeight)}× por turno, até ${adj.damageOverTimeTurns} turnos`,
    });
  }

  dice = Math.max(dice, 0.5);
  const reference: BudgetReference = {
    dice,
    sides,
    cost,
    average: (dice * (sides + 1)) / 2,
  };

  if (average <= 0) {
    return { verdict: "sem-referencia", ratio: 1, average, cost: t.cost, reference, lines };
  }
  const ratio = average / reference.average / (Math.max(t.cost, 1) / reference.cost);
  const verdict: BudgetVerdict =
    ratio > 1 + TOLERANCE ? "acima" : ratio < 1 - TOLERANCE ? "abaixo" : "dentro";
  return { verdict, ratio, average, cost: t.cost, reference, lines };
}
