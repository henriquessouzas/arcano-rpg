import Link from "next/link";
import { excerpt, visibilityLabel } from "./model";
import type { Note } from "./queries";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });

/** Cartão de anotação: título, onde mora, quem lê e o começo do texto. */
export function NoteCard({ note }: { note: Note }) {
  const where = [note.campaignName ?? "Pessoal", note.characterName].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/anotacoes/${note.id}`}
      className="lift flex h-full flex-col gap-2 card rounded-xl p-4 hover:border-pergaminho/25"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium leading-snug">
          {note.pinned && note.mine && (
            <span className="mr-1 text-arcano-300" aria-label="Fixada">
              ◆
            </span>
          )}
          {note.title}
        </h3>
        <span className="shrink-0 text-xs text-pergaminho/40">{date(note.updatedAt)}</span>
      </div>
      <p className="text-xs text-pergaminho/50">
        {where}
        {" · "}
        {note.mine ? visibilityLabel(note.visibility) : `de ${note.authorName ?? "alguém"}`}
      </p>
      {note.body.trim() && <p className="text-sm text-pergaminho/70">{excerpt(note.body)}</p>}
    </Link>
  );
}
