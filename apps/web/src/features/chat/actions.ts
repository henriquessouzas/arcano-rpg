"use server";

import { requireSession } from "@/lib/supabase/session";
import { cleanMessage, MAX_MESSAGE, type Message } from "./model";

export type SendResult = { ok: true; message: Message } | { ok: false; error: string };

/** Envia uma mensagem; a RLS confere que quem envia é da mesa. */
export async function sendMessage(campaignId: string, raw: string): Promise<SendResult> {
  const { session, supabase } = await requireSession(`/campanhas/${campaignId}/conversa`);
  const body = cleanMessage(raw);
  if (!body)
    return {
      ok: false,
      error: `Escreva algo (até ${MAX_MESSAGE.toLocaleString("pt-BR")} caracteres).`,
    };

  const { data, error } = await supabase
    .from("campaign_messages")
    .insert({ campaign_id: campaignId, author_id: session.userId, body })
    .select("id, author_id, body, created_at")
    .single<{ id: string; author_id: string; body: string; created_at: string }>();
  if (error || !data) return { ok: false, error: "Não foi possível enviar. Tente de novo." };
  return {
    ok: true,
    message: { id: data.id, authorId: data.author_id, body: data.body, createdAt: data.created_at },
  };
}

/** Apaga uma mensagem: a própria, ou qualquer uma se for mestre (RLS). */
export async function deleteMessage(campaignId: string, id: string): Promise<boolean> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/conversa`);
  const { count } = await supabase
    .from("campaign_messages")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("campaign_id", campaignId);
  return (count ?? 0) > 0;
}
