import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, type Appearance } from "./model";
import { mix, portraitGrid, PORTRAIT_SIZE, renderPortrait } from "./portrait";

const look = (patch: Partial<Appearance> = {}): Appearance => ({ ...DEFAULT_APPEARANCE, ...patch });
const at = (a: Appearance, x: number, y: number) => portraitGrid(a)[y]![x];

describe("retrato", () => {
  it("é espelhado: a metade direita só muda pela sombra", () => {
    const grid = portraitGrid(look({ hair: "longo", outfit: "armadura" }));
    for (const row of grid) {
      for (let x = 0; x < PORTRAIT_SIZE / 2; x++) {
        const left = row[x]?.toUpperCase() ?? null;
        const right = row[PORTRAIT_SIZE - 1 - x]?.toUpperCase() ?? null;
        if (left === "W" || left === "E") continue; // a íris fica do lado do nariz
        expect(right).toBe(left);
      }
    }
  });

  it("a luz vem da esquerda", () => {
    expect(at(look(), 11, 15)).toBe("S");
    expect(at(look(), 20, 15)).toBe("s");
  });

  it("o capuz esconde o coque e o cabelo longo de trás", () => {
    expect(at(look({ hair: "coque" }), 15, 2)).toBe("H");
    expect(at(look({ hair: "coque", accessory: "capuz" }), 15, 2)).toBeNull();
    expect(at(look({ hair: "longo" }), 7, 20)).toBe("H");
    expect(at(look({ hair: "longo", accessory: "capuz" }), 7, 20)).not.toBe("H");
  });

  it("o tapa-olho cobre só o olho direito", () => {
    const a = look({ accessory: "tapa-olho" });
    expect(at(a, 18, 12)).toBe("K");
    expect(at(a, 13, 12)).toBe("E");
  });

  it("cada estilo muda o desenho", () => {
    const base = JSON.stringify(portraitGrid(look()));
    for (const patch of [
      { hair: "moicano" },
      { beard: "cheia" },
      { eyes: "severos" },
      { mouth: "sorriso" },
      { marks: "sardas" },
      { outfit: "casaco" },
      { accessory: "cachecol" },
    ] as const) {
      expect(JSON.stringify(portraitGrid(look(patch)))).not.toBe(base);
    }
  });

  it("usa as cores escolhidas", () => {
    const image = renderPortrait(look({ skin: "#123456", hairColor: "#abcdef" }));
    const fills = new Set(image.rects.map((r) => r.fill));
    expect(fills).toContain("#123456");
    expect(fills).toContain("#abcdef");
  });

  it("junta pixels vizinhos de mesma cor e não sai da grade", () => {
    const { rects } = renderPortrait(look());
    const pixels = rects.reduce((n, r) => n + r.w * r.h, 0);
    expect(rects.length).toBeLessThan(pixels);
    for (const r of rects) {
      expect(r.x + r.w).toBeLessThanOrEqual(PORTRAIT_SIZE);
      expect(r.y).toBeLessThan(PORTRAIT_SIZE);
    }
  });

  it("a aura e o fundo seguem a escolha", () => {
    const glow = "#ff7a2a";
    const aura = renderPortrait(look({ background: "aura", glow }));
    expect(aura.rects.some((r) => r.fill === glow && r.opacity !== undefined)).toBe(true);
    expect(aura.background).toBe(DEFAULT_APPEARANCE.backgroundColor);

    const plain = renderPortrait(look({ background: "liso", glow }));
    expect(plain.rects.some((r) => r.opacity !== undefined)).toBe(false);
    expect(renderPortrait(look({ background: "nenhum" })).background).toBeNull();
  });

  it("mistura cores", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#102030", "#102030", 0.7)).toBe("#102030");
  });
});
