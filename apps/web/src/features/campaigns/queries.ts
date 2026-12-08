import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CampaignRole } from "./schema";

// Todas as leituras passam pela RLS com o token do usuário: o banco decide o que ele vê.

export interface CampaignSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly ownerId: string;
  readonly role: CampaignRole;
}

export interface Member {
  readonly userId: string;
  readonly role: CampaignRole;
  readonly displayName: string | null;
  readonly joinedAt: string;
}

export interface Invite {
  readonly id: string;
  readonly code: string;
  readonly role: CampaignRole;
  readonly expiresAt: string;
  readonly maxUses: number | null;
  readonly uses: number;
}

interface CampaignRow {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
}

const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

/** Campanhas de que o usuário participa, com o papel dele em cada uma. */
export async function listMyCampaigns(
  supabase: SupabaseClient,
  userId: string,
): Promise<CampaignSummary[]> {
  const { data, error } = await supabase
    .from("campaign_members")
    .select("role, joined_at, campaigns (id, name, description, owner_id)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false })
    .returns<{ role: CampaignRole; campaigns: CampaignRow | null }[]>();
  if (error) throw fail("campanhas", error.message);

  return data.flatMap(({ role, campaigns: c }) =>
    c ? [{ id: c.id, name: c.name, description: c.description, ownerId: c.owner_id, role }] : [],
  );
}

/** Uma campanha e o papel do usuário nela; null se não existe ou ele não é membro. */
export async function getCampaign(
  supabase: SupabaseClient,
  campaignId: string,
  userId: string,
): Promise<CampaignSummary | null> {
  const { data, error } = await supabase
    .from("campaign_members")
    .select("role, campaigns (id, name, description, owner_id)")
    .eq("campaign_id", campaignId)
    .eq("user_id", userId)
    .maybeSingle<{ role: CampaignRole; campaigns: CampaignRow | null }>();
  if (error) {
    // id que não é uuid: trata como inexistente
    if (error.code === "22P02") return null;
    throw fail("a campanha", error.message);
  }
  const c = data?.campaigns;
  return c && data
    ? { id: c.id, name: c.name, description: c.description, ownerId: c.owner_id, role: data.role }
    : null;
}

/** Membros com o nome do perfil (quem ainda não criou perfil aparece sem nome). */
export async function listMembers(supabase: SupabaseClient, campaignId: string): Promise<Member[]> {
  const { data, error } = await supabase
    .from("campaign_members")
    .select("user_id, role, joined_at")
    .eq("campaign_id", campaignId)
    .order("joined_at")
    .returns<{ user_id: string; role: CampaignRole; joined_at: string }[]>();
  if (error) throw fail("membros", error.message);

  // campaign_members aponta para auth.users, não para profiles: busca os nomes à parte
  const ids = data.map((m) => m.user_id);
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const profiles = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", ids)
      .returns<{ id: string; display_name: string }[]>();
    if (profiles.error) throw fail("perfis", profiles.error.message);
    for (const p of profiles.data) names.set(p.id, p.display_name);
  }

  return data.map((m) => ({
    userId: m.user_id,
    role: m.role,
    joinedAt: m.joined_at,
    displayName: names.get(m.user_id) ?? null,
  }));
}

/** Convites da campanha. A RLS só devolve linhas para mestre e co-mestre. */
export async function listInvites(supabase: SupabaseClient, campaignId: string): Promise<Invite[]> {
  const { data, error } = await supabase
    .from("campaign_invites")
    .select("id, code, role, expires_at, max_uses, uses")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        code: string;
        role: CampaignRole;
        expires_at: string;
        max_uses: number | null;
        uses: number;
      }[]
    >();
  if (error) throw fail("convites", error.message);
  return data.map((i) => ({
    id: i.id,
    code: i.code,
    role: i.role,
    expiresAt: i.expires_at,
    maxUses: i.max_uses,
    uses: i.uses,
  }));
}

export interface InvitePreview {
  readonly campaignName: string;
  readonly role: CampaignRole;
  readonly isValid: boolean;
}

/** O que um convite oferece, lido pela função invite_preview (o convidado ainda não é membro). */
export async function previewInvite(
  supabase: SupabaseClient,
  code: string,
): Promise<InvitePreview | null> {
  const { data, error } = await supabase
    .rpc("invite_preview", { p_code: code })
    .maybeSingle<{ campaign_name: string; role: CampaignRole; is_valid: boolean }>();
  if (error) throw fail("o convite", error.message);
  return data
    ? { campaignName: data.campaign_name, role: data.role, isValid: data.is_valid }
    : null;
}

/** Limites de criação de personagem da mesa (JSON livre, validado por parseCreationRules). */
export async function getCreationRulesJson(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<unknown> {
  const { data, error } = await supabase
    .from("campaigns")
    .select("creation_rules")
    .eq("id", campaignId)
    .maybeSingle<{ creation_rules: unknown }>();
  if (error) throw fail("os limites de criação", error.message);
  return data?.creation_rules ?? {};
}
