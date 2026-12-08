/**
 * Expressões de dados: "2d8", "1d20+5", "3d6 - 2", "2d10 + 1d6 + 4".
 */

export interface DiceTerm {
  readonly count: number;
  readonly sides: number;
  /** +1 ou -1 */
  readonly sign: 1 | -1;
}

export interface DiceExpression {
  readonly source: string;
  readonly dice: readonly DiceTerm[];
  readonly modifier: number;
}

export interface DiceRoll {
  readonly expression: DiceExpression;
  /** Resultado de cada dado, na ordem dos termos. */
  readonly rolls: readonly { readonly sides: number; readonly value: number }[];
  readonly total: number;
}

/** Fonte de aleatoriedade: devolve um número em [0, 1). Injetável para testes e rolagens no servidor. */
export type RandomSource = () => number;

export class DiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiceError";
  }
}

const TERM = /^([+-]?)\s*(?:(\d*)d(\d+)|(\d+))/i;
const MAX_DICE = 200;

export function parseDice(source: string): DiceExpression {
  let rest = source.trim();
  if (rest === "") throw new DiceError("Expressão de dados vazia");
  const dice: DiceTerm[] = [];
  let modifier = 0;
  let first = true;

  while (rest.length > 0) {
    const match = TERM.exec(rest);
    if (!match || (!first && match[1] === "")) {
      throw new DiceError(`Expressão de dados inválida: "${source}"`);
    }
    const sign = match[1] === "-" ? -1 : 1;
    if (match[3] !== undefined) {
      const count = match[2] === "" || match[2] === undefined ? 1 : Number(match[2]);
      const sides = Number(match[3]);
      if (count < 1 || sides < 2) throw new DiceError(`Dado inválido em "${source}"`);
      dice.push({ count, sides, sign });
    } else {
      modifier += sign * Number(match[4]);
    }
    rest = rest.slice(match[0].length).trim();
    first = false;
  }

  if (dice.reduce((n, d) => n + d.count, 0) > MAX_DICE) {
    throw new DiceError(`Dados demais em "${source}" (máximo ${MAX_DICE})`);
  }
  return { source, dice, modifier };
}

/** Média esperada da expressão (útil para orçamento de técnicas). */
export function averageOf(expression: DiceExpression | string): number {
  const expr = typeof expression === "string" ? parseDice(expression) : expression;
  return expr.dice.reduce((sum, d) => sum + d.sign * d.count * ((d.sides + 1) / 2), expr.modifier);
}

export function roll(
  expression: DiceExpression | string,
  random: RandomSource = Math.random,
): DiceRoll {
  const expr = typeof expression === "string" ? parseDice(expression) : expression;
  const rolls: { sides: number; value: number }[] = [];
  let total = expr.modifier;
  for (const term of expr.dice) {
    for (let i = 0; i < term.count; i++) {
      const value = 1 + Math.floor(random() * term.sides);
      rolls.push({ sides: term.sides, value });
      total += term.sign * value;
    }
  }
  return { expression: expr, rolls, total };
}

export type D20Mode = "normal" | "vantagem" | "desvantagem";

export interface D20Result {
  readonly kept: number;
  readonly rolls: readonly number[];
  readonly natural20: boolean;
  readonly natural1: boolean;
}

/** d20 com vantagem ou desvantagem (rola 2 e fica com o maior ou o menor). */
export function rollD20(mode: D20Mode = "normal", random: RandomSource = Math.random): D20Result {
  const one = () => 1 + Math.floor(random() * 20);
  const rolls = mode === "normal" ? [one()] : [one(), one()];
  const kept =
    mode === "vantagem"
      ? Math.max(...rolls)
      : mode === "desvantagem"
        ? Math.min(...rolls)
        : rolls[0]!;
  return { kept, rolls, natural20: kept === 20, natural1: kept === 1 };
}
