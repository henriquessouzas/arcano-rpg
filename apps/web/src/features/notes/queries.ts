import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listMembers, listMyCampaigns } from "@/features/campaigns/queries";
import { listMyCharacters } from "@/features/characters/queries";
import type { Visibility } from "./model";

// A RLS decide o que aparece: as minhas e as que outros abriram para mim.

export interface Note {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly visibility: Visibility;
  readonly pinned: boolean;
  readonly campaignId: string | null;
  readonly campaignName: string | null;
  readonly characterId: string | null;
  readonly characterName: string | null;
  readonly authorId: string;
  readonly authorName: string | null;
  readonly mine: boolean;
  readonly updatedAt: string;
}

interface Row {
  id: string;
  title: string;
  body: string;
  visibility: Visibility;
  pinned: boolean;
  campaign_id: string | null;
  character_id: string | null;
  author_id: string;
  updated_at: string;
  campaigns: { name: string } | null;
  characters: { name: string } | null;
}

const COLUMNS =
  "id, title, body, visibility, pinned, campaign_id, character_id, author_id, updated_at, campaigns (name), characters (name)";

const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

async function authorNames(supabase: SupabaseClient, ids: readonly string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map<string, string>();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", unique)
    .returns<{ id: string; display_name: string }[]>();
  return new Map((data ?? []).map((p) => [p.id, p.display_name]));
}

function toNote(row: Row, userId: string, names: Map<string, string>): Note {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    visibility: row.visibility,
    pinned: row.pinned,
    campaignId: row.campaign_id,
    campaignName: row.campaigns?.name ?? null,
    characterId: row.character_id,
    // o nome do personagem de outra pessoa pode não ser visível: aí fica sem nome
    characterName: row.characters?.name ?? null,
    authorId: row.author_id,
    authorName: names.get(row.author_id) ?? null,
    mine: row.author_id === userId,
    updatedAt: row.updated_at,
  };
}

/** Todas as anotações que o usuário pode ler. */
export async function listNotes(supabase: SupabaseClient, userId: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from("notes")
    .select(COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(500)
    .returns<Row[]>();
  if (error) throw fail("anotações", error.message);
  const names = await authorNames(
    supabase,
    data.map((r) => r.author_id),
  );
  return data.map((r) => toNote(r, userId, names));
}

/** Uma anotação e, se for minha, com quem ela está compartilhada. */
export async function getNote(
  supabase: SupabaseClient,
  id: string,
  userId: string,
): Promise<(Note & { shareWith: string[] }) | null> {
  const { data, error } = await supabase
    .from("notes")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<Row>();
  if (error || !data) return null;
  const names = await authorNames(supabase, [data.author_id]);
  const note = toNote(data, userId, names);
  if (!note.mine) return { ...note, shareWith: [] };
  const { data: shares } = await supabase
    .from("note_shares")
    .select("user_id")
    .eq("note_id", id)
    .returns<{ user_id: string }[]>();
  return { ...note, shareWith: (shares ?? []).map((s) => s.user_id) };
}

/** O que o editor precisa: minhas mesas, meus personagens e os outros membros de cada mesa. */
export async function editorOptions(supabase: SupabaseClient, userId: string) {
  const [campaigns, characters] = await Promise.all([
    listMyCampaigns(supabase, userId),
    listMyCharacters(supabase, userId),
  ]);
  const memberLists = await Promise.all(campaigns.map((c) => listMembers(supabase, c.id)));
  return {
    campaigns: campaigns.map((c) => ({ id: c.id, name: c.name })),
    characters: characters.map((c) => ({ id: c.id, name: c.name, campaignId: c.campaignId })),
    members: Object.fromEntries(
      campaigns.map((c, i) => [
        c.id,
        memberLists[i]!.filter((m) => m.userId !== userId).map((m) => ({
          userId: m.userId,
          name: m.displayName ?? "Sem nome",
        })),
      ]),
    ),
  };
}
