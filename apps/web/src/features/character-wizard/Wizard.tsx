"use client";

import { canSubmit, computeSheet, validateCharacter, type Ruleset } from "@arcano/rules";
import { useMemo, useReducer, useRef, type ReactNode } from "react";
import {
  allowedEnergies,
  allowedRanks,
  creationIssues,
  type CreationRules,
} from "../characters/creation-rules";
import { derivedLabel } from "../characters/labels";
import {
  conceptMissing,
  initialState,
  issuesForStep,
  STEPS,
  wizardReducer,
  type WizardDraft,
  type WizardState,
} from "./state";
import { Portrait } from "../appearance/Portrait";
import {
  AffinityStep,
  AppearanceStep,
  AttributeStep,
  ConceptStep,
  EquipmentStep,
  IssueList,
  OriginStep,
  ReviewStep,
  SkillStep,
  StoryStep,
} from "./steps";
import { TechniquesStep } from "./TechniquesStep";

export interface WizardProps {
  readonly ruleset: Ruleset;
  /** Limites da mesa (ou do personagem livre). Sem limites, vale só o motor de regras. */
  readonly limits?: CreationRules;
  readonly initial?: WizardDraft;
  /** Orientação do mestre mostrada acima das etapas. */
  readonly note?: string;
  /** Rodapé da revisão (salvar, enviar) e barra fixa de salvar; recebem o estado atual. */
  readonly reviewFooter?: (state: WizardState, ready: boolean) => ReactNode;
  readonly saveBar?: (state: WizardState) => ReactNode;
}

export function Wizard({ ruleset, limits, initial, note, reviewFooter, saveBar }: WizardProps) {
  const ranks = limits ? allowedRanks(limits, ruleset) : ruleset.ranks;
  const energies = limits ? allowedEnergies(limits, ruleset) : ruleset.energies;
  const [state, dispatch] = useReducer(
    wizardReducer,
    ranks[0]?.key ?? ruleset.ranks[0]?.key ?? "",
    (rank) => initialState(rank, initial),
  );
  const previousStep = useRef(state.step);

  const sheet = useMemo(() => computeSheet(ruleset, state.choices), [ruleset, state.choices]);
  const issues = useMemo(
    () => [
      ...validateCharacter(ruleset, state.choices),
      ...(limits ? creationIssues(limits, ruleset, state.choices) : []),
    ],
    [ruleset, limits, state.choices],
  );

  const current = STEPS[state.step]!;
  const direction = state.step >= previousStep.current ? 1 : -1;
  previousStep.current = state.step;

  const stepIssues = issuesForStep(issues, current.key);
  const isLast = state.step === STEPS.length - 1;
  const ready = canSubmit(issues) && !conceptMissing(state);
  const step = { ruleset, state, dispatch };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <section>
        {note && (
          <p className="mb-6 whitespace-pre-line rounded-xl border border-ouro-400/30 bg-ouro-400/5 px-4 py-3 text-sm text-white/80">
            <span className="font-medium text-ouro-400">Do mestre: </span>
            {note}
          </p>
        )}
        <ol className="flex flex-wrap gap-2 text-sm">
          {STEPS.map((s, i) => {
            const pending = issuesForStep(issues, s.key).some((x) => x.severity === "erro");
            return (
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
                  {pending && s.key !== "revisao" && (
                    <span className="ml-1 text-sangue-400" aria-label="com pendências">
                      •
                    </span>
                  )}
                </button>
              </li>
            );
          })}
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
            {current.key === "conceito" && <ConceptStep {...step} ranks={ranks} />}
            {current.key === "aparencia" && <AppearanceStep {...step} />}
            {current.key === "origem" && <OriginStep {...step} />}
            {current.key === "afinidades" && <AffinityStep {...step} energies={energies} />}
            {current.key === "atributos" && <AttributeStep {...step} />}
            {current.key === "pericias" && <SkillStep {...step} />}
            {current.key === "tecnicas" && <TechniquesStep {...step} limits={limits} />}
            {current.key === "equipamento" && <EquipmentStep {...step} />}
            {current.key === "historia" && <StoryStep {...step} />}
            {current.key === "revisao" && (
              <ReviewStep
                issues={issues}
                state={state}
                footer={reviewFooter?.(state, ready) ?? <DemoFooter ready={ready} />}
              />
            )}
          </div>
          {current.key !== "revisao" && <IssueList issues={stepIssues} />}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => dispatch({ type: "back" })}
            disabled={state.step === 0}
            className="press rounded-full border border-white/15 px-5 py-2 text-sm disabled:opacity-40"
          >
            Voltar
          </button>
          {saveBar?.(state)}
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
        <div className="flex items-center gap-3">
          <Portrait appearance={state.appearance} className="size-16" />
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg text-arcano-300">
              {state.name.trim() || "Sem nome"}
            </h3>
            <p className="text-white/60">{sheet.rank.name}</p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(sheet.derived).map(([key, value]) => (
            <Stat key={key} label={derivedLabel(key)} value={value} />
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
      <dt className="text-white/60">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </>
  );
}

function DemoFooter({ ready }: { ready: boolean }) {
  return (
    <p className="text-sm text-white/50">
      {ready ? "Ficha pronta. " : ""}Esta é uma demonstração: entre e crie o personagem em uma mesa
      ou como personagem livre para salvar.
    </p>
  );
}
