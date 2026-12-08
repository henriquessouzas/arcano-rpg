import { describe, expect, it } from "vitest";
import {
  characterDraftSchema,
  fromStoredChoices,
  ownerCanEdit,
  reviewSchema,
  toStoredChoices,
} from "./schema";

describe("characterDraftSchema", () => {
  it("exige nome e completa a história vazia", () => {
    const ok = characterDraftSchema.parse({ name: " Lia ", choices: { rank: "e" } });
    expect(ok.name).toBe("Lia");
    expect(ok.story).toEqual({ concept: "", origin: "", backstory: "" });
    expect(characterDraftSchema.safeParse({ name: "  ", choices: { rank: "e" } }).success).toBe(
      false,
    );
  });
});

describe("toStoredChoices / fromStoredChoices", () => {
  it("ida e volta preserva escolhas, história e aparência", () => {
    const draft = characterDraftSchema.parse({
      name: "Lia",
      story: { concept: "Caçadora", origin: "Vale", backstory: "Cresceu na estrada." },
      appearance: { hair: "longo", skin: "#5a3424", features: "Olhar cansado" },
      choices: { rank: "e", affinities: ["mana"], skills: { furtividade: "treinado" } },
    });
    const back = fromStoredChoices(toStoredChoices(draft), "e");
    expect(back.story).toEqual(draft.story);
    expect(back.choices).toEqual(draft.choices);
    expect(back.appearance).toEqual(draft.appearance);
    expect(back.appearance.hair).toBe("longo");
  });

  it("JSON malformado vira escolhas vazias no rank padrão", () => {
    const back = fromStoredChoices({ rank: 3, story: "x" }, "e");
    expect(back.choices.rank).toBe("e");
    expect(back.story.concept).toBe("");
    expect(back.appearance.hair).toBe("curto");
    expect(fromStoredChoices(null, "e").choices.rank).toBe("e");
  });
});

describe("reviewSchema", () => {
  it("aprovar dispensa nota; ajustes exige", () => {
    expect(reviewSchema.parse({ decision: "aprovar", note: "" })).toEqual({
      decision: "aprovar",
      note: null,
    });
    const r = reviewSchema.safeParse({ decision: "ajustes", note: " " });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["note"]);
  });
});

it("o jogador edita só rascunho e ajustes", () => {
  expect(ownerCanEdit("rascunho")).toBe(true);
  expect(ownerCanEdit("ajustes")).toBe(true);
  expect(ownerCanEdit("pendente")).toBe(false);
  expect(ownerCanEdit("aprovado")).toBe(false);
});
