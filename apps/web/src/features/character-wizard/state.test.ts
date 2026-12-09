import { describe, expect, it } from "vitest";
import { withTechniqueDefaults, type Issue } from "@arcano/rules";
import { DEFAULT_APPEARANCE } from "../appearance/model";
import {
  initialState,
  issuesForStep,
  PHASES,
  stepOfIssue,
  STEPS,
  toDraft,
  wizardReducer,
} from "./state";

describe("etapas", () => {
  it("cada fase tem etapas seguidas, na ordem das fases", () => {
    const order = STEPS.map((s) => PHASES.findIndex((p) => p.key === s.phase));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(PHASES.length);
  });

  it("termina na revisão", () => expect(STEPS.at(-1)?.key).toBe("revisao"));
});

describe("wizardReducer", () => {
  it("navega sem sair dos limites", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "back" });
    expect(s.step).toBe(0);
    for (let i = 0; i < 10; i++) s = wizardReducer(s, { type: "next" });
    expect(s.step).toBe(STEPS.length - 1);
    expect(wizardReducer(s, { type: "go-to", step: 2 }).step).toBe(2);
  });

  it("respeita o limite de afinidades e permite desmarcar", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "toggle-affinity", energy: "mana", max: 2 });
    s = wizardReducer(s, { type: "toggle-affinity", energy: "ki", max: 2 });
    s = wizardReducer(s, { type: "toggle-affinity", energy: "fe", max: 2 });
    expect(s.choices.affinities).toEqual(["mana", "ki"]);
    s = wizardReducer(s, { type: "toggle-affinity", energy: "mana", max: 2 });
    expect(s.choices.affinities).toEqual(["ki"]);
  });

  it("guarda atributos como inteiros não negativos, sem perder os outros", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "set-attribute", key: "FOR", value: 30.7 });
    s = wizardReducer(s, { type: "set-attribute", key: "AGI", value: -5 });
    s = wizardReducer(s, { type: "set-racial", key: "FOR", value: Number.NaN });
    expect(s.choices.attributes?.base).toEqual({ FOR: 30, AGI: 0 });
    expect(s.choices.attributes?.racial).toEqual({ FOR: 0 });
  });

  it("muda a aparência aos poucos e leva ela no rascunho", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "set-appearance", patch: { hair: "longo" } });
    s = wizardReducer(s, { type: "set-appearance", patch: { hairColor: "#b4492a" } });
    expect(s.appearance.hair).toBe("longo");
    expect(s.appearance.hairColor).toBe("#b4492a");
    expect(toDraft(s).appearance).toEqual(s.appearance);
  });

  it("guarda, troca e remove técnicas pelo id", () => {
    const tecnica = {
      ...withTechniqueDefaults({
        id: "a",
        name: "Brasa",
        rank: "novato",
        energy: "mana",
        cost: 10,
      }),
    };
    let s = initialState("novato");
    s = wizardReducer(s, { type: "save-technique", technique: tecnica });
    s = wizardReducer(s, { type: "save-technique", technique: { ...tecnica, name: "Brasa viva" } });
    expect(s.choices.techniques?.map((t) => t.name)).toEqual(["Brasa viva"]);
    s = wizardReducer(s, { type: "remove-technique", id: "a" });
    expect(s.choices.techniques).toEqual([]);
  });

  it("problemas de técnica levam à etapa de técnicas", () => {
    expect(
      stepOfIssue({ severity: "erro", code: "qualquer", message: "", path: "techniques.0" }),
    ).toBe("tecnicas");
  });

  it("marca e remove perícias", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "set-skill", key: "atletismo", mastery: "treinado" });
    expect(s.choices.skills).toEqual({ atletismo: "treinado" });
    s = wizardReducer(s, { type: "set-skill", key: "atletismo", mastery: null });
    expect(s.choices.skills).toEqual({});
  });
});

describe("história e equipamento", () => {
  it("edita a história campo a campo", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "set-story", field: "origin", value: "Vale de Cinzas" });
    s = wizardReducer(s, { type: "set-story", field: "backstory", value: "Fugiu da guerra." });
    expect(s.story).toEqual({
      concept: "",
      origin: "Vale de Cinzas",
      backstory: "Fugiu da guerra.",
    });
  });

  it("adiciona, edita e remove itens; ignora nome vazio e raridade vazia", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "add-item", item: { name: "  " } });
    s = wizardReducer(s, { type: "add-item", item: { name: " Espada ", rarity: "" } });
    s = wizardReducer(s, { type: "add-item", item: { name: "Coroa", rarity: "lendario" } });
    expect(s.choices.startingEquipment).toEqual([
      { name: "Espada" },
      { name: "Coroa", rarity: "lendario" },
    ]);
    s = wizardReducer(s, {
      type: "update-item",
      index: 0,
      item: { name: "Espada", rarity: "raro" },
    });
    s = wizardReducer(s, { type: "remove-item", index: 1 });
    expect(s.choices.startingEquipment).toEqual([{ name: "Espada", rarity: "raro" }]);
  });

  it("começa de um rascunho salvo e devolve o mesmo formato", () => {
    const draft = {
      name: "Lia",
      story: { concept: "c", origin: "o", backstory: "b" },
      appearance: { ...DEFAULT_APPEARANCE, hair: "moicano" as const },
      choices: { rank: "novato", affinities: ["mana"] },
    };
    expect(toDraft(initialState("x", draft))).toEqual(draft);
    expect(toDraft(initialState("x", { ...draft, appearance: undefined })).appearance).toEqual(
      DEFAULT_APPEARANCE,
    );
  });
});

describe("issuesForStep", () => {
  const issues: Issue[] = [
    { severity: "erro", code: "pontos-de-criacao", message: "a" },
    { severity: "aviso", code: "afinidades-instaveis", message: "b" },
    { severity: "erro", code: "codigo-novo", message: "c" },
    { severity: "erro", code: "raridade-proibida", message: "d" },
  ];

  it("agrupa os problemas pela etapa onde se corrigem", () => {
    expect(issuesForStep(issues, "atributos").map((i) => i.message)).toEqual(["a"]);
    expect(issuesForStep(issues, "afinidades").map((i) => i.message)).toEqual(["b"]);
    expect(issuesForStep(issues, "equipamento").map((i) => i.message)).toEqual(["d"]);
    expect(issuesForStep(issues, "revisao")).toHaveLength(4);
  });
});
