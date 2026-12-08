import { describe, expect, it } from "vitest";
import type { Issue } from "@arcano/rules";
import { initialState, issuesForStep, STEPS, wizardReducer } from "./state";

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

  it("marca e remove perícias", () => {
    let s = initialState("novato");
    s = wizardReducer(s, { type: "set-skill", key: "atletismo", mastery: "treinado" });
    expect(s.choices.skills).toEqual({ atletismo: "treinado" });
    s = wizardReducer(s, { type: "set-skill", key: "atletismo", mastery: null });
    expect(s.choices.skills).toEqual({});
  });
});

describe("issuesForStep", () => {
  const issues: Issue[] = [
    { severity: "erro", code: "pontos-de-criacao", message: "a" },
    { severity: "aviso", code: "afinidades-instaveis", message: "b" },
    { severity: "erro", code: "codigo-novo", message: "c" },
  ];

  it("agrupa os problemas pela etapa onde se corrigem", () => {
    expect(issuesForStep(issues, "atributos").map((i) => i.message)).toEqual(["a"]);
    expect(issuesForStep(issues, "afinidades").map((i) => i.message)).toEqual(["b"]);
    expect(issuesForStep(issues, "revisao")).toHaveLength(3);
  });
});
