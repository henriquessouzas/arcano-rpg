"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { getCharacter } from "../characters/queries";
import { summaryFromConcept } from "./model";

const newPath = (campaignId: string) => `/campanhas/${campaignId}/personagens/novo`;

/**
 * Mestre guarda uma ficha da mesa como modelo. Copia escolhas, história e visual; a ficha
 * original continua com o jogador. O banco só aceita isso de mestre ou co-mestre da mesa.
 */
export async function saveCharacterAsTemplate(characterId: string): Promise<ActionState> {
  const { supabase } = await requireSession(`/personagens/${characterId}`);
  const found = await getCharacter(supabase, characterId);
  const campaignId = found?.character.campaignId;
  if (!found || !campaignId)
    return { status: "error", message: "Só fichas de uma mesa viram modelo." };

  const { character } = found;
  const { error } = await supabase.from("character_templates").insert({
    campaign_id: campaignId,
    name: character.name,
    summary: summaryFromConcept(character.story.concept),
    choices: { ...character.choices, story: character.story, appearance: character.appearance },
  });
  if (error)
    return { status: "error", message: "Só o mestre da mesa salva modelos. Tente de novo." };

  revalidatePath(newPath(campaignId));
  return {
    status: "ok",
    message: "Modelo salvo. Os jogadores já podem começar por ele em Novo personagem.",
  };
}

/** Mestre tira um modelo da mesa. Fichas criadas a partir dele não mudam. */
export async function deleteTemplate(id: string, campaignId: string): Promise<void> {
  const { supabase } = await requireSession(newPath(campaignId));
  await supabase.from("character_templates").delete().eq("id", id);
  revalidatePath(newPath(campaignId));
}
