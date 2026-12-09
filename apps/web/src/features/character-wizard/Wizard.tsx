"use client";

import { canSubmit, computeSheet, validateCharacter, type Ruleset } from "@arcano/rules";
import { useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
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
  PHASES,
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
  const navRef = useRef<HTMLElement>(null);

  // no celular a lista de etapas rola de lado: mantém a etapa atual à vista
  useEffect(() => {
    const here = navRef.current?.querySelector<HTMLElement>('[aria-current="step"]');
    const nav = navRef.current;
    if (!here || !nav || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: here.offsetLeft - nav.clientWidth / 2 + here.offsetWidth / 2 });
  }, [state.step]);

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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="min-w-0">
        {note && (
          <p className="mb-6 whitespace-pre-line rounded-xl border border-ouro-400/30 bg-ouro-400/5 px-4 py-3 text-sm text-pergaminho/80">
            <span className="font-medium text-ouro-400">Do mestre: </span>
            {note}
          </p>
        )}
        <CompactSummary state={state} rank={sheet.rank.name} points={sheet.points.creation} />

        <nav
          ref={navRef}
          aria-label="Etapas"
          className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0"
        >
          {PHASES.map((phase) => (
            <div key={phase.key} className="contents sm:block">
              <p
                className={`hidden text-xs uppercase tracking-wider sm:block ${
                  current.phase === phase.key ? "text-arcano-300" : "text-pergaminho/40"
                }`}
              >
                {phase.title}
              </p>
              <ol className="contents text-sm sm:mt-1.5 sm:flex sm:flex-wrap sm:gap-1.5">
                {STEPS.map((s, i) => {
                  if (s.phase !== phase.key) return null;
                  const pending = issuesForStep(issues, s.key).some((x) => x.severity === "erro");
                  const here = i === state.step;
                  return (
                    <li key={s.key} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: "go-to", step: i })}
                        aria-current={here ? "step" : undefined}
                        className={`press rounded-md border px-2.5 py-1 ${
                          here
                            ? "border-arcano-400 bg-arcano-500/20 text-pergaminho"
                            : i < state.step
                              ? "border-pergaminho/10 text-pergaminho/75 hover:text-pergaminho"
                              : "border-pergaminho/10 text-pergaminho/50 hover:text-pergaminho"
                        }`}
                      >
                        {s.title}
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
            </div>
          ))}
        </nav>

        <div className="mt-4 h-1 overflow-hidden rounded-full bg-pergaminho/10" aria-hidden>
          <div
            className="progress-fill h-full bg-arcano-400"
            style={{ transform: `scaleX(${(state.step + 1) / STEPS.length})` }}
          />
        </div>

        <div
          key={current.key}
          className="step-panel mt-8 card rounded-xl p-6"
          style={{ ["--step-from" as string]: `${12 * direction}px` }}
        >
          <p className="text-xs text-pergaminho/45">
            Etapa {state.step + 1} de {STEPS.length}
          </p>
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
            className="press rounded-md border border-pergaminho/15 px-5 py-2 text-sm disabled:opacity-40"
          >
            Voltar
          </button>
          {saveBar && (
            <div className="order-last flex w-full justify-center sm:order-none sm:w-auto">
              {saveBar(state)}
            </div>
          )}
          {!isLast && (
            <button
              type="button"
              onClick={() => dispatch({ type: "next" })}
              className="press rounded-md bg-arcano-500 text-breu-950 px-5 py-2 text-sm font-medium hover:bg-arcano-400"
            >
              Próximo
            </button>
          )}
        </div>
      </section>

      <aside className="hidden h-fit card rounded-xl p-5 text-sm lg:sticky lg:top-20 lg:block">
        <Portrait
          appearance={state.appearance}
          name={state.name.trim() || undefined}
          className="aspect-square w-full"
        />
        <h3 className="mt-4 truncate font-display text-xl text-arcano-300">
          {state.name.trim() || "Sem nome"}
        </h3>
        <p className="text-pergaminho/60">{sheet.rank.name}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1">
          {Object.entries(sheet.derived).map(([key, value]) => (
            <Stat key={key} label={derivedLabel(key)} value={value} />
          ))}
          {sheet.energies.map((e) => (
            <Stat key={e.key} label={e.name} value={e.pool} />
          ))}
        </dl>
        <Points points={sheet.points.creation} />
      </aside>
    </div>
  );
}

type PointsInfo = { readonly spent: number; readonly available: number };

function Points({ points }: { points: PointsInfo }) {
  const over = points.spent > points.available;
  const ratio = points.available > 0 ? Math.min(1, points.spent / points.available) : 0;
  return (
    <div className="mt-4">
      <p className={`flex justify-between ${over ? "text-sangue-300" : "text-pergaminho/60"}`}>
        <span>Pontos de criação</span>
        <span className="tabular-nums">
          {points.spent}/{points.available}
        </span>
      </p>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-pergaminho/10" aria-hidden>
        <div
          className={`progress-fill h-full ${over ? "bg-sangue-400" : "bg-arcano-400"}`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}

/** No celular, o retrato e os pontos ficam numa faixa fixa no topo enquanto a pessoa rola. */
function CompactSummary({
  state,
  rank,
  points,
}: {
  state: WizardState;
  rank: string;
  points: PointsInfo;
}) {
  return (
    <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-5 mb-5 flex items-center gap-3 border-b border-pergaminho/8 bg-breu-950/90 px-5 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
      <Portrait appearance={state.appearance} className="size-11 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base leading-tight text-arcano-300">
          {state.name.trim() || "Sem nome"}
        </p>
        <p className="text-xs text-pergaminho/55">{rank}</p>
      </div>
      <p
        className={`text-right text-xs tabular-nums ${
          points.spent > points.available ? "text-sangue-300" : "text-pergaminho/60"
        }`}
      >
        {points.spent}/{points.available}
        <span className="block text-pergaminho/40">pontos</span>
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="text-pergaminho/60">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </>
  );
}

function DemoFooter({ ready }: { ready: boolean }) {
  return (
    <p className="text-sm text-pergaminho/50">
      {ready ? "Ficha pronta. " : ""}Esta é uma demonstração: entre e crie o personagem em uma mesa
      ou como personagem livre para salvar.
    </p>
  );
}
