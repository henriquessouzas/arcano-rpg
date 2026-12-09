import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoteEditor } from "@/features/notes/NoteEditor";
import { editorOptions, getNote } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Editar anotação" };

type Props = { params: Promise<{ id: string }> };

export default async function EditarAnotacaoPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/anotacoes/${id}/editar`);
  const [note, options] = await Promise.all([
    getNote(supabase, id, session.userId),
    editorOptions(supabase, session.userId),
  ]);
  // só quem escreveu edita
  if (!note || !note.mine) notFound();

  return (
    <div className="grid gap-6 py-12">
      <header>
        <Link
          href={`/anotacoes/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {note.title}
        </Link>
        <h1 className="mt-3 font-display text-3xl">Editar anotação</h1>
      </header>
      <NoteEditor
        noteId={id}
        options={options}
        initial={{
          title: note.title,
          body: note.body,
          campaignId: note.campaignId,
          characterId: note.characterId,
          visibility: note.visibility,
          pinned: note.pinned,
          shareWith: note.shareWith,
        }}
      />
    </div>
  );
}
