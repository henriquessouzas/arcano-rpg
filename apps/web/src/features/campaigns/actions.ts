"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { ARCANO_DEFAULTS } from "@/lib/ruleset";
import { requireSession } from "@/lib/supabase/session";
import { creationRulesSchema } from "../characters/creation-rules";
import { insertCampaignRuleset } from "../rulesets/copy";
import {
  campaignFormSchema,
  fieldErrors,
  formFields,
  inviteFormSchema,
  roleChangeSchema,
} from "./schema";

/**
 * Cria a campanha e leva o mestre ao painel dela.
 * O id é gerado aqui: com `insert ... returning`, a RLS de leitura recusaria a linha,
 * porque o dono só vira membro no gatilho que roda depois do insert.
 */
export async function createCampaign(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { session, supabase } = await requireSession("/campanhas/nova");
  const parsed = campaignFormSchema.safeParse(formFields(form, ["name", "description"]));
  if (!parsed.success) {
    return { status: "error", message: "Confira os campos.", fields: fieldErrors(parsed.error) };
  }

  const id = crypto.randomUUID();
  // Toda mesa nasce com a própria cópia das regras do Arcano, que o mestre ajusta depois.
  const rulesetId = await insertCampaignRuleset(
    supabase,
    session.userId,
    id,
    parsed.data.name,
    ARCANO_DEFAULTS,
  );
  if (!rulesetId)
    return {
      status: "error",
      message: "Não foi possível preparar as regras da mesa. Tente de novo.",
    };

  const { error } = await supabase.from("campaigns").insert({
    id,
    owner_id: session.userId,
    name: parsed.data.name,
    description: parsed.data.description,
    ruleset_id: rulesetId,
  });
  if (error) {
    await supabase.from("rulesets").delete().eq("id", rulesetId);
    return { status: "error", message: "Não foi possível criar a campanha. Tente de novo." };
  }

  redirect(`/campanhas/${id}`);
}

/** Gera um convite. A RLS só aceita se o usuário for mestre ou co-mestre da campanha. */
export async function createInvite(
  campaignId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { session, supabase } = await requireSession(`/campanhas/${campaignId}`);
  const parsed = inviteFormSchema.safeParse(formFields(form, ["role", "days", "maxUses"]));
  if (!parsed.success) {
    return { status: "error", message: "Confira os campos.", fields: fieldErrors(parsed.error) };
  }

  const expiresAt = new Date(Date.now() + parsed.data.days * 24 * 60 * 60 * 1000);
  const { error } = await supabase.from("campaign_invites").insert({
    campaign_id: campaignId,
    role: parsed.data.role,
    created_by: session.userId,
    expires_at: expiresAt.toISOString(),
    max_uses: parsed.data.maxUses,
  });
  if (error) return { status: "error", message: "Só o mestre pode convidar para esta campanha." };

  revalidatePath(`/campanhas/${campaignId}`);
  return { status: "ok", message: "Convite criado. Copie o link e mande para quem vai jogar." };
}

/** Apaga um convite; quem já entrou continua na campanha. */
export async function revokeInvite(campaignId: string, inviteId: string): Promise<void> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}`);
  await supabase.from("campaign_invites").delete().eq("id", inviteId).eq("campaign_id", campaignId);
  revalidatePath(`/campanhas/${campaignId}`);
}

/**
 * Aceita o convite e abre a campanha. Roda só no envio do formulário, nunca ao abrir o link,
 * para que pré-carregamentos de link (e-mail, chat) não façam ninguém entrar sem querer.
 */
export async function acceptInvite(code: string, _prev: ActionState): Promise<ActionState> {
  const { supabase } = await requireSession(`/convite/${code}`);
  const { data, error } = await supabase.rpc("accept_invite", { p_code: code });
  if (error || typeof data !== "string") {
    return {
      status: "error",
      message: "Este convite expirou ou já foi usado. Peça outro ao mestre.",
    };
  }
  redirect(`/campanhas/${data}`);
}

/** Muda o papel de um membro. A RLS só deixa mestre/co-mestre e nunca mexe no dono. */
export async function changeMemberRole(
  campaignId: string,
  userId: string,
  form: FormData,
): Promise<void> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}`);
  const parsed = roleChangeSchema.safeParse(formFields(form, ["role"]));
  if (!parsed.success) return;
  await supabase
    .from("campaign_members")
    .update({ role: parsed.data.role })
    .eq("campaign_id", campaignId)
    .eq("user_id", userId);
  revalidatePath(`/campanhas/${campaignId}`);
}

/** Tira alguém da campanha (só o mestre; o dono não pode ser removido). */
export async function removeMember(campaignId: string, userId: string): Promise<void> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}`);
  await supabase
    .from("campaign_members")
    .delete()
    .eq("campaign_id", campaignId)
    .eq("user_id", userId);
  revalidatePath(`/campanhas/${campaignId}`);
}

/** O próprio usuário sai da campanha. O dono não sai: ele apagaria a campanha. */
export async function leaveCampaign(campaignId: string): Promise<void> {
  const { session, supabase } = await requireSession(`/campanhas/${campaignId}`);
  await supabase
    .from("campaign_members")
    .delete()
    .eq("campaign_id", campaignId)
    .eq("user_id", session.userId);
  revalidatePath("/campanhas");
  redirect("/campanhas");
}

/** Mestre define os limites de criação de personagem da mesa. */
export async function saveCreationRules(
  campaignId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const path = `/campanhas/${campaignId}/regras`;
  const { supabase } = await requireSession(path);
  const perPlayer = String(form.get("charactersPerPlayer") ?? "").trim();
  const parsed = creationRulesSchema.safeParse({
    mode: form.get("mode"),
    startingRanks: form.getAll("startingRanks").map(String),
    energies: form.getAll("energies").map(String),
    customTechniques: form.get("customTechniques") === "on",
    techniqueLimit: form.get("techniqueLimit") ? Number(form.get("techniqueLimit")) : null,
    aboveRankTechniques: form.get("aboveRankTechniques") === "on",
    charactersPerPlayer: perPlayer === "" ? null : Number(perPlayer),
    note: String(form.get("note") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Confira os campos.", fields: fieldErrors(parsed.error) };
  }

  const { data, error } = await supabase
    .from("campaigns")
    .update({ creation_rules: parsed.data })
    .eq("id", campaignId)
    .select("id");
  if (error || data.length === 0)
    return { status: "error", message: "Só o mestre e o co-mestre mudam os limites desta mesa." };

  revalidatePath(path);
  return { status: "ok", message: "Limites de criação salvos." };
}
