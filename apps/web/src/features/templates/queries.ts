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
  // Modelos são um atalho: se a leitura falhar, a criação continua em branco.
  if (error) {
    console.error(`Falha ao carregar os modelos: ${error.message}`);
    return [];
  }
  return data.map((row) => toTemplate(row, fallbackRank));
}
