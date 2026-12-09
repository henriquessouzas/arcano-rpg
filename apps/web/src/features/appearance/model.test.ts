import { describe, expect, it } from "vitest";
import {
  applyPreset,
  DEFAULT_APPEARANCE,
  HAIR_STYLES,
  HEADWEAR,
  parseAppearance,
  PRESETS,
  randomAppearance,
} from "./model";

describe("aparência", () => {
  it("sem nada salvo, usa o visual padrão", () => {
    expect(parseAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({})).toEqual(DEFAULT_APPEARANCE);
  });

  it("troca só o campo inválido pelo padrão", () => {
    const a = parseAppearance({ hair: "longo", hairColor: "vermelho", top: "biquini" });
    expect(a.hair).toBe("longo");
    expect(a.hairColor).toBe(DEFAULT_APPEARANCE.hairColor);
    expect(a.top).toBe(DEFAULT_APPEARANCE.top);
  });

  it("aceita cor personalizada e guarda em minúsculas", () => {
    expect(parseAppearance({ skin: "#ABCDEF" }).skin).toBe("#abcdef");
  });

  it("cores opcionais aceitam ficar vazias", () => {
    expect(parseAppearance({ lipColor: "" }).lipColor).toBe("");
    expect(parseAppearance({ lipColor: "batom" }).lipColor).toBe("");
    expect(parseAppearance({ lipColor: "#B0202E" }).lipColor).toBe("#b0202e");
  });

  it("marcas são uma lista sem repetição e sem valores estranhos", () => {
    const a = parseAppearance({ marks: ["sardas", "sardas", "chifre", "pinta"] });
    expect(a.marks).toEqual(["sardas", "pinta"]);
  });

  it("corta descrição longa demais em vez de quebrar a ficha", () => {
    expect(parseAppearance({ age: "x".repeat(200) }).age).toBe("");
  });

  it("converte fichas do formato antigo", () => {
    const old = parseAppearance({
      outfit: "manto",
      outfitColor: "#6b2f3a",
      accessory: "tapa-olho",
      marks: "cicatriz",
      eyes: "brilhantes",
    });
    expect(old.top).toBe("tunica");
    expect(old.outer).toBe("manto");
    expect(old.topColor).toBe("#6b2f3a");
    expect(old.outerColor).toBe("#6b2f3a");
    expect(old.faceAccessory).toBe("tapa-olho");
    expect(old.marks).toEqual(["cicatriz"]);
    expect(old.eyes).toBe("amendoados");
    expect(old.eyeGlow).toBe(true);
    expect(old).not.toHaveProperty("outfit");

    expect(parseAppearance({ outfit: "armadura" }).top).toBe("armadura");
    expect(parseAppearance({ accessory: "capuz" }).headwear).toBe("capuz");
    expect(parseAppearance({ accessory: "cachecol" }).neckwear).toBe("cachecol");
    expect(parseAppearance({ marks: "nenhuma" }).marks).toEqual([]);
  });

  it("predefinição troca o visual mas guarda a descrição e o brilho", () => {
    const mine = { ...DEFAULT_APPEARANCE, features: "Anda descalça", glow: "#ff7a2a" };
    for (const preset of PRESETS) {
      const a = applyPreset(mine, preset);
      expect(a.features).toBe("Anda descalça");
      expect(a.glow).toBe("#ff7a2a");
      expect(parseAppearance(a)).toEqual(a);
    }
  });

  it("sorteio é repetível pela semente e mantém a descrição e o brilho", () => {
    const keep = { ...DEFAULT_APPEARANCE, features: "Cicatriz antiga", glow: "#ff7a2a" };
    const a = randomAppearance(42, keep);
    expect(randomAppearance(42, keep)).toEqual(a);
    expect(a.features).toBe("Cicatriz antiga");
    expect(a.glow).toBe("#ff7a2a");
    expect(HAIR_STYLES.map((o) => o.key)).toContain(a.hair);
    expect(HEADWEAR.map((o) => o.key)).toContain(a.headwear);
  });

  it("sorteio puxado para o feminino não dá barba, e o masculino não dá maquiagem", () => {
    for (let seed = 0; seed < 30; seed++) {
      const f = randomAppearance(seed, DEFAULT_APPEARANCE, "feminino");
      expect(f.beard).toBe("nenhuma");
      expect(f.bust).not.toBe("nenhum");
      const m = randomAppearance(seed, DEFAULT_APPEARANCE, "masculino");
      expect(m.lipColor).toBe("");
      expect(m.bust).toBe("nenhum");
    }
  });

  it("sementes diferentes dão visuais diferentes", () => {
    const seen = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(randomAppearance(i))));
    expect(seen.size).toBeGreaterThan(15);
  });
});
