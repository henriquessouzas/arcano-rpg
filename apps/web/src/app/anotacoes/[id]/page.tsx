import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { buttonGhost } from "@/components/styles";
import { Markdown } from "@/features/library/Markdown";
import { deleteNote, setPinned } from "@/features/notes/actions";
import { visibilityLabel } from "@/features/notes/model";
import { getNote } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/anotacoes/${id}`);
  const note = await getNote(supabase, id, session.userId);
  return { title: note?.title ?? "Anotação" };
}

export default async function AnotacaoPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/anotacoes/${id}`);
  const note = await getNote(supabase, id, session.userId);
  if (!note) notFound();

  const updated = new Date(note.updatedAt).toLocaleString("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
  });

  return (
    <article className="py-12">
      <Link href="/anotacoes" className="text-sm text-pergaminho/50 hover:text-pergaminho">
        ← Anotações
      </Link>
      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">{note.title}</h1>
          <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-pergaminho/50">
            {note.campaignId ? (
              <Link href={`/campanhas/${note.campaignId}`} className="hover:text-pergaminho">
                {note.campaignName ?? "Mesa"}
              </Link>
            ) : (
              <span>Pessoal</span>
            )}
            {note.characterId && note.characterName && (
              <Link href={`/personagens/${note.characterId}`} className="hover:text-pergaminho">
                {note.characterName}
              </Link>
            )}
            <span>
              {note.mine ? visibilityLabel(note.visibility) : `De ${note.authorName ?? "alguém"}`}
            </span>
            <span>Atualizada em {updated}</span>
          </p>
        </div>
        {note.mine && (
          <div className="flex flex-wrap items-center gap-2">
            <form action={setPinned.bind(null, id, !note.pinned)}>
              <button type="submit" className={`${buttonGhost} px-4 py-1`}>
                {note.pinned ? "Desafixar" : "Fixar"}
              </button>
            </form>
            <Link href={`/anotacoes/${id}/editar`} className={`${buttonGhost} px-4 py-1`}>
              Editar
            </Link>
            <form action={deleteNote.bind(null, id)}>
              <ConfirmButton confirmText="Confirmar exclusão">Excluir</ConfirmButton>
            </form>
          </div>
        )}
      </header>
      <div className="mt-6 max-w-3xl">
        {note.body.trim() ? (
          <Markdown source={note.body} />
        ) : (
          <p className="text-pergaminho/40">Sem texto.</p>
        )}
      </div>
    </article>
  );
}
