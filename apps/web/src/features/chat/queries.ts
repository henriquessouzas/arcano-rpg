import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Message } from "./model";

export const PAGE_SIZE = 100;

/** As últimas mensagens da mesa, da mais antiga para a mais nova. */
export async function listMessages(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from("campaign_messages")
    .select("id, author_id, body, created_at")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE)
    .returns<{ id: string; author_id: string; body: string; created_at: string }[]>();
  if (error) throw new Error(`Falha ao carregar a conversa: ${error.message}`);
  return data
    .map((r) => ({ id: r.id, authorId: r.author_id, body: r.body, createdAt: r.created_at }))
    .reverse();
}

/** Última mensagem de cada mesa, para a área do jogador. */
export async function lastMessages(
  supabase: SupabaseClient,
  campaignIds: readonly string[],
): Promise<Map<string, Message>> {
  const entries = await Promise.all(
    campaignIds.map(async (id) => {
      const { data } = await supabase
        .from("campaign_messages")
        .select("id, author_id, body, created_at")
        .eq("campaign_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ id: string; author_id: string; body: string; created_at: string }>();
      return data
        ? ([
            id,
            { id: data.id, authorId: data.author_id, body: data.body, createdAt: data.created_at },
          ] as const)
        : null;
    }),
  );
  return new Map(entries.filter((e) => e !== null));
}
