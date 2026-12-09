"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { buttonGhost } from "@/components/styles";
import { savePlan } from "./actions";
import {
  CHECKLIST_SUGGESTIONS,
  formatMinutes,
  move,
  plannedMinutes,
  progress,
  SCENE_KINDS,
  type CheckItem,
  type Plan,
  type Scene,
  type SceneKind,
} from "./model";

const newId = () => crypto.randomUUID();
const small =
  "press rounded-full px-2 py-1 text-xs text-pergaminho/60 hover:text-pergaminho disabled:opacity-30";

/**
 * O planejamento da sessão: objetivo, cenas em ordem, lista de preparo, notas secretas e o
 * rascunho do resumo. Tudo é salvo de uma vez, como um documento.
 */
export function PlanEditor({
  campaignId,
  sessionId,
  initial,
}: {
  campaignId: string;
  sessionId: string;
  initial: Plan;
}) {
  const [state, action] = useActionState(savePlan.bind(null, campaignId, sessionId), idle);
  const [plan, setPlan] = useState<Plan>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const json = JSON.stringify(plan);
  const dirty = json !== saved;
  // só conta como salvo o que o servidor aceitou
  const submitted = useRef(saved);
  useEffect(() => {
    if (state.status === "ok") setSaved(submitted.current);
  }, [state]);

  const set = <K extends keyof Plan>(key: K, value: Plan[K]) =>
    setPlan((p) => ({ ...p, [key]: value }));
  const setScene = (i: number, patch: Partial<Scene>) =>
    set(
      "scenes",
      plan.scenes.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    );
  const setItem = (i: number, patch: Partial<CheckItem>) =>
    set(
      "checklist",
      plan.checklist.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    );

  const minutes = plannedMinutes(plan.scenes);
  const scenesDone = progress(plan.scenes);
  const prep = progress(plan.checklist);
  const missingSuggestions = useMemo(
    () => CHECKLIST_SUGGESTIONS.filter((s) => !plan.checklist.some((c) => c.text === s)),
    [plan.checklist],
  );

  return (
    <form
      action={(form) => {
        submitted.current = json;
        return action(form);
      }}
      className="grid gap-8"
    >
      <input type="hidden" name="plan" value={json} />

      <section className="grid gap-2">
        <h2 className="font-display text-xl">Objetivo</h2>
        <p className="text-sm text-pergaminho/50">
          O que esta sessão precisa entregar para a história.
        </p>
        <textarea
          value={plan.goal}
          onChange={(e) => set("goal", e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="Ex.: o grupo descobre quem mandou a carta e chega à torre."
          className={inputClass}
        />
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl">Cenas</h2>
          <p className="text-sm text-pergaminho/60">
            {scenesDone.done}/{scenesDone.total} jogadas · {formatMinutes(minutes)} previstos
          </p>
        </div>
        {plan.scenes.length === 0 && (
          <p className="text-sm text-pergaminho/50">
            Nenhuma cena ainda. Monte a sessão em blocos: chegada, conflito, revelação…
          </p>
        )}
        <ol className="grid gap-3">
          {plan.scenes.map((s, i) => (
            <li
              key={s.id}
              className={`rounded-xl border p-4 ${
                s.done
                  ? "border-emerald-400/30 bg-emerald-400/5"
                  : "border-pergaminho/10 bg-breu-950/60"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-6 text-sm text-pergaminho/40">{i + 1}.</span>
                <input
                  aria-label={`Título da cena ${i + 1}`}
                  value={s.title}
                  maxLength={120}
                  onChange={(e) => setScene(i, { title: e.target.value })}
                  placeholder="Título da cena"
                  className={`${inputClass} mt-0 min-w-0 flex-1`}
                />
                <select
                  aria-label={`Tipo da cena ${i + 1}`}
                  value={s.kind}
                  onChange={(e) => setScene(i, { kind: e.target.value as SceneKind })}
                  className={`${inputClass} mt-0 w-auto`}
                >
                  {SCENE_KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.label}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1 text-sm text-pergaminho/60">
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={5}
                    aria-label={`Minutos da cena ${i + 1}`}
                    value={s.minutes}
                    onChange={(e) =>
                      setScene(i, {
                        minutes: Math.max(0, Math.min(600, Number(e.target.value) || 0)),
                      })
                    }
                    className={`${inputClass} mt-0 w-20`}
                  />
                  min
                </label>
              </div>
              <textarea
                aria-label={`Notas da cena ${i + 1}`}
                value={s.notes}
                maxLength={2000}
                rows={2}
                onChange={(e) => setScene(i, { notes: e.target.value })}
                placeholder="NPCs, falas, pistas, o que pode dar errado…"
                className={`${inputClass} text-sm`}
              />
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <label className="mr-auto flex items-center gap-2 text-sm text-pergaminho/70">
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={(e) => setScene(i, { done: e.target.checked })}
                  />
                  Jogada
                </label>
                <button
                  type="button"
                  className={small}
                  disabled={i === 0}
                  onClick={() => set("scenes", move(plan.scenes, i, -1))}
                >
                  ↑ Subir
                </button>
                <button
                  type="button"
                  className={small}
                  disabled={i === plan.scenes.length - 1}
                  onClick={() => set("scenes", move(plan.scenes, i, 1))}
                >
                  ↓ Descer
                </button>
                <button
                  type="button"
                  className={`${small} hover:text-sangue-400`}
                  onClick={() =>
                    set(
                      "scenes",
                      plan.scenes.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className={`${buttonGhost} justify-self-start`}
          disabled={plan.scenes.length >= 40}
          onClick={() =>
            set("scenes", [
              ...plan.scenes,
              { id: newId(), title: "", kind: "outro", minutes: 30, notes: "", done: false },
            ])
          }
        >
          + Adicionar cena
        </button>
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl">Preparo</h2>
          <p className="text-sm text-pergaminho/60">
            {prep.done}/{prep.total} feitos
          </p>
        </div>
        <ul className="grid gap-2">
          {plan.checklist.map((c, i) => (
            <li key={c.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label={`Feito: ${c.text || "item"}`}
                checked={c.done}
                onChange={(e) => setItem(i, { done: e.target.checked })}
              />
              <input
                aria-label={`Item de preparo ${i + 1}`}
                value={c.text}
                maxLength={200}
                onChange={(e) => setItem(i, { text: e.target.value })}
                className={`${inputClass} mt-0 flex-1 ${c.done ? "text-pergaminho/40 line-through" : ""}`}
              />
              <button
                type="button"
                className={`${small} hover:text-sangue-400`}
                aria-label={`Remover ${c.text || "item"}`}
                onClick={() =>
                  set(
                    "checklist",
                    plan.checklist.filter((_, j) => j !== i),
                  )
                }
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonGhost}
            disabled={plan.checklist.length >= 60}
            onClick={() =>
              set("checklist", [...plan.checklist, { id: newId(), text: "", done: false }])
            }
          >
            + Item
          </button>
          {missingSuggestions.map((text) => (
            <button
              key={text}
              type="button"
              disabled={plan.checklist.length >= 60}
              className="press rounded-md border border-dashed border-pergaminho/15 px-3 py-1 text-xs text-pergaminho/60 hover:border-pergaminho/30 hover:text-pergaminho"
              onClick={() =>
                set("checklist", [...plan.checklist, { id: newId(), text, done: false }])
              }
            >
              + {text}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-2">
        <h2 className="font-display text-xl">Notas secretas</h2>
        <p className="text-sm text-pergaminho/50">Só você e os co-mestres leem.</p>
        <textarea
          value={plan.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={6}
          maxLength={50000}
          placeholder="Segredos, estatísticas de inimigos, o que acontece se o grupo fugir…"
          className={inputClass}
        />
      </section>

      <section className="grid gap-2">
        <h2 className="font-display text-xl">Resumo para a mesa</h2>
        <p className="text-sm text-pergaminho/50">
          Rascunho do que aconteceu. Os jogadores só veem depois que você publicar (abaixo).
        </p>
        <textarea
          value={plan.recapDraft}
          onChange={(e) => set("recapDraft", e.target.value)}
          rows={6}
          maxLength={20000}
          placeholder="Aceita Markdown."
          className={inputClass}
        />
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-4 rounded-full border border-pergaminho/10 bg-breu-900/90 px-4 py-2 backdrop-blur">
        <SubmitButton pendingText="Salvando…">Salvar plano</SubmitButton>
        <span className="text-sm text-pergaminho/50">
          {dirty ? "Alterações não salvas" : "Tudo salvo"}
        </span>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
