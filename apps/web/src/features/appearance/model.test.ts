import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  DEFAULT_APPEARANCE,
  HAIR_STYLES,
  parseAppearance,
  randomAppearance,
} from "./model";

describe("aparência", () => {
  it("sem nada salvo, usa o visual padrão", () => {
    expect(parseAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({})).toEqual(DEFAULT_APPEARANCE);
  });

  it("troca só o campo inválido pelo padrão", () => {
    const a = parseAppearance({ hair: "longo", hairColor: "vermelho", outfit: "biquini" });
    expect(a.hair).toBe("longo");
    expect(a.hairColor).toBe(DEFAULT_APPEARANCE.hairColor);
    expect(a.outfit).toBe(DEFAULT_APPEARANCE.outfit);
  });

  it("aceita cor personalizada e guarda em minúsculas", () => {
    expect(parseAppearance({ skin: "#ABCDEF" }).skin).toBe("#abcdef");
  });

  it("corta descrição longa demais em vez de quebrar a ficha", () => {
    expect(parseAppearance({ age: "x".repeat(200) }).age).toBe("");
  });

  it("sorteio é repetível pela semente e mantém a descrição e o brilho", () => {
    const keep = { ...DEFAULT_APPEARANCE, features: "Cicatriz antiga", glow: "#ff7a2a" };
    const a = randomAppearance(42, keep);
    expect(randomAppearance(42, keep)).toEqual(a);
    expect(a.features).toBe("Cicatriz antiga");
    expect(a.glow).toBe("#ff7a2a");
    expect(HAIR_STYLES.map((o) => o.key)).toContain(a.hair);
    expect(ACCESSORIES.map((o) => o.key)).toContain(a.accessory);
  });

  it("sementes diferentes dão visuais diferentes", () => {
    const seen = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(randomAppearance(i))));
    expect(seen.size).toBeGreaterThan(15);
  });
});
