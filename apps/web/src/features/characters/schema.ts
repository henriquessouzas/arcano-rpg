import { characterChoicesSchema, type CharacterChoices } from "@arcano/rules";
import { z } from "zod";
import { appearanceSchema, parseAppearance, type Appearance } from "../appearance/model";

export const CHARACTER_STATUSES = [
  "rascunho",
  "pendente",
  "ajustes",
  "aprovado",
  "arquivado",
] as const;
export type CharacterStatus = (typeof CHARACTER_STATUSES)[number];

export const STATUS_LABEL: Readonly<Record<CharacterStatus, string>> = {
  rascunho: "Rascunho",
  pendente: "Em revisão",
  ajustes: "Ajustes pedidos",
  aprovado: "Aprovada",
  arquivado: "Arquivada",
};

/** O jogador só edita enquanto a ficha não está com o mestre (o banco reforça isso). */
export const ownerCanEdit = (status: CharacterStatus): boolean =>
  status === "rascunho" || status === "ajustes";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use no máximo ${max} caracteres.` });

/** A parte narrativa da ficha: o motor de regras não olha para ela. */
export const storySchema = z.object({
  concept: text(280).default(""),
  origin: text(120).default(""),
  backstory: text(4000).default(""),
});
export type Story = z.output<typeof storySchema>;

/** O que o assistente envia ao salvar. */
export const characterDraftSchema = z.object({
  name: text(80).min(1, { error: "Dê um nome ao personagem." }),
  story: storySchema.prefault({}),
  appearance: appearanceSchema.prefault({}),
  choices: characterChoicesSchema,
});
export type CharacterDraft = z.output<typeof characterDraftSchema>;

/**
 * No banco, `choices` guarda as escolhas de regra e, nas chaves `story` e `appearance`,
 * a parte narrativa e o visual.
 * O motor de regras ignora chaves que não conhece, então as duas convivem no mesmo JSON.
 */
export function toStoredChoices(draft: CharacterDraft): Record<string, unknown> {
  return { ...draft.choices, story: draft.story, appearance: draft.appearance };
}

const emptyStory: Story = { concept: "", origin: "", backstory: "" };

/** Lê o JSON do banco. Ficha antiga ou malformada vira escolhas vazias em vez de quebrar a página. */
export function fromStoredChoices(
  stored: unknown,
  fallbackRank: string,
): { choices: CharacterChoices; story: Story; appearance: Appearance } {
  const record = typeof stored === "object" && stored !== null ? stored : {};
  const story = storySchema.safeParse((record as { story?: unknown }).story ?? {});
  const choices = characterChoicesSchema.safeParse(record);
  return {
    story: story.success ? story.data : emptyStory,
    appearance: parseAppearance((record as { appearance?: unknown }).appearance),
    choices: choices.success ? choices.data : characterChoicesSchema.parse({ rank: fallbackRank }),
  };
}

export const REVIEW_DECISIONS = ["aprovar", "ajustes"] as const;

/** Revisão do mestre: pedir ajustes exige dizer quais. */
export const reviewSchema = z
  .object({
    decision: z.enum(REVIEW_DECISIONS, { error: "Escolha aprovar ou pedir ajustes." }),
    note: text(2000).transform((value) => value || null),
  })
  .refine((r) => r.decision === "aprovar" || r.note !== null, {
    error: "Diga ao jogador o que ajustar.",
    path: ["note"],
  });
export type Review = z.output<typeof reviewSchema>;
