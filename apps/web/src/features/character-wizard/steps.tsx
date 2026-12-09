"use client";

import { compatibilityStars, type Issue, type Ruleset } from "@arcano/rules";
import { useState, type ReactNode } from "react";
import { buttonGhost, inputClass } from "@/components/form";
import { AppearanceEditor } from "@/features/appearance/AppearanceEditor";
import { masteryLabel } from "@/features/characters/labels";
import { paletteForEnergy } from "@/features/techniques/palette";
import { conceptMissing, type WizardAction, type WizardState } from "./state";

export interface StepProps {
  readonly ruleset: Ruleset;
  readonly state: WizardState;
  readonly dispatch: (action: WizardAction) => void;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-pergaminho/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-pergaminho/40">{hint}</span>}
    </label>
  );
}

/** Brilho sugerido: as afinidades do personagem primeiro, depois as outras energias. */
function glowSwatches(ruleset: Ruleset, affinities: readonly string[]) {
  const ordered = [
    ...ruleset.energies.filter((e) => affinities.includes(e.key)),
    ...ruleset.energies.filter((e) => !affinities.includes(e.key)),
  ];
  return ordered.map((e) => ({ hex: paletteForEnergy(e.key)[4] ?? "#9a48ec", label: e.name }));
}

export function AppearanceStep({ ruleset, state, dispatch }: StepProps) {
  return (
    <AppearanceEditor
      appearance={state.appearance}
      name={state.name.trim() || undefined}
      glowSwatches={glowSwatches(ruleset, state.choices.affinities ?? [])}
      onChange={(patch) => dispatch({ type: "set-appearance", patch })}
    />
  );
}

