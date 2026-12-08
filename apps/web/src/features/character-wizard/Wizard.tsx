"use client";

import {
  canSubmit,
  compatibilityStars,
  computeSheet,
  validateCharacter,
  type Issue,
  type Ruleset,
} from "@arcano/rules";
import { useMemo, useReducer, useRef, type ReactNode } from "react";
import {
  conceptMissing,
  initialState,
  issuesForStep,
  STEPS,
  wizardReducer,
  type WizardAction,
  type WizardState,
} from "./state";

interface StepProps {
  readonly ruleset: Ruleset;
  readonly state: WizardState;
  readonly dispatch: (action: WizardAction) => void;
}

export function Wizard({ ruleset }: { ruleset: Ruleset }) {
  const [state, dispatch] = useReducer(wizardReducer, ruleset.ranks[0]?.key ?? "", initialState);
  const previousStep = useRef(state.step);

  const sheet = useMemo(() => computeSheet(ruleset, state.choices), [ruleset, state.choices]);
  const issues = useMemo(() => validateCharacter(ruleset, state.choices), [ruleset, state.choices]);

  const current = STEPS[state.step]!;
  const direction = state.step >= previousStep.current ? 1 : -1;
  previousStep.current = state.step;

  const stepIssues = issuesForStep(issues, current.key);
  const isLast = state.step === STEPS.length - 1;
  const ready = canSubmit(issues) && !conceptMissing(state);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <section>
        <ol className="flex flex-wrap gap-2 text-sm">
          {STEPS.map((s, i) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => dispatch({ type: "go-to", step: i })}
                aria-current={i === state.step ? "step" : undefined}
                className={`press rounded-full border px-3 py-1 ${
                  i === state.step
                    ? "border-arcano-400 bg-arcano-500/20 text-white"
                    : "border-white/10 text-white/60 hover:text-white"
                }`}
              >
                {i + 1}. {s.title}
              </button>
            </li>
          ))}
        </ol>

        <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div
            className="progress-fill h-full bg-arcano-400"
            style={{ transform: `scaleX(${(state.step + 1) / STEPS.length})` }}
          />
        </div>

        <div
          key={current.key}
          className="step-panel mt-8 rounded-2xl border border-white/10 bg-breu-900/70 p-6"
          style={{ ["--step-from" as string]: `${12 * direction}px` }}
        >
          <h2 className="font-display text-2xl">{current.title}</h2>
          <div className="mt-6">
            {current.key === "conceito" && (
              <ConceptStep ruleset={ruleset} state={state} dispatch={dispatch} />
            )}
            {current.key === "afinidades" && (
              <AffinityStep ruleset={ruleset} state={state} dispatch={dispatch} />
            )}
            {current.key === "atributos" && (
              <AttributeStep ruleset={ruleset} state={state} dispatch={dispatch} />
            )}
            {current.key === "pericias" && (
              <SkillStep ruleset={ruleset} state={state} dispatch={dispatch} />
            )}
            {current.key === "revisao" && (
              <ReviewStep issues={issues} ready={ready} state={state} />
            )}
          </div>
          {current.key !== "revisao" && <IssueList issues={stepIssues} />}
        </div>

        <div className="mt-6 flex justify-between">
          <button
            type="button"
            onClick={() => dispatch({ type: "back" })}
            disabled={state.step === 0}
            className="press rounded-full border border-white/15 px-5 py-2 text-sm disabled:opacity-40"
          >
            Voltar
          </button>
          {!isLast && (
            <button
              type="button"
              onClick={() => dispatch({ type: "next" })}
              className="press rounded-full bg-arcano-500 px-5 py-2 text-sm font-medium hover:bg-arcano-400"
            >
              Próximo
            </button>
          )}
        </div>
      </section>

      <aside className="h-fit rounded-2xl border border-white/10 bg-breu-900/70 p-5 text-sm lg:sticky lg:top-6">
        <h3 className="font-display text-lg text-arcano-300">{state.name.trim() || "Sem nome"}</h3>
        <p className="text-white/60">{sheet.rank.name}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(sheet.derived).map(([key, value]) => (
            <Stat key={key} label={key} value={value} />
          ))}
          {sheet.energies.map((e) => (
            <Stat key={e.key} label={e.name} value={e.pool} />
          ))}
        </dl>
        <p className="mt-4 text-white/60">
          Pontos: {sheet.points.creation.spent}/{sheet.points.creation.available}
        </p>
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="capitalize text-white/60">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-white/70">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "mt-1 w-full rounded-lg border border-white/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400";

