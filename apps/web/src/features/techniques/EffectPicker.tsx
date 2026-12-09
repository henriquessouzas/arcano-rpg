"use client";

import { EFFECT_GROUPS, EFFECT_KEYS, EFFECTS, type EffectGroup, type EffectKey } from "@arcano/fx";
import { useState } from "react";

const GROUPS = Object.entries(EFFECT_GROUPS) as [EffectGroup, string][];

/** Escolha da animação: primeiro o tipo, depois o efeito, com a descrição de cada um. */
export function EffectPicker({
  value,
  onChange,
}: {
  value: EffectKey;
  onChange: (key: EffectKey) => void;
}) {
  const [group, setGroup] = useState<EffectGroup>(EFFECTS[value].group);
  const keys = EFFECT_KEYS.filter((k) => EFFECTS[k].group === group);

  return (
    <div className="grid gap-3">
      <div role="tablist" aria-label="Tipos de animação" className="flex flex-wrap gap-2">
        {GROUPS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={group === key}
            onClick={() => setGroup(key)}
            className={`press rounded-full border px-3 py-1 text-xs ${
              group === key
                ? "border-arcano-400 bg-arcano-500/20 text-white"
                : "border-white/10 text-white/60 hover:text-white"
            }`}
          >
            {label}
            {EFFECTS[value].group === key && <span aria-hidden> •</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={`press rounded-xl border px-3 py-2 text-left text-sm ${
              value === key
                ? "border-arcano-400 bg-arcano-500/15"
                : "border-white/10 hover:border-white/30"
            }`}
          >
            <span className="block font-medium">{EFFECTS[key].name}</span>
            <span className="text-xs text-white/60">{EFFECTS[key].description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
