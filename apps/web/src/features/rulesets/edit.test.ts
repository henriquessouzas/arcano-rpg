import { parseRuleset } from "@arcano/rules";
import { rulesetArcano } from "@arcano/rules/rulesets/arcano";
import { describe, expect, it } from "vitest";
import {
  addEnergy,
  addRank,
  keyFrom,
  moveRank,
  removeEnergy,
  removeRank,
  setBudget,
  setCompatibility,
  updateRank,
} from "./edit";

const valid = (r: Parameters<typeof parseRuleset>[0]) => parseRuleset(r).ok;

describe("keyFrom", () => {
  it("tira acento, usa camelCase e evita repetição", () => {
    expect(keyFrom("Semi-transcendente", [])).toBe("semiTranscendente");
    expect(keyFrom("Rei", ["rei"])).toBe("rei2");
    expect(keyFrom("9 vidas", [])).toBe("k9Vidas");
  });
});

describe("ranks", () => {
  it("adicionar um rank copia os números do último e continua válido", () => {
    const r = addRank(rulesetArcano, "Divindade");
    const novo = r.ranks.at(-1)!;
    expect(novo).toMatchObject({ key: "divindade", name: "Divindade", pvBonus: 270 });
    expect(valid(r)).toBe(true);
  });

  it("muda estatísticas mas nunca a chave", () => {
    const r = updateRank(rulesetArcano, 1, { pvBonus: 99, key: "outra" });
    expect(r.ranks[1]).toMatchObject({ key: "intermediario", pvBonus: 99 });
  });

  it("remover leva junto o orçamento de técnica; o último rank fica", () => {
    const r = removeRank(rulesetArcano, 0);
    expect(r.ranks[0]!.key).toBe("intermediario");
    expect(r.techniqueBudget).not.toHaveProperty("iniciante");
    expect(r.techniqueRules?.learning?.dc).not.toHaveProperty("iniciante");
    expect(valid(r)).toBe(true);

    const one = { ...rulesetArcano, ranks: [rulesetArcano.ranks[0]!] };
    expect(removeRank(one, 0)).toBe(one);
  });

  it("reordena sem sair dos limites", () => {
    expect(moveRank(rulesetArcano, 1, -1).ranks[0]!.key).toBe("intermediario");
    expect(moveRank(rulesetArcano, 0, -1).ranks[0]!.key).toBe("iniciante");
  });

  it("define e apaga orçamento", () => {
    const r = setBudget(rulesetArcano, "transcendente", { dice: "20d8", cost: 200 });
    expect(r.techniqueBudget?.transcendente).toEqual({ dice: "20d8", cost: 200 });
    expect(setBudget(r, "transcendente", null).techniqueBudget).not.toHaveProperty("transcendente");
  });
});

describe("energias", () => {
  it("remover limpa a compatibilidade e continua válido", () => {
    const i = rulesetArcano.energies.findIndex((e) => e.key === "elemental");
    const r = removeEnergy(rulesetArcano, i);
    expect(JSON.stringify(r.compatibility)).not.toContain("elemental");
    expect(valid(r)).toBe(true);
  });

  it("nova energia e estrelas num só sentido", () => {
    let r = addEnergy(rulesetArcano, "Breu");
    r = setCompatibility(r, "breu", "divina", 1);
    r = setCompatibility(r, "divina", "breu", 2);
    expect(r.compatibility?.breu).toBeUndefined();
    expect(r.compatibility?.divina).toEqual({ breu: 2 });
    expect(valid(r)).toBe(true);
  });
});
