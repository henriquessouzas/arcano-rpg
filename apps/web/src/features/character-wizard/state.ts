import type { CharacterChoicesInput, Issue, Technique } from "@arcano/rules";
import { DEFAULT_APPEARANCE, type Appearance } from "../appearance/model";
import type { Story } from "../characters/schema";

/** Fases do assistente: quem é o personagem, o que ele sabe fazer e os retoques finais. */
export const PHASES = [
  { key: "quem", title: "Quem é" },
  { key: "poder", title: "Poderes" },
  { key: "fechar", title: "Fechar" },
] as const;

export type PhaseKey = (typeof PHASES)[number]["key"];

/** Etapas do assistente, na ordem em que aparecem. */
export const STEPS = [
  { key: "conceito", title: "Conceito", phase: "quem" },
  { key: "aparencia", title: "Aparência", phase: "quem" },
  { key: "origem", title: "Origem", phase: "quem" },
  { key: "historia", title: "História", phase: "quem" },
  { key: "afinidades", title: "Afinidades", phase: "poder" },
  { key: "atributos", title: "Atributos", phase: "poder" },
  { key: "pericias", title: "Perícias", phase: "poder" },
  { key: "tecnicas", title: "Técnicas", phase: "poder" },
  { key: "equipamento", title: "Equipamento", phase: "fechar" },
  { key: "revisao", title: "Revisão", phase: "fechar" },
] as const satisfies readonly { key: string; title: string; phase: PhaseKey }[];

export type StepKey = (typeof STEPS)[number]["key"];

export interface EquipmentItem {
  readonly name: string;
  readonly rarity?: string;
}

export interface WizardState {
  readonly step: number;
  readonly name: string;
  readonly story: Story;
  readonly appearance: Appearance;
  readonly choices: CharacterChoicesInput;
}

export type WizardAction =
  | { type: "set-name"; name: string }
  | { type: "set-story"; field: keyof Story; value: string }
  | { type: "set-appearance"; patch: Partial<Appearance> }
  | { type: "set-rank"; rank: string }
  | { type: "toggle-affinity"; energy: string; max: number }
  | { type: "set-attribute"; key: string; value: number }
  | { type: "set-racial"; key: string; value: number }
  | { type: "set-skill"; key: string; mastery: string | null }
  | { type: "add-item"; item: EquipmentItem }
  | { type: "update-item"; index: number; item: EquipmentItem }
  | { type: "remove-item"; index: number }
  | { type: "save-technique"; technique: Technique }
  | { type: "remove-technique"; id: string }
  | { type: "next" }
  | { type: "back" }
  | { type: "go-to"; step: number };

export interface WizardDraft {
  readonly name: string;
  readonly story: Story;
  readonly appearance?: Appearance;
  readonly choices: CharacterChoicesInput;
}

const emptyStory: Story = { concept: "", origin: "", backstory: "" };

export function initialState(rank: string, draft?: WizardDraft): WizardState {
  return {
    step: 0,
    name: draft?.name ?? "",
    story: draft?.story ?? emptyStory,
    appearance: draft?.appearance ?? DEFAULT_APPEARANCE,
    choices: draft?.choices ?? {
      rank,
      attributes: { base: {}, racial: {}, progression: {} },
      affinities: [],
      skills: {},
      startingEquipment: [],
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

function withEquipment(
  state: WizardState,
  update: (items: EquipmentItem[]) => EquipmentItem[],
): WizardState {
  const items = [...(state.choices.startingEquipment ?? [])];
  return { ...state, choices: { ...state.choices, startingEquipment: update(items) } };
}

/** Item sem raridade fica sem a chave, para o motor de regras não cobrar pontos dele. */
const cleanItem = ({ name, rarity }: EquipmentItem): EquipmentItem =>
  rarity ? { name, rarity } : { name };

/** Reducer puro: toda a lógica de navegação e edição do assistente mora aqui. */
export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "set-name":
      return { ...state, name: action.name };
    case "set-story":
      return { ...state, story: { ...state.story, [action.field]: action.value } };
    case "set-appearance":
      return { ...state, appearance: { ...state.appearance, ...action.patch } };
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
    case "add-item":
      if (!action.item.name.trim()) return state;
      return withEquipment(state, (items) => [
        ...items,
        cleanItem({ ...action.item, name: action.item.name.trim() }),
      ]);
    case "update-item":
      return withEquipment(state, (items) =>
        items.map((item, i) => (i === action.index ? cleanItem(action.item) : item)),
      );
    case "remove-item":
      return withEquipment(state, (items) => items.filter((_, i) => i !== action.index));
    case "save-technique": {
      const list = [...(state.choices.techniques ?? [])];
      const at = list.findIndex((t) => t.id === action.technique.id);
      if (at >= 0) list[at] = action.technique;
      else list.push(action.technique);
      return { ...state, choices: { ...state.choices, techniques: list } };
    }
    case "remove-technique":
      return {
        ...state,
        choices: {
          ...state.choices,
          techniques: (state.choices.techniques ?? []).filter((t) => t.id !== action.id),
        },
      };
    case "next":
      return { ...state, step: clampStep(state.step + 1) };
    case "back":
      return { ...state, step: clampStep(state.step - 1) };
    case "go-to":
      return { ...state, step: clampStep(action.step) };
  }
}

/** O que vai para o servidor ao salvar. */
export const toDraft = (state: WizardState): WizardDraft => ({
  name: state.name,
  story: state.story,
  appearance: state.appearance,
  choices: state.choices,
});

/** Em que etapa o jogador corrige cada problema apontado pelo motor de regras. */
const STEP_OF_CODE: Readonly<Record<string, StepKey>> = {
  "rank-desconhecido": "conceito",
  "rank-fora-da-mesa": "conceito",
  "bonus-racial": "origem",
  "afinidade-repetida": "afinidades",
  "afinidades-demais": "afinidades",
  "energia-desconhecida": "afinidades",
  "afinidades-instaveis": "afinidades",
  "energia-fora-da-mesa": "afinidades",
  "atributo-acima-do-limite": "atributos",
  "atributo-baixo": "atributos",
  "pontos-de-criacao": "atributos",
  "pontos-sobrando": "atributos",
  "pontos-de-progressao": "atributos",
  "pericia-desconhecida": "pericias",
  "maestria-desconhecida": "pericias",
  "maestria-na-criacao": "pericias",
  "pericias-demais": "pericias",
  "raridade-proibida": "equipamento",
};

export function stepOfIssue(issue: Issue): StepKey {
  if (issue.path?.startsWith("techniques")) return "tecnicas";
  return STEP_OF_CODE[issue.code] ?? "revisao";
}

export function issuesForStep(issues: readonly Issue[], step: StepKey): Issue[] {
  return step === "revisao" ? [...issues] : issues.filter((i) => stepOfIssue(i) === step);
}

/** O nome é a única coisa que o motor de regras não cobre e que é obrigatória. */
export function conceptMissing(state: WizardState): boolean {
  return state.name.trim().length === 0;
}
