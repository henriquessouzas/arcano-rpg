/**
 * Avaliador de fórmulas seguro (sem eval).
 *
 * Gramática:
 *   expr    := term (("+" | "-") term)*
 *   term    := unary (("*" | "/") unary)*
 *   unary   := "-" unary | primary
 *   primary := number | call | path | "(" expr ")"
 *   call    := ident "(" [expr ("," expr)*] ")"
 *   path    := ident ("." ident)*
 *
 * Variáveis e funções precisam ser declaradas no ambiente; qualquer outra coisa é erro.
 */

export type FormulaFunction = (...args: number[]) => number;

export interface FormulaEnv {
  /** Valores por nome. Caminhos com ponto ("rank.pvBonus") são procurados como chave inteira. */
  readonly vars: Readonly<Record<string, number>>;
  readonly functions?: Readonly<Record<string, FormulaFunction>>;
}

export class FormulaError extends Error {
  constructor(
    message: string,
    readonly source: string,
  ) {
    super(`${message} (em "${source}")`);
    this.name = "FormulaError";
  }
}

type Node =
  | { kind: "num"; value: number }
  | { kind: "var"; name: string }
  | { kind: "neg"; arg: Node }
  | { kind: "bin"; op: "+" | "-" | "*" | "/"; left: Node; right: Node }
  | { kind: "call"; name: string; args: Node[] };

type Token =
  | { type: "num"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "(" | ")" | "," };

const BUILTINS: Readonly<Record<string, FormulaFunction>> = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
};

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const match = /^\d*\.?\d+|^\d+/.exec(source.slice(i));
      if (!match) throw new FormulaError(`Número inválido na posição ${i}`, source);
      tokens.push({ type: "num", value: Number(match[0]) });
      i += match[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*/.exec(source.slice(i))!;
      tokens.push({ type: "ident", value: match[0] });
      i += match[0].length;
      continue;
    }
    if ("+-*/(),".includes(ch)) {
      tokens.push({ type: "op", value: ch as "+" });
      i++;
      continue;
    }
    throw new FormulaError(`Caractere inesperado "${ch}"`, source);
  }
  return tokens;
}

function parse(source: string): Node {
  const tokens = tokenize(source);
  let pos = 0;

  const peek = () => tokens[pos];
  const isOp = (value: string) => {
    const t = peek();
    return t?.type === "op" && t.value === value;
  };
  const expectOp = (value: string) => {
    if (!isOp(value)) throw new FormulaError(`Esperava "${value}"`, source);
    pos++;
  };

  function expr(): Node {
    let left = term();
    while (isOp("+") || isOp("-")) {
      const op = (tokens[pos++] as { value: "+" | "-" }).value;
      left = { kind: "bin", op, left, right: term() };
    }
    return left;
  }

  function term(): Node {
    let left = unary();
    while (isOp("*") || isOp("/")) {
      const op = (tokens[pos++] as { value: "*" | "/" }).value;
      left = { kind: "bin", op, left, right: unary() };
    }
    return left;
  }

  function unary(): Node {
    if (isOp("-")) {
      pos++;
      return { kind: "neg", arg: unary() };
    }
    return primary();
  }

  function primary(): Node {
    const t = peek();
    if (!t) throw new FormulaError("Fórmula incompleta", source);
    if (t.type === "num") {
      pos++;
      return { kind: "num", value: t.value };
    }
    if (t.type === "ident") {
      pos++;
      if (isOp("(")) {
        pos++;
        const args: Node[] = [];
        if (!isOp(")")) {
          args.push(expr());
          while (isOp(",")) {
            pos++;
            args.push(expr());
          }
        }
        expectOp(")");
        return { kind: "call", name: t.value, args };
      }
      return { kind: "var", name: t.value };
    }
    if (isOp("(")) {
      pos++;
      const inner = expr();
      expectOp(")");
      return inner;
    }
    throw new FormulaError(`Símbolo inesperado "${t.value}"`, source);
  }

  const root = expr();
  if (pos < tokens.length) throw new FormulaError("Sobrou texto no fim da fórmula", source);
  return root;
}

function evaluate(node: Node, env: FormulaEnv, source: string): number {
  switch (node.kind) {
    case "num":
      return node.value;
    case "var": {
      const value = env.vars[node.name];
      if (value === undefined)
        throw new FormulaError(`Variável desconhecida "${node.name}"`, source);
      return value;
    }
    case "neg":
      return -evaluate(node.arg, env, source);
    case "bin": {
      const l = evaluate(node.left, env, source);
      const r = evaluate(node.right, env, source);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          if (r === 0) throw new FormulaError("Divisão por zero", source);
          return l / r;
      }
    }
    // eslint-disable-next-line no-fallthrough
    case "call": {
      const fn = env.functions?.[node.name] ?? BUILTINS[node.name];
      if (!fn) throw new FormulaError(`Função desconhecida "${node.name}"`, source);
      return fn(...node.args.map((a) => evaluate(a, env, source)));
    }
  }
}

/** Uma fórmula já analisada, pronta para ser avaliada várias vezes. */
export interface CompiledFormula {
  readonly source: string;
  /** Nomes de variáveis usados (útil para validar um ruleset antes de usar). */
  readonly variables: readonly string[];
  evaluate(env: FormulaEnv): number;
}

export function compileFormula(source: string): CompiledFormula {
  const root = parse(source);
  const variables = new Set<string>();
  const collect = (node: Node): void => {
    if (node.kind === "var") variables.add(node.name);
    else if (node.kind === "neg") collect(node.arg);
    else if (node.kind === "bin") {
      collect(node.left);
      collect(node.right);
    } else if (node.kind === "call") node.args.forEach(collect);
  };
  collect(root);
  return {
    source,
    variables: [...variables],
    evaluate: (env) => evaluate(root, env, source),
  };
}

/** Atalho para avaliar uma fórmula uma única vez. */
export function evaluateFormula(source: string, env: FormulaEnv): number {
  return compileFormula(source).evaluate(env);
}
