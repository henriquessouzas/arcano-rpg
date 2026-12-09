"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { parseNoteForm } from "./model";

// A RLS garante autoria, mesa e personagem; aqui validamos e damos mensagens claras.

function refresh(id?: string) {
  revalidatePath("/anotacoes");
  revalidatePath("/jogador");
  if (id) revalidatePath(`/anotacoes/${id}`);
}

/** Cria ou atualiza uma anotação. Sem `noteId`, cria. */
export async function saveNote(
  noteId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { session, supabase } = await requireSession(
    noteId ? `/anotacoes/${noteId}/editar` : "/anotacoes/nova",
  );

  const parsed = parseNoteForm(form);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { status: "error", message: "Confira os campos.", fields };
  }
  const n = parsed.data;
  const row = {
    title: n.title,
    body: n.body,
    campaign_id: n.campaignId,
    character_id: n.characterId,
    visibility: n.visibility,
    pinned: n.pinned,
  };

  let id = noteId;
  if (id) {
    const { error, count } = await supabase
      .from("notes")
      .update(row, { count: "exact" })
      .eq("id", id)
      .eq("author_id", session.userId);
    if (error || count === 0)
      return {
        status: "error",
        message: "Não foi possível salvar: confira a mesa e o personagem.",
      };
    await supabase.from("note_shares").delete().eq("note_id", id);
  } else {
    const { data, error } = await supabase
      .from("notes")
      .insert({ ...row, author_id: session.userId })
      .select("id")
      .single<{ id: string }>();
    if (error || !data)
      return { status: "error", message: "Não foi possível criar: confira a mesa e o personagem." };
    id = data.id;
  }

  if (n.shareWith.length > 0) {
    const { error } = await supabase
      .from("note_shares")
      .insert(n.shareWith.map((user_id) => ({ note_id: id, user_id })));
    if (error)
      return {
        status: "error",
        message: "A anotação foi salva, mas só dá para compartilhar com quem é da mesa.",
      };
  }

  refresh(id);
  redirect(`/anotacoes/${id}`);
}

export async function deleteNote(noteId: string): Promise<void> {
  const { session, supabase } = await requireSession(`/anotacoes/${noteId}`);
  await supabase.from("notes").delete().eq("id", noteId).eq("author_id", session.userId);
  refresh();
  redirect("/anotacoes");
}

export async function setPinned(noteId: string, pinned: boolean): Promise<void> {
  const { session, supabase } = await requireSession(`/anotacoes/${noteId}`);
  await supabase.from("notes").update({ pinned }).eq("id", noteId).eq("author_id", session.userId);
  refresh(noteId);
}
