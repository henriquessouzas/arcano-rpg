import { describe, expect, it } from "vitest";
import { rulesetExemplo } from "../../examples/exemplo.js";
import { rulesetSchema } from "../ruleset/schema.js";
import type { CharacterChoicesInput } from "./choices.js";
import { canSubmit, compatibilityStars, computeSheet, validateCharacter } from "./sheet.js";

const ruleset = rulesetSchema.parse(rulesetExemplo);

/** Personagem válido de criação: 150 pontos, 2 avançadas + 4 treinadas. */
const valido: CharacterChoicesInput = {
  rank: "novato",
  attributes: {
    base: { FOR: 20, AGI: 30, CON: 20, INT: 30, PER: 20, VON: 15, CAR: 15 },
    racial: { AGI: 10, PER: 10 },
  },
  affinities: ["mana", "fe"],
  skills: {
    atletismo: "avancado",
    historia: "avancado",
    persuasao: "treinado",
    rastreio: "treinado",
    furtividade: "treinado",
    controleMana: "treinado",
  },
};

const codes = (choices: CharacterChoicesInput, phase?: "criacao" | "evolucao") =>
  validateCharacter(ruleset, choices, phase ? { phase } : {}).map((i) => i.code);

describe("computeSheet", () => {
  const sheet = computeSheet(ruleset, valido);

  it("soma base, racial e progressão e calcula o bônus", () => {
    expect(sheet.attributes.AGI).toMatchObject({ value: 40, bonus: 3, low: false });
    expect(sheet.attributes.INT).toMatchObject({ value: 30, bonus: 2 });
  });

  it("calcula os derivados pelas fórmulas do ruleset", () => {
    expect(sheet.derived).toEqual({ pv: 80, defesa: 13, deslocamento: 11, iniciativa: 3 });
  });

  it("calcula a reserva de cada afinidade pelo atributo-chave", () => {
    expect(sheet.energies).toEqual([
      { key: "mana", name: "Mana", pool: 80 },
      { key: "fe", name: "Fé", pool: 50 },
    ]);
  });

  it("aplica o bônus de maestria das perícias", () => {
    expect(sheet.skills.find((s) => s.key === "historia")?.bonus).toBe(4);
  });

  it("usa os bônus do rank", () => {
    const veterano = computeSheet(ruleset, { ...valido, rank: "veterano" });
    expect(veterano.derived.pv).toBe(100);
    expect(veterano.points.progression.available).toBe(20);
  });

  it("conta o custo do equipamento raro nos pontos de criação", () => {
    const comItem = computeSheet(ruleset, {
      ...valido,
      startingEquipment: [{ name: "Lâmina antiga", rarity: "epico" }],
    });
    expect(comItem.points.creation.spent).toBe(170);
  });
});

describe("validateCharacter", () => {
  it("aceita um personagem válido sem erros", () => {
    const issues = validateCharacter(ruleset, valido);
    expect(issues).toEqual([]);
    expect(canSubmit(issues)).toBe(true);
  });

  it("bloqueia pontos de criação acima do limite", () => {
    const issues = validateCharacter(ruleset, {
      ...valido,
      attributes: { ...valido.attributes, base: { ...valido.attributes!.base, FOR: 70 } },
    });
    expect(issues.map((i) => i.code)).toContain("pontos-de-criacao");
    expect(canSubmit(issues)).toBe(false);
  });

  it("avisa quando sobram pontos e quando um atributo fica baixo", () => {
    expect(
      codes({
        ...valido,
        attributes: { ...valido.attributes, base: { ...valido.attributes!.base, CAR: 5 } },
      }),
    ).toEqual(["atributo-baixo", "pontos-sobrando"]);
  });

  it("bloqueia bônus racial acima do máximo", () => {
    expect(
      codes({ ...valido, attributes: { ...valido.attributes, racial: { AGI: 25 } } }),
    ).toContain("bonus-racial");
  });

  it("bloqueia atributo acima do limite do ruleset", () => {
    expect(
      codes({
        ...valido,
        rank: "mestre",
        bonusPoints: 500,
        attributes: { ...valido.attributes, progression: { INT: 180 } },
      }),
    ).toContain("atributo-acima-do-limite");
  });

  it("bloqueia progressão maior que os pontos do rank e dos marcos", () => {
    const progression = { INT: 25 };
    expect(
      codes({ ...valido, rank: "veterano", attributes: { ...valido.attributes, progression } }),
    ).toContain("pontos-de-progressao");
    expect(
      codes({
        ...valido,
        rank: "veterano",
        bonusPoints: 5,
        attributes: { ...valido.attributes, progression },
      }),
    ).not.toContain("pontos-de-progressao");
  });

  it("confere afinidades: quantidade, repetição, existência e compatibilidade", () => {
    expect(codes({ ...valido, affinities: ["mana", "ki", "fe"] })).toContain("afinidades-demais");
    expect(codes({ ...valido, affinities: ["mana", "mana"] })).toContain("afinidade-repetida");
    expect(codes({ ...valido, affinities: ["sombra"] })).toContain("energia-desconhecida");
    expect(codes({ ...valido, affinities: ["ki", "fe"] })).toContain("afinidades-instaveis");
  });

  it("limita perícias por maestria só na criação", () => {
    const skills = { ...valido.skills, intimidacao: "avancado" };
    expect(codes({ ...valido, skills })).toContain("pericias-demais");
    expect(codes({ ...valido, skills }, "evolucao")).not.toContain("pericias-demais");
    expect(codes({ ...valido, skills: { historia: "mestre" } })).toContain("maestria-na-criacao");
  });

  it("proíbe raridades vetadas na criação", () => {
    const startingEquipment = [{ name: "Coroa", rarity: "mitico" }];
    expect(codes({ ...valido, startingEquipment })).toContain("raridade-proibida");
  });

  it("aponta chaves desconhecidas", () => {
    expect(codes({ ...valido, rank: "lenda" })).toContain("rank-desconhecido");
    expect(codes({ ...valido, skills: { voar: "treinado" } })).toContain("pericia-desconhecida");
  });
});

describe("compatibilityStars", () => {
  it("é simétrica e vale 5 para a mesma energia", () => {
    expect(compatibilityStars(ruleset, "fe", "mana")).toBe(4);
    expect(compatibilityStars(ruleset, "mana", "fe")).toBe(4);
    expect(compatibilityStars(ruleset, "ki", "ki")).toBe(5);
  });
});
