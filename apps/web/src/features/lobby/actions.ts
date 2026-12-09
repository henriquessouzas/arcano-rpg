"use server";

import { isSceneKey, isTimeOfDay, isWeather } from "@arcano/lobby";
import { roll } from "@arcano/rules";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/supabase/session";
import {
  checkExpression,
  noteSchema,
  type LobbyNote,
  type LobbyRoll,
  type LobbyState,
} from "./model";
import { toNote, toRoll, type NoteRow, type RollRow } from "./queries";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const path = (id: string) => `/campanhas/${id}/sala`;

/** Mestre muda cenário, hora ou clima. A RLS confere que é mestre. */
export async function setLobbyState(
  campaignId: string,
  next: LobbyState,
): Promise<Result<LobbyState>> {
  if (!isSceneKey(next.scene) || !isTimeOfDay(next.time) || !isWeather(next.weather))
    return { ok: false, error: "Escolha inválida." };
  const { supabase } = await requireSession(path(campaignId));
  const { error } = await supabase.from("lobby_state").upsert({
    campaign_id: campaignId,
    scene: next.scene,
    time_of_day: next.time,
    weather: next.weather,
  });
  if (error) return { ok: false, error: "Só o mestre muda a sala." };
  revalidatePath(path(campaignId));
  return { ok: true, value: next };
}

export async function addNote(
  campaignId: string,
  body: string,
  color: string,
): Promise<Result<LobbyNote>> {
  const parsed = noteSchema.safeParse({ body, color });
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Bilhete inválido." };
  const { session, supabase } = await requireSession(path(campaignId));
  const { data, error } = await supabase
    .from("lobby_notes")
    .insert({ campaign_id: campaignId, author_id: session.userId, ...parsed.data })
    .select("id, author_id, body, color, created_at")
    .single<NoteRow>();
  if (error || !data) return { ok: false, error: "Não foi possível pregar o bilhete." };
  return { ok: true, value: toNote(data) };
}

export async function deleteNote(campaignId: string, id: string): Promise<boolean> {
  const { supabase } = await requireSession(path(campaignId));
  const { count } = await supabase
    .from("lobby_notes")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("campaign_id", campaignId);
  return (count ?? 0) > 0;
}

/** Sorteio com aleatoriedade criptográfica, feito no servidor. */
const secureRandom = () => {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return (n ?? 0) / 2 ** 32;
};

export async function rollDice(campaignId: string, raw: string): Promise<Result<LobbyRoll>> {
  const checked = checkExpression(raw);
  if (!checked.ok) return { ok: false, error: checked.error };
  const result = roll(checked.source, secureRandom);
  const { session, supabase } = await requireSession(path(campaignId));
  const { data, error } = await supabase
    .from("lobby_rolls")
    .insert({
      campaign_id: campaignId,
      author_id: session.userId,
      expression: checked.source,
      dice: result.rolls,
      total: result.total,
    })
    .select("id, author_id, expression, dice, total, created_at")
    .single<RollRow>();
  if (error || !data) return { ok: false, error: "Não foi possível rolar agora." };
  return { ok: true, value: toRoll(data) };
}
