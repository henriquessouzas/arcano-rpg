"use client";

import { SCENE_KEYS, SCENES, TIMES, WEATHERS } from "@arcano/lobby";
import type { LobbyState } from "./model";

const select =
  "rounded-lg border border-pergaminho/10 bg-breu-950 px-2 py-1.5 text-sm text-pergaminho";

/** O mestre muda cenário, hora e clima; todos veem na hora. */
export function GmControls({
  state,
  onChange,
}: {
  state: LobbyState;
  onChange: (patch: Partial<LobbyState>) => void;
}) {
  return (
    <section className="rounded-xl border border-arcano-500/30 bg-breu-900/70 p-4">
      <h2 className="font-display text-base">Ambiente (só o mestre)</h2>
      <div className="mt-2 grid gap-2">
        <label className="grid gap-1 text-xs text-pergaminho/60">
          Cenário
          <select
            value={state.scene}
            onChange={(e) => onChange({ scene: e.target.value as LobbyState["scene"] })}
            className={select}
          >
            {SCENE_KEYS.map((k) => (
              <option key={k} value={k}>
                {SCENES[k].label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-pergaminho/40">{SCENES[state.scene].description}</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs text-pergaminho/60">
            Hora
            <select
              value={state.time}
              onChange={(e) => onChange({ time: e.target.value as LobbyState["time"] })}
              className={select}
            >
              {TIMES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-pergaminho/60">
            Clima
            <select
              value={state.weather}
              onChange={(e) => onChange({ weather: e.target.value as LobbyState["weather"] })}
              className={select}
            >
              {WEATHERS.map((w) => (
                <option key={w.key} value={w.key}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!SCENES[state.scene].outdoor && state.weather !== "limpo" && (
          <p className="text-xs text-pergaminho/40">
            Cenário coberto: o clima só aparece ao ar livre.
          </p>
        )}
      </div>
    </section>
  );
}
