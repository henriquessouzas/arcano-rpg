"use server";

import { canSubmit, validateCharacter } from "@arcano/rules";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { getCampaign } from "../campaigns/queries";
import { fieldErrors } from "../campaigns/schema";
import { creationIssues } from "./creation-rules";
import { countMyCharactersIn, getCharacter, rulesFor } from "./queries";
import { characterDraftSchema, reviewSchema, toStoredChoices } from "./schema";

const sheetPath = (id: string) => `/personagens/${id}`;

function revalidateCharacter(id: string, campaignId: string | null) {
  revalidatePath(sheetPath(id));
  revalidatePath("/personagens");
  if (campaignId) revalidatePath(`/campanhas/${campaignId}`);
}

function readDraft(form: FormData) {
  try {
    return characterDraftSchema.safeParse(JSON.parse(String(form.get("data") ?? "")));
  } catch {
    return null;
  }
}

/**
 * Cria a ficha (na mesa ou livre). O rascunho pode estar incompleto, mas não pode
 * desrespeitar os limites da mesa (rank ou energia não liberados).
 */
export async function createCharacter(
  campaignId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const back = campaignId ? `/campanhas/${campaignId}/personagens/novo` : "/personagens/novo";
  const { session, supabase } = await requireSession(back);
  const draft = readDraft(form);
  if (!draft) return { status: "error", message: "Não foi possível ler a ficha." };
  if (!draft.success) {
    return { status: "error", message: "Confira a ficha.", fields: fieldErrors(draft.error) };
  }

  if (campaignId) {
    const campaign = await getCampaign(supabase, campaignId, session.userId);
    if (!campaign || campaign.role === "observador")
      return { status: "error", message: "Você não cria personagens nesta mesa." };
  }
  const { ruleset, limits } = await rulesFor(supabase, campaignId);
  const blocked = creationIssues(limits, ruleset, draft.data.choices);
  if (blocked.length > 0) return { status: "error", message: blocked[0]!.message };

  if (campaignId && limits.charactersPerPlayer !== null) {
    const count = await countMyCharactersIn(supabase, campaignId, session.userId);
    if (count >= limits.charactersPerPlayer)
      return {
        status: "error",
        message: `Nesta mesa cada jogador pode ter ${limits.charactersPerPlayer} personagem(ns).`,
      };
  }

  const id = crypto.randomUUID();
  const { error } = await supabase.from("characters").insert({
    id,
    campaign_id: campaignId,
    owner_id: session.userId,
    name: draft.data.name,
    choices: toStoredChoices(draft.data),
  });
  if (error) return { status: "error", message: "Não foi possível salvar. Tente de novo." };

  revalidateCharacter(id, campaignId);
  redirect(`${sheetPath(id)}/editar?salvo=1`);
}

/** Salva o rascunho de uma ficha existente. O banco recusa se ela estiver com o mestre. */
export async function updateCharacter(
  id: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(`${sheetPath(id)}/editar`);
  const draft = readDraft(form);
  if (!draft) return { status: "error", message: "Não foi possível ler a ficha." };
  if (!draft.success) {
    return { status: "error", message: "Confira a ficha.", fields: fieldErrors(draft.error) };
  }
  const found = await getCharacter(supabase, id);
  if (!found) return { status: "error", message: "Ficha não encontrada." };
  const blocked = creationIssues(found.limits, found.ruleset, draft.data.choices);
  if (blocked.length > 0) return { status: "error", message: blocked[0]!.message };

  const { data, error } = await supabase
    .from("characters")
    .update({ name: draft.data.name, choices: toStoredChoices(draft.data) })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0)
    return {
      status: "error",
      message: "A ficha está com o mestre. Retire o envio para editar.",
    };

  revalidateCharacter(id, found.character.campaignId);
  return { status: "ok", message: "Rascunho salvo." };
}

/** Envia a ficha ao mestre. Só passa se o motor de regras e os limites da mesa aprovarem. */
export async function submitCharacter(id: string, _prev: ActionState): Promise<ActionState> {
  const { supabase } = await requireSession(sheetPath(id));
  const found = await getCharacter(supabase, id);
  if (!found) return { status: "error", message: "Ficha não encontrada." };
  const { character, ruleset, limits } = found;
  if (!character.campaignId)
    return { status: "error", message: "Personagem livre não vai para revisão: não há mestre." };

  const issues = [
    ...validateCharacter(ruleset, character.choices),
    ...creationIssues(limits, ruleset, character.choices),
  ];
  if (!canSubmit(issues)) {
    return {
      status: "error",
      message: `Corrija antes de enviar: ${issues.find((i) => i.severity === "erro")?.message}`,
    };
  }

  const { data, error } = await supabase
    .from("characters")
    .update({ status: "pendente" })
    .eq("id", id)
    .in("status", ["rascunho", "ajustes"])
    .select("id");
  if (error || data.length === 0)
    return { status: "error", message: "Não foi possível enviar esta ficha." };

  revalidateCharacter(id, character.campaignId);
  return { status: "ok", message: "Ficha enviada. O mestre foi avisado na fila de revisão." };
}

/** O jogador retira o envio para voltar a editar. */
export async function withdrawCharacter(id: string): Promise<void> {
  const { supabase } = await requireSession(sheetPath(id));
  const { data } = await supabase
    .from("characters")
    .update({ status: "rascunho" })
    .eq("id", id)
    .eq("status", "pendente")
    .select("campaign_id")
    .returns<{ campaign_id: string | null }[]>();
  revalidateCharacter(id, data?.[0]?.campaign_id ?? null);
}

/** Mestre aprova ou pede ajustes, com nota. O banco só aceita isso de mestre da mesa. */
export async function reviewCharacter(
  id: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase } = await requireSession(sheetPath(id));
  const parsed = reviewSchema.safeParse({
    decision: form.get("decision"),
    note: String(form.get("note") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Confira a revisão.", fields: fieldErrors(parsed.error) };
  }

  const status = parsed.data.decision === "aprovar" ? "aprovado" : "ajustes";
  const { data, error } = await supabase
    .from("characters")
    .update({ status, review_note: parsed.data.note })
    .eq("id", id)
    .eq("status", "pendente")
    .select("campaign_id")
    .returns<{ campaign_id: string | null }[]>();
  if (error || !data || data.length === 0)
    return {
      status: "error",
      message: "Só o mestre desta mesa revisa, e só fichas enviadas para revisão.",
    };

  revalidateCharacter(id, data[0]!.campaign_id);
  return {
    status: "ok",
    message: status === "aprovado" ? "Ficha aprovada." : "Ajustes pedidos ao jogador.",
  };
}

/** Apaga a ficha (dono ou mestre) e volta para a lista. */
export async function deleteCharacter(id: string): Promise<void> {
  const { supabase } = await requireSession(sheetPath(id));
  const { data } = await supabase
    .from("characters")
    .delete()
    .eq("id", id)
    .select("campaign_id")
    .returns<{ campaign_id: string | null }[]>();
  const campaignId = data?.[0]?.campaign_id ?? null;
  revalidatePath("/personagens");
  if (campaignId) revalidatePath(`/campanhas/${campaignId}`);
  redirect(campaignId ? `/campanhas/${campaignId}` : "/personagens");
}
