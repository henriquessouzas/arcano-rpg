import "server-only";
import type { Ruleset } from "@arcano/rules";
import type { SupabaseClient } from "@supabase/supabase-js";
import { arcanoRuleset } from "@/lib/ruleset";
import { getCreationRulesJson } from "../campaigns/queries";
import { getCampaignRuleset } from "../rulesets/queries";
import { parseCreationRules, STANDALONE_RULES, type CreationRules } from "./creation-rules";
import type { Appearance } from "../appearance/model";
import { fromStoredChoices, type CharacterStatus, type Story } from "./schema";
import type { CharacterChoices } from "@arcano/rules";

// Leituras pela RLS: o dono vê as suas, o mestre vê as da mesa, os outros só as aprovadas.

export interface Character {
  readonly id: string;
  readonly campaignId: string | null;
  readonly campaignName: string | null;
  readonly ownerId: string;
  readonly ownerName: string | null;
  readonly name: string;
  readonly status: CharacterStatus;
  readonly reviewNote: string | null;
  readonly choices: CharacterChoices;
  readonly story: Story;
  readonly appearance: Appearance;
  readonly updatedAt: string;
}

interface Row {
  id: string;
  campaign_id: string | null;
  owner_id: string;
  name: string;
  choices: unknown;
  status: CharacterStatus;
  review_note: string | null;
  updated_at: string;
  campaigns: { name: string } | null;
}

const COLUMNS =
  "id, campaign_id, owner_id, name, choices, status, review_note, updated_at, campaigns (name)";
const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

function toCharacter(row: Row, ruleset: Ruleset, ownerName: string | null = null): Character {
  const { choices, story, appearance } = fromStoredChoices(
    row.choices,
    ruleset.ranks[0]?.key ?? "",
  );
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaigns?.name ?? null,
    ownerId: row.owner_id,
    ownerName,
    name: row.name,
    status: row.status,
    reviewNote: row.review_note,
    choices,
    story,
    appearance,
    updatedAt: row.updated_at,
  };
}

async function ownerNames(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", [...new Set(ids)])
    .returns<{ id: string; display_name: string }[]>();
  if (error) throw fail("perfis", error.message);
  for (const p of data) names.set(p.id, p.display_name);
  return names;
}

/** Regras e limites que valem para criar ou revisar uma ficha (mesa ou personagem livre). */
export async function rulesFor(
  supabase: SupabaseClient,
  campaignId: string | null,
): Promise<{ ruleset: Ruleset; limits: CreationRules }> {
  if (!campaignId) return { ruleset: arcanoRuleset, limits: STANDALONE_RULES };
  const [{ ruleset }, json] = await Promise.all([
    getCampaignRuleset(supabase, campaignId),
    getCreationRulesJson(supabase, campaignId),
  ]);
  return { ruleset, limits: parseCreationRules(json) };
}

/** Todas as fichas do usuário, das mesas e livres, mais recentes primeiro. */
export async function listMyCharacters(
  supabase: SupabaseClient,
  userId: string,
): Promise<Character[]> {
  const { data, error } = await supabase
    .from("characters")
    .select(COLUMNS)
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false })
    .returns<Row[]>();
  if (error) throw fail("seus personagens", error.message);
  return data.map((row) => toCharacter(row, arcanoRuleset));
}

/** Fichas da mesa que o usuário pode ver, com o nome de quem joga. */
export async function listCampaignCharacters(
  supabase: SupabaseClient,
  campaignId: string,
  ruleset: Ruleset,
): Promise<Character[]> {
  const { data, error } = await supabase
    .from("characters")
    .select(COLUMNS)
    .eq("campaign_id", campaignId)
    .neq("status", "arquivado")
    .order("updated_at", { ascending: false })
    .returns<Row[]>();
  if (error) throw fail("as fichas da mesa", error.message);
  const names = await ownerNames(
    supabase,
    data.map((r) => r.owner_id),
  );
  return data.map((row) => toCharacter(row, ruleset, names.get(row.owner_id) ?? null));
}

/** Uma ficha, já lida com as regras da mesa dela. null se não existe ou não é visível. */
export async function getCharacter(
  supabase: SupabaseClient,
  id: string,
): Promise<{ character: Character; ruleset: Ruleset; limits: CreationRules } | null> {
  const { data, error } = await supabase
    .from("characters")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<Row>();
  if (error) {
    if (error.code === "22P02") return null;
    throw fail("a ficha", error.message);
  }
  if (!data) return null;
  const [{ ruleset, limits }, names] = await Promise.all([
    rulesFor(supabase, data.campaign_id),
    ownerNames(supabase, [data.owner_id]),
  ]);
  return {
    character: toCharacter(data, ruleset, names.get(data.owner_id) ?? null),
    ruleset,
    limits,
  };
}

/** Quantas fichas ativas o usuário tem na mesa (para o limite por jogador). */
export async function countMyCharactersIn(
  supabase: SupabaseClient,
  campaignId: string,
  userId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("characters")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campaignId)
    .eq("owner_id", userId)
    .neq("status", "arquivado");
  if (error) throw fail("suas fichas", error.message);
  return count ?? 0;
}

export interface PendingReview {
  readonly id: string;
  readonly name: string;
  readonly campaignId: string;
}

/** Fichas enviadas para revisão nas mesas dadas (o painel do mestre). */
export async function listPendingReviews(
  supabase: SupabaseClient,
  campaignIds: readonly string[],
): Promise<PendingReview[]> {
  if (campaignIds.length === 0) return [];
  const { data, error } = await supabase
    .from("characters")
    .select("id, name, campaign_id")
    .in("campaign_id", campaignIds)
    .eq("status", "pendente")
    .order("updated_at", { ascending: true })
    .returns<{ id: string; name: string; campaign_id: string }[]>();
  if (error) throw fail("as fichas para revisar", error.message);
  return data.map((r) => ({ id: r.id, name: r.name, campaignId: r.campaign_id }));
}
