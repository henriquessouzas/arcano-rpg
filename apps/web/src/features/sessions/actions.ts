"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { parsePlanJson, parseSessionForm, parseThreadForm } from "./model";

// A RLS só deixa o mestre e os co-mestres escreverem; aqui validamos e damos mensagens claras.

const NOT_GM = "Só o mestre da mesa pode fazer isso.";

function fieldsOf(issues: readonly { path: PropertyKey[]; message: string }[]) {
  const fields: Record<string, string> = {};
  for (const i of issues) fields[String(i.path[0])] ??= i.message;
  return fields;
}

function refresh(campaignId: string, sessionId?: string) {
  revalidatePath(`/campanhas/${campaignId}`);
  revalidatePath(`/campanhas/${campaignId}/sessoes`);
  revalidatePath(`/campanhas/${campaignId}/ganchos`);
  if (sessionId) revalidatePath(`/campanhas/${campaignId}/sessoes/${sessionId}`);
}

/** Cria uma sessão e abre o planejamento dela. */
export async function createSession(
  campaignId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/sessoes`);
  const parsed = parseSessionForm(form);
  if (!parsed.success)
    return {
      status: "error",
      message: "Confira os campos.",
      fields: fieldsOf(parsed.error.issues),
    };

  const id = crypto.randomUUID();
  const s = parsed.data;
  const { error } = await supabase.from("campaign_sessions").insert({
    id,
    campaign_id: campaignId,
    number: s.number,
    title: s.title,
    scheduled_at: s.scheduledAt,
    status: s.status,
  });
  if (error) {
    if (error.code === "23505")
      return {
        status: "error",
        message: "Já existe uma sessão com esse número.",
        fields: { number: "Número em uso" },
      };
    return { status: "error", message: NOT_GM };
  }

  refresh(campaignId);
  redirect(`/campanhas/${campaignId}/sessoes/${id}`);
}

/** Atualiza número, título, data e situação da sessão. */
export async function updateSession(
  campaignId: string,
  sessionId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/sessoes/${sessionId}`);
  const parsed = parseSessionForm(form);
  if (!parsed.success)
    return {
      status: "error",
      message: "Confira os campos.",
      fields: fieldsOf(parsed.error.issues),
    };

  const s = parsed.data;
  const { error, count } = await supabase
    .from("campaign_sessions")
    .update(
      { number: s.number, title: s.title, scheduled_at: s.scheduledAt, status: s.status },
      { count: "exact" },
    )
    .eq("id", sessionId)
    .eq("campaign_id", campaignId);
  if (error?.code === "23505")
    return {
      status: "error",
      message: "Já existe uma sessão com esse número.",
      fields: { number: "Número em uso" },
    };
  if (error || count === 0) return { status: "error", message: NOT_GM };

  refresh(campaignId, sessionId);
  return { status: "ok", message: "Sessão salva." };
}

/** Salva o plano inteiro (objetivo, cenas, preparo, notas e rascunho do resumo). */
export async function savePlan(
  campaignId: string,
  sessionId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/sessoes/${sessionId}`);
  const parsed = parsePlanJson(String(form.get("plan") ?? ""));
  if (!parsed.success)
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Não foi possível ler o plano.",
    };

  const p = parsed.data;
  const { error } = await supabase.from("session_plans").upsert({
    session_id: sessionId,
    campaign_id: campaignId,
    goal: p.goal,
    scenes: p.scenes,
    checklist: p.checklist,
    notes: p.notes,
    recap_draft: p.recapDraft,
  });
  if (error) return { status: "error", message: NOT_GM };

  refresh(campaignId, sessionId);
  return { status: "ok", message: "Plano salvo." };
}

/**
 * Publica (ou recolhe) o resumo para a mesa. Publicar copia o rascunho salvo e marca a
 * sessão como jogada se ainda estava planejada.
 */
export async function publishRecap(
  campaignId: string,
  sessionId: string,
  publish: boolean,
): Promise<ActionState> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/sessoes/${sessionId}`);

  let recap: string | null = null;
  if (publish) {
    const { data, error } = await supabase
      .from("session_plans")
      .select("recap_draft")
      .eq("session_id", sessionId)
      .maybeSingle<{ recap_draft: string }>();
    if (error) return { status: "error", message: NOT_GM };
    recap = data?.recap_draft.trim() ?? "";
    if (!recap) return { status: "error", message: "Escreva e salve o resumo antes de publicar." };
  }

  const { data: current } = await supabase
    .from("campaign_sessions")
    .select("status")
    .eq("id", sessionId)
    .maybeSingle<{ status: string }>();
  const { error, count } = await supabase
    .from("campaign_sessions")
    .update(
      {
        recap,
        ...(publish && current?.status === "planejada" ? { status: "jogada" } : {}),
      },
      { count: "exact" },
    )
    .eq("id", sessionId)
    .eq("campaign_id", campaignId);
  if (error || count === 0) return { status: "error", message: NOT_GM };

  refresh(campaignId, sessionId);
  return {
    status: "ok",
    message: publish ? "Resumo publicado para a mesa." : "Resumo recolhido.",
  };
}

/** Apaga a sessão e o plano dela. Os ganchos ligados a ela ficam, sem sessão. */
export async function deleteSession(campaignId: string, sessionId: string) {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/sessoes/${sessionId}`);
  await supabase
    .from("campaign_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("campaign_id", campaignId);
  refresh(campaignId);
  redirect(`/campanhas/${campaignId}/sessoes`);
}

/** Cria ou atualiza um gancho. Sem `threadId`, cria. */
export async function saveThread(
  campaignId: string,
  threadId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/ganchos`);
  const parsed = parseThreadForm(form);
  if (!parsed.success)
    return {
      status: "error",
      message: "Confira os campos.",
      fields: fieldsOf(parsed.error.issues),
    };

  const t = parsed.data;
  const row = {
    title: t.title,
    details: t.details,
    status: t.status,
    character_id: t.characterId,
    session_id: t.sessionId,
  };
  const { error, count } = threadId
    ? await supabase
        .from("campaign_threads")
        .update(row, { count: "exact" })
        .eq("id", threadId)
        .eq("campaign_id", campaignId)
    : await supabase
        .from("campaign_threads")
        .insert({ ...row, campaign_id: campaignId }, { count: "exact" });
  if (error || count === 0)
    return {
      status: "error",
      message: "Não foi possível salvar: confira o personagem e a sessão, ou se você é o mestre.",
    };

  refresh(campaignId, t.sessionId ?? undefined);
  return { status: "ok", message: threadId ? "Gancho salvo." : "Gancho criado." };
}

/** Muda só a situação do gancho (atalho da lista). */
export async function setThreadStatus(
  campaignId: string,
  threadId: string,
  status: "aberto" | "em_andamento" | "resolvido",
) {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/ganchos`);
  await supabase
    .from("campaign_threads")
    .update({ status })
    .eq("id", threadId)
    .eq("campaign_id", campaignId);
  refresh(campaignId);
}

export async function deleteThread(campaignId: string, threadId: string) {
  const { supabase } = await requireSession(`/campanhas/${campaignId}/ganchos`);
  await supabase.from("campaign_threads").delete().eq("id", threadId).eq("campaign_id", campaignId);
  refresh(campaignId);
}
