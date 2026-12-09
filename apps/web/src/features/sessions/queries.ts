import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planFromRow, type Plan, type SessionStatus, type ThreadStatus } from "./model";

// Leituras com o token do usuário: a RLS decide. Jogador lê as sessões; plano e ganchos
// voltam vazios para quem não é mestre.

export interface Session {
  readonly id: string;
  readonly campaignId: string;
  readonly number: number;
  readonly title: string;
  readonly scheduledAt: string | null;
  readonly status: SessionStatus;
  readonly recap: string | null;
}

export interface Thread {
  readonly id: string;
  readonly title: string;
  readonly details: string;
  readonly status: ThreadStatus;
  readonly characterId: string | null;
  readonly sessionId: string | null;
  readonly updatedAt: string;
}

interface SessionRow {
  id: string;
  campaign_id: string;
  number: number;
  title: string;
  scheduled_at: string | null;
  status: SessionStatus;
  recap: string | null;
}

const SESSION_COLUMNS = "id, campaign_id, number, title, scheduled_at, status, recap";

const toSession = (r: SessionRow): Session => ({
  id: r.id,
  campaignId: r.campaign_id,
  number: r.number,
  title: r.title,
  scheduledAt: r.scheduled_at,
  status: r.status,
  recap: r.recap,
});

const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

/** Sessões da campanha, da mais recente para a mais antiga (por número). */
export async function listSessions(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<Session[]> {
  const { data, error } = await supabase
    .from("campaign_sessions")
    .select(SESSION_COLUMNS)
    .eq("campaign_id", campaignId)
    .order("number", { ascending: false })
    .returns<SessionRow[]>();
  if (error) throw fail("sessões", error.message);
  return data.map(toSession);
}

/** Uma sessão da campanha; null se não existe ou o usuário não é da mesa. */
export async function getSession(
  supabase: SupabaseClient,
  campaignId: string,
  sessionId: string,
): Promise<Session | null> {
  const { data, error } = await supabase
    .from("campaign_sessions")
    .select(SESSION_COLUMNS)
    .eq("campaign_id", campaignId)
    .eq("id", sessionId)
    .maybeSingle<SessionRow>();
  if (error) {
    if (error.code === "22P02") return null;
    throw fail("a sessão", error.message);
  }
  return data ? toSession(data) : null;
}

/** O plano da sessão (só o mestre lê). Sessão sem plano salvo devolve um plano vazio. */
export async function getPlan(supabase: SupabaseClient, sessionId: string): Promise<Plan> {
  const { data, error } = await supabase
    .from("session_plans")
    .select("goal, scenes, checklist, notes, recap_draft")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (error) throw fail("o plano", error.message);
  return planFromRow(data);
}

/** Resumo dos planos da campanha para a lista: cenas e preparo feitos de cada sessão. */
export async function listPlanSummaries(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<Map<string, Plan>> {
  const { data, error } = await supabase
    .from("session_plans")
    .select("session_id, goal, scenes, checklist, notes, recap_draft")
    .eq("campaign_id", campaignId)
    .returns<
      {
        session_id: string;
        goal: unknown;
        scenes: unknown;
        checklist: unknown;
        notes: unknown;
        recap_draft: unknown;
      }[]
    >();
  if (error) throw fail("os planos", error.message);
  return new Map(data.map((r) => [r.session_id, planFromRow(r)]));
}

/** Ganchos da campanha (só o mestre lê), abertos primeiro. */
export async function listThreads(supabase: SupabaseClient, campaignId: string): Promise<Thread[]> {
  const { data, error } = await supabase
    .from("campaign_threads")
    .select("id, title, details, status, character_id, session_id, updated_at")
    .eq("campaign_id", campaignId)
    .order("updated_at", { ascending: false })
    .returns<
      {
        id: string;
        title: string;
        details: string;
        status: ThreadStatus;
        character_id: string | null;
        session_id: string | null;
        updated_at: string;
      }[]
    >();
  if (error) throw fail("ganchos", error.message);
  const order: Record<ThreadStatus, number> = { em_andamento: 0, aberto: 1, resolvido: 2 };
  return data
    .map((t) => ({
      id: t.id,
      title: t.title,
      details: t.details,
      status: t.status,
      characterId: t.character_id,
      sessionId: t.session_id,
      updatedAt: t.updated_at,
    }))
    .sort((a, b) => order[a.status] - order[b.status]);
}
