import type { SupabaseClient } from "@supabase/supabase-js";
import {
  lobbyFromRow,
  MAX_NOTES,
  type LobbyNote,
  type LobbyRoll,
  type LobbyState,
  type NoteColor,
} from "./model";

const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

export async function getLobbyState(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<LobbyState> {
  const { data, error } = await supabase
    .from("lobby_state")
    .select("scene, time_of_day, weather")
    .eq("campaign_id", campaignId)
    .maybeSingle();
  if (error) throw fail("a sala", error.message);
  return lobbyFromRow(data);
}

export interface NoteRow {
  id: string;
  author_id: string;
  body: string;
  color: string;
  created_at: string;
}

export const toNote = (r: NoteRow): LobbyNote => ({
  id: r.id,
  authorId: r.author_id,
  body: r.body,
  color: r.color as NoteColor,
  createdAt: r.created_at,
});

export async function listNotes(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<LobbyNote[]> {
  const { data, error } = await supabase
    .from("lobby_notes")
    .select("id, author_id, body, color, created_at")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(MAX_NOTES)
    .returns<NoteRow[]>();
  if (error) throw fail("o mural", error.message);
  return data.map(toNote);
}

export interface RollRow {
  id: string;
  author_id: string;
  expression: string;
  dice: { sides: number; value: number }[];
  total: number;
  created_at: string;
}

export const toRoll = (r: RollRow): LobbyRoll => ({
  id: r.id,
  authorId: r.author_id,
  expression: r.expression,
  dice: Array.isArray(r.dice) ? r.dice : [],
  total: r.total,
  createdAt: r.created_at,
});

export async function listRolls(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<LobbyRoll[]> {
  const { data, error } = await supabase
    .from("lobby_rolls")
    .select("id, author_id, expression, dice, total, created_at")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(15)
    .returns<RollRow[]>();
  if (error) throw fail("as rolagens", error.message);
  return data.map(toRoll);
}
