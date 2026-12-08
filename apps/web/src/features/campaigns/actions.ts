"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { campaignFormSchema, fieldErrors, formFields, inviteFormSchema } from "./schema";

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
  const { error } = await supabase.from("campaigns").insert({
    id,
    owner_id: session.userId,
    name: parsed.data.name,
    description: parsed.data.description,
  });
  if (error)
    return { status: "error", message: "Não foi possível criar a campanha. Tente de novo." };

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