export function ConceptStep({ state, dispatch, ranks }: StepProps & { ranks: Ruleset["ranks"] }) {
  return (
    <div className="grid gap-4">
      <Field label="Nome">
        <input
          className={inputClass}
          maxLength={80}
          value={state.name}
          onChange={(e) => dispatch({ type: "set-name", name: e.target.value })}
        />
      </Field>
      <Field label="Conceito em uma frase" hint="Quem é, o que quer, o que a move.">
        <textarea
          className={inputClass}
          rows={3}
          maxLength={280}
          value={state.story.concept}
          onChange={(e) => dispatch({ type: "set-story", field: "concept", value: e.target.value })}
        />
      </Field>
      <Field
        label="Rank inicial"
        hint={ranks.length === 1 ? "Esta mesa cria personagens só neste rank." : undefined}
      >
        <select
          className={inputClass}
          value={state.choices.rank}
          onChange={(e) => dispatch({ type: "set-rank", rank: e.target.value })}
        >
          {ranks.map((r) => (
            <option key={r.key} value={r.key}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>
      {conceptMissing(state) && <p className="text-sm text-ouro-400">Dê um nome ao personagem.</p>}
    </div>
  );
}

export function OriginStep({ ruleset, state, dispatch }: StepProps) {
  const racial = state.choices.attributes?.racial ?? {};
  const spent = Object.values(racial).reduce((a, b) => a + b, 0);
  return (
    <div className="grid gap-5">
      <Field
        label="Origem e povo"
        hint="Raça, terra natal, família ou ordem. Combine com o mestre."
      >
        <input
          className={inputClass}
          maxLength={120}
          value={state.story.origin}
          onChange={(e) => dispatch({ type: "set-story", field: "origin", value: e.target.value })}
        />
      </Field>
      <div>
        <p className="text-sm text-pergaminho/70">
          Bônus da origem: até {ruleset.creation.racialAttributeMax} pontos no total, combinados com
          o mestre ({spent}/{ruleset.creation.racialAttributeMax}).
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {ruleset.attributes.map((attr) => (
            <div key={attr.key} className="grid grid-cols-[1fr_6rem] items-center gap-3">
              <span>
                {attr.name} <span className="text-pergaminho/40">({attr.key})</span>
              </span>
              <input
                type="number"
                min={0}
                aria-label={`Bônus de origem em ${attr.name}`}
                className={inputClass}
                value={racial[attr.key] ?? 0}
                onChange={(e) =>
                  dispatch({ type: "set-racial", key: attr.key, value: e.target.valueAsNumber })
                }
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AffinityStep({
  ruleset,
  state,
  dispatch,
  energies,
}: StepProps & { energies: Ruleset["energies"] }) {
  const chosen = state.choices.affinities ?? [];
  const [a, b] = chosen;
  const stars = a && b ? compatibilityStars(ruleset, a, b) : undefined;

  return (
    <div>
      <p className="text-sm text-pergaminho/70">
        Escolha até {ruleset.maxAffinities} energias.
        {energies.length < ruleset.energies.length && " Esta mesa liberou só algumas."}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {energies.map((energy) => {
          const active = chosen.includes(energy.key);
          const attr = ruleset.attributes.find((x) => x.key === energy.keyAttribute);
          return (
            <button
              key={energy.key}
              type="button"
              aria-pressed={active}
              onClick={() =>
                dispatch({
                  type: "toggle-affinity",
                  energy: energy.key,
                  max: ruleset.maxAffinities,
                })
              }
              className={`press lift rounded-xl border p-4 text-left ${
                active
                  ? "border-arcano-400 bg-arcano-500/15"
                  : "border-pergaminho/10 hover:border-pergaminho/30"
              }`}
            >
              <span className="block font-medium">{energy.name}</span>
              <span className="text-xs text-pergaminho/60">
                Atributo-chave: {attr?.name ?? energy.keyAttribute}
              </span>
            </button>
          );
        })}
      </div>
      {stars !== undefined && (
        <p className="mt-4 text-sm" aria-label={`Compatibilidade: ${stars} de 5`}>
          Compatibilidade: <span className="text-ouro-400">{"★".repeat(stars)}</span>
          <span className="text-pergaminho/20">{"★".repeat(5 - stars)}</span>
        </p>
      )}
    </div>
  );
}

export function AttributeStep({ ruleset, state, dispatch }: StepProps) {
  const base = state.choices.attributes?.base ?? {};
  return (
    <div>
      <p className="text-sm text-pergaminho/70">
        Distribua {ruleset.creation.points} pontos. Abaixo de {ruleset.lowAttribute?.below ?? 0} o
        atributo dá desvantagem. Itens raros do equipamento também custam pontos.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {ruleset.attributes.map((attr) => (
          <div key={attr.key} className="grid grid-cols-[1fr_6rem] items-center gap-3">
            <span>
              {attr.name} <span className="text-pergaminho/40">({attr.key})</span>
            </span>
            <input
              type="number"
              min={0}
              max={ruleset.attributeMax}
              aria-label={`${attr.name}`}
              className={inputClass}
              value={base[attr.key] ?? 0}
              onChange={(e) =>
                dispatch({ type: "set-attribute", key: attr.key, value: e.target.valueAsNumber })
              }
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkillStep({ ruleset, state, dispatch }: StepProps) {
  const skills = state.choices.skills ?? {};
  const masteries = Object.keys(ruleset.creation.skills);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const groups = new Map<string, Ruleset["skills"]>();
  for (const skill of ruleset.skills) {
    if (q && !skill.name.toLowerCase().includes(q) && !skill.group.toLowerCase().includes(q))
      continue;
    groups.set(skill.group, [...(groups.get(skill.group) ?? []), skill]);
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm text-pergaminho/70">
        Na criação:{" "}
        {Object.entries(ruleset.creation.skills)
          .map(([mastery, count]) => `${count} ${masteryLabel(mastery).toLowerCase()}`)
          .join(", ")}
        .
      </p>
      <input
        type="search"
        placeholder="Buscar perícia ou grupo"
        aria-label="Buscar perícia"
        className={inputClass}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {[...groups].map(([group, list]) => (
        <fieldset key={group} className="grid gap-2">
          <legend className="mt-2 text-xs uppercase tracking-wider text-pergaminho/40">
            {group}
          </legend>
          {list.map((skill) => (
            <div key={skill.key} className="grid grid-cols-[1fr_10rem] items-center gap-3">
              <span>{skill.name}</span>
              <select
                aria-label={`Maestria em ${skill.name}`}
                className={inputClass}
                value={skills[skill.key] ?? ""}
                onChange={(e) =>
                  dispatch({ type: "set-skill", key: skill.key, mastery: e.target.value || null })
                }
              >
                <option value="">—</option>
                {masteries.map((m) => (
                  <option key={m} value={m}>
                    {masteryLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

export function EquipmentStep({ ruleset, state, dispatch }: StepProps) {
  const items = state.choices.startingEquipment ?? [];
  const costs = ruleset.creation.equipmentCost;
  const forbidden = new Set(ruleset.creation.forbiddenRarities);
  const rarities = [...Object.keys(costs), ...ruleset.creation.forbiddenRarities];
  const [name, setName] = useState("");
  const [rarity, setRarity] = useState("");
  const label = (r: string) =>
    forbidden.has(r) ? `${r} (proibido)` : `${r} (−${costs[r] ?? 0} pontos)`;

  const add = () => {
    dispatch({ type: "add-item", item: { name, rarity } });
    setName("");
    setRarity("");
  };

  return (
    <div className="grid gap-4">
      <p className="text-sm text-pergaminho/70">
        Itens comuns são livres. Raros e acima custam pontos de atributo; alguns são proibidos na
        criação.
      </p>
      {items.length > 0 && (
        <ul className="grid gap-2">
          {items.map((item, i) => (
            <li key={i} className="grid grid-cols-[1fr_12rem_auto] items-center gap-2">
              <input
                aria-label="Nome do item"
                className={inputClass}
                value={item.name}
                onChange={(e) =>
                  dispatch({
                    type: "update-item",
                    index: i,
                    item: { ...item, name: e.target.value },
                  })
                }
              />
              <select
                aria-label={`Raridade de ${item.name}`}
                className={inputClass}
                value={item.rarity ?? ""}
                onChange={(e) =>
                  dispatch({
                    type: "update-item",
                    index: i,
                    item: { name: item.name, rarity: e.target.value },
                  })
                }
              >
                <option value="">comum</option>
                {rarities.map((r) => (
                  <option key={r} value={r}>
                    {label(r)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Remover ${item.name}`}
                className="press px-2 text-pergaminho/60 hover:text-pergaminho"
                onClick={() => dispatch({ type: "remove-item", index: i })}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-[1fr_12rem_auto] items-end gap-2">
        <Field label="Novo item">
          <input
            className={inputClass}
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </Field>
        <Field label="Raridade">
          <select className={inputClass} value={rarity} onChange={(e) => setRarity(e.target.value)}>
            <option value="">comum</option>
            {rarities.map((r) => (
              <option key={r} value={r}>
                {label(r)}
              </option>
            ))}
          </select>
        </Field>
        <button type="button" className={buttonGhost} onClick={add}>
          Adicionar
        </button>
      </div>
    </div>
  );
}

export function StoryStep({ state, dispatch }: StepProps) {
  const text = state.story.backstory;
  return (
    <Field
      label="História"
      hint={`De onde veio, o que perdeu, a quem deve, o que esconde. ${text.length}/4000`}
    >
      <textarea
        className={inputClass}
        rows={12}
        maxLength={4000}
        value={text}
        onChange={(e) => dispatch({ type: "set-story", field: "backstory", value: e.target.value })}
      />
    </Field>
  );
}

export function ReviewStep({
  issues,
  state,
  footer,
}: {
  issues: readonly Issue[];
  state: WizardState;
  footer: ReactNode;
}) {
  return (
    <div>
      {state.story.concept && <p className="italic text-pergaminho/70">“{state.story.concept}”</p>}
      {state.story.origin && (
        <p className="mt-2 text-sm text-pergaminho/60">{state.story.origin}</p>
      )}
      {conceptMissing(state) && (
        <p className="mt-4 text-sm text-ouro-400">Falta o nome do personagem (etapa Conceito).</p>
      )}
      <IssueList issues={issues} />
      {issues.length === 0 && (
        <p className="mt-4 text-sm text-pergaminho/70">Nenhum problema encontrado.</p>
      )}
      <div className="mt-6">{footer}</div>
    </div>
  );
}

export function IssueList({ issues }: { issues: readonly Issue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="mt-6 grid gap-2 text-sm" aria-live="polite">
      {issues.map((issue) => (
        <li
          key={`${issue.code}-${issue.path ?? ""}-${issue.message}`}
          className={`rounded-lg border px-3 py-2 ${
            issue.severity === "erro"
              ? "border-sangue-400/40 bg-sangue-400/10 text-sangue-400"
              : "border-ouro-400/40 bg-ouro-400/10 text-ouro-400"
          }`}
        >
          {issue.message}
        </li>
      ))}
    </ul>
  );
}
