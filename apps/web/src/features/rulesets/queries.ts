import "server-only";
import { parseRuleset, type Ruleset } from "@arcano/rules";
import type { SupabaseClient } from "@supabase/supabase-js";
import { arcanoRuleset } from "@/lib/ruleset";

export interface CampaignRuleset {
  /** null quando a campanha ainda não tem cópia própria e usa o Arcano padrão. */
  readonly id: string | null;
  readonly ruleset: Ruleset;
  /** Erros de validação quando o JSON salvo está quebrado (aí usa o Arcano padrão). */
  readonly problems: readonly string[];
}

/** As regras da mesa. A RLS só devolve o ruleset a quem é membro da campanha. */
export async function getCampaignRuleset(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<CampaignRuleset> {
  const { data, error } = await supabase
    .from("campaigns")
    .select("ruleset_id, rulesets (data)")
    .eq("id", campaignId)
    .maybeSingle<{ ruleset_id: string | null; rulesets: { data: unknown } | null }>();
  if (error) throw new Error(`Falha ao carregar as regras da mesa: ${error.message}`);

  if (!data?.ruleset_id || !data.rulesets)
    return { id: null, ruleset: arcanoRuleset, problems: [] };
  const parsed = parseRuleset(data.rulesets.data);
  return parsed.ok
    ? { id: data.ruleset_id, ruleset: parsed.ruleset, problems: [] }
    : {
        id: data.ruleset_id,
        ruleset: arcanoRuleset,
        problems: parsed.errors.map((e) => `${e.path}: ${e.message}`),
      };
}
