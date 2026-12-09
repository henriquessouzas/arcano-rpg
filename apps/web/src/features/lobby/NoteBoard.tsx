"use client";

import { useState, useTransition } from "react";
import { addNote, deleteNote } from "./actions";
import { MAX_NOTE, NOTE_COLORS, noteBg, type LobbyNote, type NoteColor } from "./model";

/** Mural de bilhetes: ficam pregados entre as sessões. */
export function NoteBoard({
  campaignId,
  notes,
  names,
  me,
  gm,
  canWrite,
  open,
  onOpenChange,
  onAdded,
  onRemoved,
}: {
  campaignId: string;
  notes: readonly LobbyNote[];
  names: Readonly<Record<string, string>>;
  me: string;
  gm: boolean;
  canWrite: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (n: LobbyNote) => void;
  onRemoved: (id: string) => void;
}) {
  const [body, setBody] = useState("");
  const [color, setColor] = useState<NoteColor>("amarelo");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await addNote(campaignId, body, color);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setBody("");
      onAdded(r.value);
    });
  }

  function remove(id: string) {
    start(async () => {
      if (await deleteNote(campaignId, id)) onRemoved(id);
    });
  }

  return (
    <details
      open={open}
      onToggle={(e) => onOpenChange((e.currentTarget as HTMLDetailsElement).open)}
      className="rounded-xl border border-pergaminho/10 bg-breu-900/70 p-4"
    >
      <summary className="cursor-pointer font-display text-base">Mural ({notes.length})</summary>
      {canWrite && (
        <form onSubmit={pin} className="mt-3 grid gap-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={MAX_NOTE}
            rows={3}
            placeholder="Um recado para a mesa"
            aria-label="Texto do bilhete"
            className="rounded-lg border border-pergaminho/10 bg-breu-950 px-2 py-1.5 text-sm"
          />
          <div className="flex items-center gap-1.5">
            {NOTE_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setColor(c.key)}
                aria-label={c.label}
                aria-pressed={color === c.key}
                className={`size-6 rounded ${color === c.key ? "ring-2 ring-white" : ""}`}
                style={{ background: c.bg }}
              />
            ))}
            <button
              type="submit"
              disabled={pending || !body.trim()}
              className="press ml-auto rounded-md bg-arcano-500 text-breu-950 hover:bg-arcano-400 px-3 py-1 text-sm font-medium disabled:opacity-50"
            >
              Pregar
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs text-sangue-300">
              {error}
            </p>
          )}
        </form>
      )}
      <ul className="mt-3 grid gap-2">
        {notes.length === 0 && <li className="text-sm text-pergaminho/50">O mural está vazio.</li>}
        {notes.map((n) => (
          <li
            key={n.id}
            className="rounded-md p-2 text-sm text-breu-950 shadow"
            style={{ background: noteBg(n.color) }}
          >
            <p className="whitespace-pre-line break-words">{n.body}</p>
            <div className="mt-1 flex items-center justify-between text-xs text-black/50">
              <span>
                {n.authorId === me ? "Você" : (names[n.authorId] ?? "Alguém")} ·{" "}
                {new Date(n.createdAt).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "short",
                })}
              </span>
              {(n.authorId === me || gm) && (
                <button type="button" onClick={() => remove(n.id)} className="hover:text-black">
                  Tirar
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
