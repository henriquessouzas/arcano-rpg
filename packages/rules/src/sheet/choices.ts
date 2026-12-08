import { z } from "zod";
import { techniqueSchema } from "../technique/schema";

const points = z.record(z.string(), z.number().int());

/**
 * O que o jogador escolhe. A ficha guarda só isto; todo o resto é calculado.
 */
export const characterChoicesSchema = z.object({
  rank: z.string(),
  attributes: z
    .object({
      /** Pontos distribuídos na criação. */
      base: points.default({}),
      /** Bônus racial combinado com o mestre. */
      racial: points.default({}),
      /** Pontos ganhos depois da criação (ranks e marcos). */
      progression: points.default({}),
    })
    .prefault({}),
  /** Pontos extras concedidos pelo mestre (marcos), além dos que vêm dos ranks. */
  bonusPoints: z.number().int().min(0).default(0),
  affinities: z.array(z.string()).default([]),
  /** Perícia → nível de maestria (ex.: "treinado"). */
  skills: z.record(z.string(), z.string()).default({}),
  /** Itens iniciais; os de raridade alta custam pontos de atributo. */
  startingEquipment: z
    .array(z.object({ name: z.string().min(1), rarity: z.string().optional() }))
    .default([]),
  armor: z.number().int().default(0),
  /** Técnicas que o personagem domina, está aprendendo ou estuda como teoria. */
  techniques: z.array(techniqueSchema).max(60).default([]),
});

export type CharacterChoices = z.output<typeof characterChoicesSchema>;
export type CharacterChoicesInput = z.input<typeof characterChoicesSchema>;
