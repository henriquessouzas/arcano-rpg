"use client";

import { isEffectKey, type EffectKey } from "@arcano/fx";
import {
  castCost,
  learningInfo,
  ranksAbove,
  type Ruleset,
  type Technique,
  type TechniqueOwner,
} from "@arcano/rules";
import { useState, type ReactNode } from "react";
import { budgetOf, VerdictBadge } from "./BudgetPanel";
import { EffectCanvas } from "./EffectCanvas";
import {
  ACTION_LABEL,
  costText,
  effectText,
  energyText,
  KIND_LABEL,
  reachText,
  STATUS_LABEL,
} from "./labels";
import { paletteForTechnique } from "./palette";

/** Resumo de uma técnica: o que é, o que faz, quanto custa e, se pedido, a régua do rank. */
export function TechniqueCard({
  ruleset,
  technique: t,
  owner,
  showBudget = false,
  actions,
}: {
  ruleset: Ruleset;
  technique: Technique;
  owner?: TechniqueOwner;
  showBudget?: boolean;
  actions?: ReactNode;
}) {
  const [playing, setPlaying] = useState(false);
  const rank = ruleset.ranks.find((r) => r.key === t.rank)?.name ?? t.rank;
  const above = owner ? ranksAbove(ruleset, t, owner.rank) : 0;
  const learning = owner ? learningInfo(ruleset, t, owner.affinities) : undefined;
  const effect: EffectKey = isEffectKey(t.effect) ? t.effect : "projetil";
  const status =
    t.status === "aprendendo" && learning
      ? `${STATUS_LABEL.aprendendo} ${t.progress}/${learning.progressNeeded}`
      : STATUS_LABEL[t.status];

  return (
    <article className="grid gap-3 rounded-xl border border-pergaminho/10 bg-breu-950/60 p-4 text-sm">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg leading-tight">{t.name || "Sem nome"}</h3>
          <p className="text-pergaminho/50">
            {KIND_LABEL[t.kind]} · {energyText(ruleset, t)} · {rank}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {t.supreme && (
            <span className="rounded-full border border-ouro-400/40 bg-ouro-400/10 px-2 py-0.5 text-ouro-400">
              Suprema
            </span>
          )}
          <span
            className={`rounded-full border px-2 py-0.5 ${
              t.status === "dominada"
                ? "border-emerald-400/40 text-emerald-300"
                : "border-pergaminho/15 text-pergaminho/70"
            }`}
          >
            {status}
          </span>
          {above > 0 && t.status !== "teoria" && (
            <span className="rounded-full border border-sangue-400/40 px-2 py-0.5 text-sangue-400">
              Acima do rank
            </span>
          )}
        </div>
      </header>

      <p className="text-pergaminho/70">
        {ACTION_LABEL[t.action]} · {reachText(t)}
        {t.preparation ? " · prepara 1 turno" : ""}
      </p>
      <p>{effectText(ruleset, t)}</p>
      <p className="text-pergaminho/60">
        {costText(t)}
        {above > 0 && owner && t.status !== "teoria"
          ? ` (para este personagem: ${castCost(ruleset, t, owner.rank)})`
          : ""}
      </p>
      {t.description && (
        <p className="whitespace-pre-line leading-relaxed text-pergaminho/70">{t.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {showBudget && <VerdictBadge report={budgetOf(ruleset, t)} />}
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-expanded={playing}
          className="press rounded-md border border-pergaminho/15 px-3 py-1 text-xs hover:border-arcano-400"
        >
          {playing ? "Esconder animação" : "Ver animação"}
        </button>
        {actions}
      </div>
      {playing && (
        <div className="max-w-xs">
          <EffectCanvas
            effect={effect}
            palette={paletteForTechnique(t)}
            label={`Animação da técnica ${t.name}`}
          />
        </div>
      )}
    </article>
  );
}
