import "server-only";
import type { RulesetInput } from "@arcano/rules";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cria a cópia das regras que pertence a uma mesa. A chave é derivada do id da campanha,
 * então cada mesa tem a sua e o mestre pode mudar tudo sem afetar as outras.
 */
export async function insertCampaignRuleset(
  supabase: SupabaseClient,
  ownerId: string,
  campaignId: string,
  campaignName: string,
  base: RulesetInput,
): Promise<string | null> {
  const id = crypto.randomUUID();
  const { error } = await supabase.from("rulesets").insert({
    id,
    owner_id: ownerId,
    key: `mesa-${campaignId.replaceAll("-", "").slice(0, 12)}`,
    version: base.version,
    name: `${base.name} · ${campaignName}`.slice(0, 200),
    data: base,
    is_public: false,
  });
  return error ? null : id;
}
