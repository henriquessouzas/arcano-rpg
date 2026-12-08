import { z } from "zod";

/**
 * Uma técnica como o jogador a descreve. Tudo o que dá para calcular (orçamento,
 * CD de aprendizado, custo acima do rank) sai do motor, nunca é digitado.
 */

export const TECHNIQUE_KINDS = ["ataque", "controle", "suporte", "defesa", "utilidade"] as const;
export const TECHNIQUE_ACTIONS = ["acao", "bonus", "reacao"] as const;
export const TECHNIQUE_REACH = ["corpo", "distancia", "area"] as const;
export const AREA_SHAPES = ["circulo", "cone", "linha"] as const;
export const CONDITIONS = [
  "preso",
  "lento",
  "empurrado",
  "derrubado",
  "atordoado",
  "cego",
  "silenciado",
  "enfraquecido",
] as const;
export const TECHNIQUE_STATUSES = ["dominada", "aprendendo", "teoria"] as const;
/** Como pagar área e controle: com um dado a menos ou com custo maior. */
export const TRADEOFFS = ["dados", "custo"] as const;

const dice = z
  .string()
  .trim()
  .regex(/^\d*d\d+(\s*[+-]\s*(\d*d\d+|\d+))*$/i, { error: "Dados inválidos (ex.: 3d8+2)" });

const optionalDice = z.union([dice, z.literal("")]).optional();

export const techniqueSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1, { error: "Dê um nome à técnica." }).max(80),
  description: z.string().trim().max(2000).default(""),
  rank: z.string().min(1),
  energy: z.string().min(1),
  /** Segunda energia de uma Técnica de Síntese. */
  synthesisWith: z.string().optional(),
  kind: z.enum(TECHNIQUE_KINDS).default("ataque"),
  action: z.enum(TECHNIQUE_ACTIONS).default("acao"),
  reach: z.enum(TECHNIQUE_REACH).default("distancia"),
  /** Alcance em metros (distância) ou tamanho da área. */
  range: z.number().int().min(0).max(500).default(9),
  areaShape: z.enum(AREA_SHAPES).default("circulo"),
  /** Dano em alvo único, sem o bônus de atributo. */
  damage: optionalDice,
  /** Atributo cujo bônus soma no dano ou na cura. */
  attribute: z.string().optional(),
  /** Dano contínuo por turno e quantos turnos dura. */
  damageOverTime: optionalDice,
  damageOverTimeTurns: z.number().int().min(0).max(10).default(0),
  healing: optionalDice,
  conditions: z.array(z.enum(CONDITIONS)).default([]),
  /** Atributo do teste de resistência do alvo (obrigatório com condições). */
  save: z.string().optional(),
  /** Bônus ou redução em porcentagem que a técnica concede (preparações, defesas). */
  percent: z.number().int().min(0).max(100).default(0),
  durationTurns: z.number().int().min(0).max(100).default(0),
  /** Precisa de um turno de preparação antes de sair. */
  preparation: z.boolean().default(false),
  tradeoff: z.enum(TRADEOFFS).default("dados"),
  cost: z.number().int().min(0).max(10000),
  cooldown: z.number().int().min(0).max(20).default(0),
  /** Técnica Suprema: no máximo uma por personagem. */
  supreme: z.boolean().default(false),
  /** Criada pelo jogador (não aprendida de um grimório): aprender fica mais difícil. */
  custom: z.boolean().default(true),
  status: z.enum(TECHNIQUE_STATUSES).default("dominada"),
  progress: z.number().int().min(0).max(20).default(0),
  /** Animação: efeito do catálogo e paleta (por padrão, a da energia). */
  effect: z.string().max(40).optional(),
  palette: z.string().max(40).optional(),
});

export type Technique = z.output<typeof techniqueSchema>;
export type TechniqueInput = z.input<typeof techniqueSchema>;
export type TechniqueKind = Technique["kind"];
export type Condition = Technique["conditions"][number];
