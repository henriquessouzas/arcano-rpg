"use server";

import { parseRuleset } from "@arcano/rules";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/form";
import { ARCANO_DEFAULTS } from "@/lib/ruleset";
import { requireSession } from "@/lib/supabase/session";
import { getCampaign } from "../campaigns/queries";
import { isGameMaster } from "../campaigns/schema";
import { insertCampaignRuleset } from "./copy";
import { getCampaignRuleset } from "./queries";

const notAllowed: ActionState = {
  status: "error",
  message: "Só o mestre e o co-mestre mudam as regras desta mesa.",
};

/**
 * Salva as regras da mesa. O JSON vem do editor e é validado de novo aqui: o que chega
 * ao banco sempre é um ruleset que o motor de regras consegue usar.
 */
export async function saveCampaignRuleset(
  campaignId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const path = `/campanhas/${campaignId}/regras`;
  const { session, supabase } = await requireSession(path);
  const campaign = await getCampaign(supabase, campaignId, session.userId);
  if (!campaign || !isGameMaster(campaign.role)) return notAllowed;

  let input: unknown;
  try {
    input = JSON.parse(String(form.get("data") ?? ""));
  } catch {
    return { status: "error", message: "O JSON das regras está malformado." };
  }
  const parsed = parseRuleset(input);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "As regras têm problemas. Corrija os itens marcados.",
      fields: Object.fromEntries(parsed.errors.map((e) => [e.path || "geral", e.message])),
    };
  }

  const current = await getCampaignRuleset(supabase, campaignId);
  if (current.id) {
    const { data, error } = await supabase
      .from("rulesets")
      .update({ data: parsed.ruleset, name: parsed.ruleset.name })
      .eq("id", current.id)
      .select("id");
    if (error || data.length === 0) return notAllowed;
  } else {
    // Mesa criada antes das regras por mesa: ganha a cópia agora.
    const id = await insertCampaignRuleset(
      supabase,
      session.userId,
      campaignId,
      campaign.name,
      parsed.ruleset,
    );
    if (!id) return { status: "error", message: "Não foi possível salvar. Tente de novo." };
    const { error } = await supabase
      .from("campaigns")
      .update({ ruleset_id: id })
      .eq("id", campaignId);
    if (error) {
      await supabase.from("rulesets").delete().eq("id", id);
      return notAllowed;
    }
  }

  revalidatePath(path);
  revalidatePath(`/campanhas/${campaignId}`);
  return { status: "ok", message: "Regras salvas. Valem para as próximas fichas desta mesa." };
}

/** Volta as regras da mesa para o Arcano padrão. */
export async function resetCampaignRuleset(
  campaignId: string,
  prev: ActionState,
): Promise<ActionState> {
  const form = new FormData();
  form.set("data", JSON.stringify(ARCANO_DEFAULTS));
  const result = await saveCampaignRuleset(campaignId, prev, form);
  return result.status === "ok"
    ? { status: "ok", message: "Regras restauradas para o Arcano padrão." }
    : result;
}
