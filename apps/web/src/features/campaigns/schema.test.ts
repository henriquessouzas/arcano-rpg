import { describe, expect, it } from "vitest";
import { campaignFormSchema, fieldErrors, inviteFormSchema, isGameMaster } from "./schema";

describe("campaignFormSchema", () => {
  it("limpa espaços e troca descrição vazia por null", () => {
    expect(campaignFormSchema.parse({ name: "  Crônicas  ", description: "   " })).toEqual({
      name: "Crônicas",
      description: null,
    });
  });

  it("exige nome", () => {
    const result = campaignFormSchema.safeParse({ name: " ", description: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(fieldErrors(result.error)).toEqual({ name: "Dê um nome à campanha." });
  });
});

describe("inviteFormSchema", () => {
  it("aceita os campos do formulário como texto", () => {
    expect(inviteFormSchema.parse({ role: "jogador", days: "3", maxUses: "" })).toEqual({
      role: "jogador",
      days: 3,
      maxUses: null,
    });
    expect(inviteFormSchema.parse({ role: "observador", days: "30", maxUses: "5" }).maxUses).toBe(
      5,
    );
  });

  it("não deixa convidar alguém como mestre nem com prazo absurdo", () => {
    expect(inviteFormSchema.safeParse({ role: "mestre", days: "7", maxUses: "" }).success).toBe(
      false,
    );
    expect(inviteFormSchema.safeParse({ role: "jogador", days: "90", maxUses: "" }).success).toBe(
      false,
    );
  });
});

describe("isGameMaster", () => {
  it("mestre e co-mestre administram; os outros não", () => {
    expect(isGameMaster("mestre")).toBe(true);
    expect(isGameMaster("comestre")).toBe(true);
    expect(isGameMaster("jogador")).toBe(false);
    expect(isGameMaster(null)).toBe(false);
  });
});