function ConceptStep({ ruleset, state, dispatch }: StepProps) {
  return (
    <div className="grid gap-4">
      <Field label="Nome">
        <input
          className={inputClass}
          value={state.name}
          onChange={(e) => dispatch({ type: "set-name", name: e.target.value })}
        />
      </Field>
      <Field label="Conceito em uma frase">
        <textarea
          className={inputClass}
          rows={3}
          value={state.concept}
          onChange={(e) => dispatch({ type: "set-concept", concept: e.target.value })}
        />
      </Field>
      <Field label="Rank">
        <select
          className={inputClass}
          value={state.choices.rank}
          onChange={(e) => dispatch({ type: "set-rank", rank: e.target.value })}
        >
          {ruleset.ranks.map((r) => (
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

function AffinityStep({ ruleset, state, dispatch }: StepProps) {
  const chosen = state.choices.affinities ?? [];
  const [a, b] = chosen;
  const stars = a && b ? compatibilityStars(ruleset, a, b) : undefined;

  return (
    <div>
      <p className="text-sm text-white/70">Escolha até {ruleset.maxAffinities} energias.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {ruleset.energies.map((energy) => {
          const active = chosen.includes(energy.key);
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
                  : "border-white/10 hover:border-white/30"
              }`}
            >
              <span className="block font-medium">{energy.name}</span>
              <span className="text-xs text-white/60">Atributo-chave: {energy.keyAttribute}</span>
            </button>
          );
        })}
      </div>
      {stars !== undefined && (
        <p className="mt-4 text-sm" aria-label={`Compatibilidade: ${stars} de 5`}>
          Compatibilidade: <span className="text-ouro-400">{"★".repeat(stars)}</span>
          <span className="text-white/20">{"★".repeat(5 - stars)}</span>
        </p>
      )}
    </div>
  );
}

function AttributeStep({ ruleset, state, dispatch }: StepProps) {
  const base = state.choices.attributes?.base ?? {};
  const racial = state.choices.attributes?.racial ?? {};
  return (
    <div>
      <p className="text-sm text-white/70">
        Distribua {ruleset.creation.points} pontos. O bônus racial soma no máximo{" "}
        {ruleset.creation.racialAttributeMax}.
      </p>
      <div className="mt-4 grid gap-2">
        <div className="grid grid-cols-[1fr_6rem_6rem] gap-3 text-xs text-white/50">
          <span>Atributo</span>
          <span>Base</span>
          <span>Racial</span>
        </div>
        {ruleset.attributes.map((attr) => (
          <div key={attr.key} className="grid grid-cols-[1fr_6rem_6rem] items-center gap-3">
            <span>
              {attr.name} <span className="text-white/40">({attr.key})</span>
            </span>
            <input
              type="number"
              min={0}
              aria-label={`${attr.name} base`}
              className={inputClass}
              value={base[attr.key] ?? 0}
              onChange={(e) =>
                dispatch({ type: "set-attribute", key: attr.key, value: e.target.valueAsNumber })
              }
            />
            <input
              type="number"
              min={0}
              aria-label={`${attr.name} racial`}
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
  );
}

function SkillStep({ ruleset, state, dispatch }: StepProps) {
  const skills = state.choices.skills ?? {};
  const masteries = Object.keys(ruleset.creation.skills);
  return (
    <div className="grid gap-2">
      <p className="text-sm text-white/70">
        Na criação:{" "}
        {Object.entries(ruleset.creation.skills)
          .map(([mastery, count]) => `${count} ${mastery}`)
          .join(", ")}
        .
      </p>
      {ruleset.skills.map((skill) => (
        <div key={skill.key} className="grid grid-cols-[1fr_10rem] items-center gap-3">
          <span>
            {skill.name} <span className="text-xs text-white/40">{skill.group}</span>
          </span>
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
                {m}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}

function ReviewStep({
  issues,
  ready,
  state,
}: {
  issues: readonly Issue[];
  ready: boolean;
  state: WizardState;
}) {
  return (
    <div>
      {state.concept && <p className="italic text-white/70">“{state.concept}”</p>}
      {conceptMissing(state) && (
        <p className="mt-4 text-sm text-ouro-400">Falta o nome do personagem (etapa Conceito).</p>
      )}
      <IssueList issues={issues} />
      {issues.length === 0 && (
        <p className="mt-4 text-sm text-white/70">Nenhum problema encontrado.</p>
      )}
      <button
        type="button"
        disabled={!ready}
        className="press mt-6 rounded-full bg-arcano-500 px-6 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-40"
        title={ready ? undefined : "Corrija os erros antes de enviar"}
      >
        Enviar para o mestre
      </button>
      <p className="mt-2 text-xs text-white/40">
        Demonstração: o envio chega com o login de jogadores.
      </p>
    </div>
  );
}

function IssueList({ issues }: { issues: readonly Issue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="mt-6 grid gap-2 text-sm" aria-live="polite">
      {issues.map((issue) => (
        <li
          key={`${issue.code}-${issue.path ?? ""}`}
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
