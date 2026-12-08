"use client";

import { EFFECT_KEYS, EFFECTS, type EffectKey } from "@arcano/fx";
import { assessTechnique, DiceError, type BudgetReport, type Ruleset } from "@arcano/rules";
import { useMemo, useState } from "react";
import { EffectCanvas } from "./EffectCanvas";
import { paletteForEnergy } from "./palette";

const VERDICT: Record<BudgetReport["verdict"], { text: string; className: string }> = {
  abaixo: { text: "Abaixo da curva", className: "border-sky-400/40 bg-sky-400/10 text-sky-300" },
  dentro: {
    text: "Dentro da curva",
    className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  },
  acima: {
    text: "Acima da curva",
    className: "border-sangue-400/40 bg-sangue-400/10 text-sangue-400",
  },
  "sem-referencia": {
    text: "Sem referência",
    className: "border-white/15 bg-white/5 text-white/70",
  },
};

const inputClass =
  "mt-1 w-full rounded-lg border border-white/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400";

function assess(ruleset: Ruleset, draft: Parameters<typeof assessTechnique>[1]) {
  try {
    return { report: assessTechnique(ruleset, draft) };
  } catch (error) {
    if (error instanceof DiceError) return { error: error.message };
    throw error;
  }
}

export function TechniqueForge({ ruleset }: { ruleset: Ruleset }) {
  const [name, setName] = useState("Explosão arcana");
  const [energy, setEnergy] = useState(ruleset.energies[0]?.key ?? "");
  const [form, setForm] = useState<EffectKey>("explosao");
  const [rank, setRank] = useState(ruleset.ranks[0]?.key ?? "");
  const [damage, setDamage] = useState("2d8");
  const [cost, setCost] = useState(10);
  const [area, setArea] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const palette = useMemo(() => paletteForEnergy(energy), [energy]);
  const result = assess(ruleset, {
    rank,
    damage: damage.trim() || undefined,
    cost,
    area,
    cooldown,
  });
  const budget = ruleset.techniqueBudget[rank];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <form
        className="grid gap-4 rounded-2xl border border-white/10 bg-breu-900/70 p-6"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="block">
          <span className="text-sm text-white/70">Nome</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm text-white/70">Energia</span>
            <select
              className={inputClass}
              value={energy}
              onChange={(e) => setEnergy(e.target.value)}
            >
              {ruleset.energies.map((en) => (
                <option key={en.key} value={en.key}>
                  {en.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm text-white/70">Rank</span>
            <select className={inputClass} value={rank} onChange={(e) => setRank(e.target.value)}>
              {ruleset.ranks.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset>
          <legend className="text-sm text-white/70">Forma</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {EFFECT_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={form === key}
                onClick={() => setForm(key)}
                className={`press rounded-xl border px-3 py-2 text-left text-sm ${
                  form === key
                    ? "border-arcano-400 bg-arcano-500/15"
                    : "border-white/10 hover:border-white/30"
                }`}
              >
                <span className="block font-medium">{EFFECTS[key].name}</span>
                <span className="text-xs text-white/60">{EFFECTS[key].description}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-sm text-white/70">Dano</span>
            <input
              className={inputClass}
              value={damage}
              onChange={(e) => setDamage(e.target.value)}
              placeholder="ex.: 3d8+2"
            />
          </label>
          <label className="block">
            <span className="text-sm text-white/70">Custo</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={cost}
              onChange={(e) => setCost(Math.max(0, e.target.valueAsNumber || 0))}
            />
          </label>
          <label className="block">
            <span className="text-sm text-white/70">Recarga (turnos)</span>
            <input
              type="number"
              min={0}
              className={inputClass}
              value={cooldown}
              onChange={(e) => setCooldown(Math.max(0, e.target.valueAsNumber || 0))}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={area}
            onChange={(e) => setArea(e.target.checked)}
            className="accent-arcano-500"
          />
          Atinge uma área
        </label>
      </form>

      <aside className="grid h-fit gap-4">
        <EffectCanvas effect={form} palette={palette} label={`Prévia da técnica ${name}`} />

        <section
          className="rounded-2xl border border-white/10 bg-breu-900/70 p-5 text-sm"
          aria-live="polite"
        >
          <h2 className="font-display text-lg text-arcano-300">{name.trim() || "Sem nome"}</h2>
          {"error" in result ? (
            <p className="mt-3 text-sangue-400">{result.error}</p>
          ) : (
            <>
              <p
                className={`mt-3 inline-block rounded-full border px-3 py-1 ${VERDICT[result.report.verdict].className}`}
              >
                {VERDICT[result.report.verdict].text}
                {result.report.verdict !== "sem-referencia" &&
                  ` · ${Math.round(result.report.ratio * 100)}%`}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-y-1">
                <dt className="text-white/60">Dano médio</dt>
                <dd className="text-right tabular-nums">
                  {result.report.expected.damage.toFixed(1)}
                </dd>
                {budget && (
                  <>
                    <dt className="text-white/60">Referência do rank</dt>
                    <dd className="text-right tabular-nums">
                      {budget.dice} por {budget.cost}
                    </dd>
                  </>
                )}
              </dl>
              <p className="mt-4 text-xs text-white/40">
                O mestre pode aprovar fora da curva; o aviso só deixa a decisão visível.
              </p>
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
