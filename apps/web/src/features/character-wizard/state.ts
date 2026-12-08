import type { CharacterChoicesInput, Issue } from "@arcano/rules";

/** Etapas do assistente, na ordem em que aparecem. */
export const STEPS = [
  { key: "conceito", title: "Conceito" },
  { key: "afinidades", title: "Afinidades" },
  { key: "atributos", title: "Atributos" },
  { key: "pericias", title: "Perícias" },
  { key: "revisao", title: "Revisão" },
] as const;

export type StepKey = (typeof STEPS)[number]["key"];

export interface WizardState {
  readonly step: number;
  readonly name: string;
  readonly concept: string;
  readonly choices: CharacterChoicesInput;
}

export type WizardAction =
  | { type: "set-name"; name: string }
  | { type: "set-concept"; concept: string }
  | { type: "set-rank"; rank: string }
  | { type: "toggle-affinity"; energy: string; max: number }
  | { type: "set-attribute"; key: string; value: number }
  | { type: "set-racial"; key: string; value: number }
  | { type: "set-skill"; key: string; mastery: string | null }
  | { type: "next" }
  | { type: "back" }
  | { type: "go-to"; step: number };

export function initialState(rank: string): WizardState {
  return {
    step: 0,
    name: "",
    concept: "",
    choices: {
      rank,
      attributes: { base: {}, racial: {}, progression: {} },
      affinities: [],
      skills: {},
    },
  };
}

const clampStep = (step: number) => Math.min(Math.max(step, 0), STEPS.length - 1);
const clampInt = (value: number, min: number) =>
  Number.isFinite(value) ? Math.max(Math.trunc(value), min) : min;

function withAttributes(
  state: WizardState,
  bucket: "base" | "racial",
  key: string,
  value: number,
): WizardState {
  const attributes = state.choices.attributes ?? {};
  return {
    ...state,
    choices: {
      ...state.choices,
      attributes: { ...attributes, [bucket]: { ...attributes[bucket], [key]: clampInt(value, 0) } },
    },
  };
}

/** Reducer puro: toda a lógica de navegação e edição do assistente mora aqui. */
export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "set-name":
      return { ...state, name: action.name };
    case "set-concept":
      return { ...state, concept: action.concept };
    case "set-rank":
      return { ...state, choices: { ...state.choices, rank: action.rank } };
    case "toggle-affinity": {
      const current = state.choices.affinities ?? [];
      const has = current.includes(action.energy);
      if (!has && current.length >= action.max) return state;
      const affinities = has
        ? current.filter((e) => e !== action.energy)
        : [...current, action.energy];
      return { ...state, choices: { ...state.choices, affinities } };
    }
    case "set-attribute":
      return withAttributes(state, "base", action.key, action.value);
    case "set-racial":
      return withAttributes(state, "racial", action.key, action.value);
    case "set-skill": {
      const skills = { ...state.choices.skills };
      if (action.mastery === null) delete skills[action.key];
      else skills[action.key] = action.mastery;
      return { ...state, choices: { ...state.choices, skills } };
    }
    case "next":
      return { ...state, step: clampStep(state.step + 1) };
    case "back":
      return { ...state, step: clampStep(state.step - 1) };
    case "go-to":
      return { ...state, step: clampStep(action.step) };
  }
}

/** Em que etapa o jogador corrige cada problema apontado pelo motor de regras. */
const STEP_OF_CODE: Readonly<Record<string, StepKey>> = {
  "rank-desconhecido": "conceito",
  "afinidade-repetida": "afinidades",
  "afinidades-demais": "afinidades",
  "energia-desconhecida": "afinidades",
  "afinidades-instaveis": "afinidades",
  "atributo-acima-do-limite": "atributos",
  "atributo-baixo": "atributos",
  "pontos-de-criacao": "atributos",
  "pontos-sobrando": "atributos",
  "pontos-de-progressao": "atributos",
  "bonus-racial": "atributos",
  "pericia-desconhecida": "pericias",
  "maestria-desconhecida": "pericias",
  "maestria-na-criacao": "pericias",
  "pericias-demais": "pericias",
};

export function stepOfIssue(issue: Issue): StepKey {
  return STEP_OF_CODE[issue.code] ?? "revisao";
}

export function issuesForStep(issues: readonly Issue[], step: StepKey): Issue[] {
  return step === "revisao" ? [...issues] : issues.filter((i) => stepOfIssue(i) === step);
}

/** A etapa "Conceito" é a única que o motor de regras não cobre: o nome é obrigatório. */
export function conceptMissing(state: WizardState): boolean {
  return state.name.trim().length === 0;
}
