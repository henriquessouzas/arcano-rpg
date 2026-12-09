import { describe, expect, it } from "vitest";
import { summaryFromConcept, toTemplate } from "./model";

const row = (choices: unknown) => ({
  id: "m1",
  campaign_id: "c1",
  name: "Guarda da Ponte",
  summary: "Defensora",
  choices,
});

describe("modelos de personagem", () => {
  it("vira o rascunho do assistente com nome, história e escolhas", () => {
    const t = toTemplate(
      row({
        rank: "intermediario",
        affinities: ["vital"],
        story: { concept: "Escudo da vila", origin: "Vale", backstory: "" },
      }),
      "iniciante",
    );
    expect(t.draft.name).toBe("Guarda da Ponte");
    expect(t.draft.story.concept).toBe("Escudo da vila");
    expect(t.draft.choices.rank).toBe("intermediario");
    expect(t.draft.choices.affinities).toEqual(["vital"]);
  });

  it("modelo malformado vira rascunho vazio no rank inicial", () => {
    const t = toTemplate(row("lixo"), "iniciante");
    expect(t.draft.name).toBe("Guarda da Ponte");
    expect(t.draft.choices.rank).toBe("iniciante");
    expect(t.draft.choices.techniques).toEqual([]);
  });

  it("resume o conceito em uma linha de até 280 caracteres", () => {
    expect(summaryFromConcept("  Uma   guarda\nantiga ")).toBe("Uma guarda antiga");
    expect(summaryFromConcept("a".repeat(400))).toHaveLength(280);
  });
});
