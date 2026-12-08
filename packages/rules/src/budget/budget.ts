import { averageOf } from "../dice/dice.js";
import type { Ruleset } from "../ruleset/schema.js";

export interface TechniqueDraft {
  /** Rank da técnica (chave do ruleset). */
  readonly rank: string;
  /** Dano por uso, ex.: "3d8". Omitido para técnicas sem dano. */
  readonly damage?: string;
  readonly cost: number;
  /** Alvos em área contam 1,5× no dano esperado. */
  readonly area?: boolean;
  /** Turnos de recarga: cada um reduz o peso do dano em 10% (mínimo 50%). */
  readonly cooldown?: number;
}

export type BudgetVerdict = "abaixo" | "dentro" | "acima" | "sem-referencia";

export interface BudgetReport {
  readonly verdict: BudgetVerdict;
  /** Valor da técnica dividido pelo da referência do rank (1 = exatamente na curva). */
  readonly ratio: number;
  readonly expected: { readonly damage: number; readonly cost: number };
  readonly reference?: { readonly damage: number; readonly cost: number };
}

/** Margem de tolerância em torno da curva (±15%). */
const TOLERANCE = 0.15;

/**
 * Compara uma técnica com a tabela de orçamento do rank: dano esperado por ponto de energia,
 * ajustado por área e recarga. O mestre pode aprovar fora da curva, mas vê o aviso.
 */
export function assessTechnique(ruleset: Ruleset, draft: TechniqueDraft): BudgetReport {
  const damage = draft.damage ? averageOf(draft.damage) : 0;
  const expected = { damage, cost: draft.cost };
  const budget = ruleset.techniqueBudget[draft.rank];
  if (!budget || !draft.damage) return { verdict: "sem-referencia", ratio: 1, expected };

  const reference = { damage: averageOf(budget.dice), cost: budget.cost };
  const areaFactor = draft.area ? 1.5 : 1;
  const cooldownFactor = Math.max(0.5, 1 - 0.1 * (draft.cooldown ?? 0));
  const value = (damage * areaFactor * cooldownFactor) / Math.max(draft.cost, 1);
  const referenceValue = reference.damage / reference.cost;
  const ratio = value / referenceValue;

  const verdict: BudgetVerdict =
    ratio > 1 + TOLERANCE ? "acima" : ratio < 1 - TOLERANCE ? "abaixo" : "dentro";
  return { verdict, ratio, expected, reference };
}
