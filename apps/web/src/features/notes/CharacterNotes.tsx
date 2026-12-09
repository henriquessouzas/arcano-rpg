import Link from "next/link";
import { filterNotes } from "./model";
import { NoteCard } from "./NoteCard";
import type { Note } from "./queries";

/** Anotações do dono sobre um personagem, no fim da ficha. */
export function CharacterNotes({ characterId, notes }: { characterId: string; notes: Note[] }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-xl">Minhas anotações</h2>
        <Link
          href={`/anotacoes/nova?personagem=${characterId}`}
          className="text-sm text-arcano-300 hover:text-white"
        >
          Nova anotação sobre este personagem
        </Link>
      </div>
      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-white/50">
          Diário, objetivos, segredos, contatos: escreva o que quiser lembrar.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {filterNotes(notes, {}).map((n) => (
            <li key={n.id}>
              <NoteCard note={n} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
