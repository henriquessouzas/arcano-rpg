"use client";

import { useState, useTransition } from "react";
import { rollDice } from "./actions";
import { QUICK_DICE, type LobbyRoll } from "./model";

/** Bandeja de dados: a rolagem é sorteada no servidor e aparece para a mesa toda. */
export function DiceTray({
  campaignId,
  rolls,
  names,
  me,
  canRoll,
  onRolled,
}: {
  campaignId: string;
  rolls: readonly LobbyRoll[];
  names: Readonly<Record<string, string>>;
  me: string;
  canRoll: boolean;
  onRolled: (r: LobbyRoll) => void;
}) {
  const [expr, setExpr] = useState("1d20");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function go(source: string) {
    setError(null);
    start(async () => {
      const r = await rollDice(campaignId, source);
      if (r.ok) onRolled(r.value);
      else setError(r.error);
    });
  }

  return (
    <section className="rounded-xl border border-pergaminho/10 bg-breu-900/70 p-4">
      <h2 className="font-display text-base">Bandeja de dados</h2>
      {canRoll && (
        <>
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK_DICE.map((d) => (
              <button
                key={d}
                type="button"
                disabled={pending}
                onClick={() => go(d)}
                className="press rounded-md border border-pergaminho/10 px-2 py-1 text-xs hover:border-pergaminho/30 disabled:opacity-50"
              >
                {d.slice(1)}
              </button>
            ))}
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              go(expr);
            }}
          >
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              maxLength={60}
              aria-label="Dados para rolar"
              placeholder="2d6+3"
              className="min-w-0 flex-1 rounded-lg border border-pergaminho/10 bg-breu-950 px-2 py-1.5 text-sm"
            />
            <button
              type="submit"
              disabled={pending}
              className="press rounded-md bg-arcano-500 text-breu-950 hover:bg-arcano-400 px-3 py-1.5 text-sm font-medium disabled:opacity-50"
            >
              {pending ? "…" : "Rolar"}
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-1 text-xs text-sangue-300">
              {error}
            </p>
          )}
        </>
      )}
      <ol className="mt-3 grid gap-1.5 text-sm" aria-live="polite">
        {rolls.length === 0 && <li className="text-pergaminho/50">Ninguém rolou ainda.</li>}
        {rolls.slice(0, 8).map((r) => (
          <li key={r.id} className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate">
              <span className="text-pergaminho/60">
                {r.authorId === me ? "Você" : (names[r.authorId] ?? "Alguém")}
              </span>{" "}
              <span className="text-pergaminho/40">{r.expression}</span>
              <span className="block truncate text-xs text-pergaminho/35">
                {r.dice.map((d) => d.value).join(" · ")}
              </span>
            </span>
            <span className="font-display text-lg text-amber-200">{r.total}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
