import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toTemplate, type CharacterTemplate, type TemplateRow } from "./model";

// Leituras pela RLS: membros da mesa leem os modelos dela.

const COLUMNS = "id, campaign_id, name, summary, choices";

export async function listTemplates(
  supabase: SupabaseClient,
  campaignId: string,
  fallbackRank: string,
): Promise<CharacterTemplate[]> {
  const { data, error } = await supabase
    .from("character_templates")
    .select(COLUMNS)
    .eq("campaign_id", campaignId)
    .order("position")
    .order("name")
    .returns<TemplateRow[]>();
  if (error) throw new Error(`Falha ao carregar os modelos: ${error.message}`);
  return data.map((row) => toTemplate(row, fallbackRank));
}
