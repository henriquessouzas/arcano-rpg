import { describe, expect, it } from "vitest";
import {
  ANIMAL_EARS,
  BANGS,
  BEARD_STYLES,
  BODY_TYPES,
  BROWS,
  BUSTS,
  DEFAULT_APPEARANCE,
  EARRINGS,
  EARS,
  EYE_STYLES,
  EYELINERS,
  FACE_ACCESSORIES,
  FACE_SHAPES,
  HAIR_STYLES,
  HEADWEAR,
  HORNS,
  LASHES,
  LIPS,
  MARKS,
  MOUTH_STYLES,
  NECKWEAR,
  NOSES,
  OUTERS,
  PRESETS,
  applyPreset,
  SHOULDERS,
  TOPS,
  WINGS,
  type Appearance,
  type Option,
} from "./model";
import { mix, PORTRAIT_GRID, portraitPixels, PORTRAIT_SIZE, renderPortrait } from "./render";

const look = (patch: Partial<Appearance> = {}): Appearance => ({ ...DEFAULT_APPEARANCE, ...patch });
const key = (a: Appearance) => JSON.stringify(portraitPixels(a));

describe("retrato", () => {
  it("tem 48 x 48 pixels", () => {
    const pixels = portraitPixels(look());
    expect(pixels).toHaveLength(PORTRAIT_SIZE);
    for (const row of pixels) expect(row).toHaveLength(PORTRAIT_SIZE);
  });

  it("a silhueta é simétrica quando o visual é simétrico", () => {
    const pixels = portraitPixels(look({ hair: "longo", top: "armadura" }));
    for (const row of pixels)
      for (let x = 0; x < PORTRAIT_SIZE / 2; x++)
        expect(row[PORTRAIT_SIZE - 1 - x] === null).toBe(row[x] === null);
  });

  const fields: [keyof Appearance, readonly Option<string>[]][] = [
    ["body", BODY_TYPES],
    ["bust", BUSTS],
    ["face", FACE_SHAPES],
    ["ears", EARS],
    ["horns", HORNS],
    ["animalEars", ANIMAL_EARS],
    ["wings", WINGS],
    ["eyes", EYE_STYLES],
    ["lashes", LASHES],
    ["brows", BROWS],
    ["nose", NOSES],
    ["mouth", MOUTH_STYLES],
    ["eyeliner", EYELINERS],
    ["hair", HAIR_STYLES],
    ["beard", BEARD_STYLES],
    ["top", TOPS],
    ["outer", OUTERS],
    ["shoulders", SHOULDERS],
    ["headwear", HEADWEAR],
    ["faceAccessory", FACE_ACCESSORIES],
    ["neckwear", NECKWEAR],
    ["earrings", EARRINGS],
  ];

  it.each(fields)("cada opção de %s dá um desenho diferente", (field, list) => {
    // base com cabelo curto e lábios médios para toda opção ter onde aparecer
    const base = look({ hair: "curto", bust: "medio", lips: "medios" });
    const seen = new Set(list.map((o) => key({ ...base, [field]: o.key } as Appearance)));
    expect(seen.size).toBe(list.length);
  });

  it("franjas, lábios e marcas mudam o desenho", () => {
    const base = look({ hair: "longo" });
    expect(new Set(BANGS.map((o) => key({ ...base, bangs: o.key }))).size).toBe(BANGS.length);
    expect(new Set(LIPS.map((o) => key({ ...base, lips: o.key }))).size).toBe(LIPS.length);
    for (const m of MARKS) expect(key({ ...base, marks: [m.key] })).not.toBe(key(base));
  });

  it("maquiagem aparece com a cor escolhida", () => {
    const fills = new Set(
      renderPortrait(look({ lipColor: "#b0202e", lips: "cheios" })).rects.map((r) => r.fill),
    );
    expect([...fills].some((f) => f.startsWith("#") && f !== "#b0202e")).toBe(true);
    expect(key(look({ eyeshadow: "#3a6aa0" }))).not.toBe(key(look()));
    expect(key(look({ blush: true }))).not.toBe(key(look()));
  });

  it("o capuz esconde o cabelo comprido de trás", () => {
    const hood = look({ hair: "longo", headwear: "capuz" });
    expect(key(hood)).not.toBe(key(look({ hair: "longo" })));
    const hairFill = DEFAULT_APPEARANCE.hairColor;
    // na altura dos ombros, fora do capuz, não sobra cabelo
    const shoulders = (44 * PORTRAIT_SIZE) / PORTRAIT_GRID;
    expect(portraitPixels(hood)[shoulders]!.filter((f) => f === hairFill)).toHaveLength(0);
  });

  it("desenha o rosto em resolução maior que a grade", () => {
    expect(PORTRAIT_SIZE).toBeGreaterThan(PORTRAIT_GRID);
    // cílios volumosos mudam pixels sem precisar de um bloco inteiro da grade
    expect(key(look({ lashes: "volumosos" }))).not.toBe(key(look({ lashes: "nenhum" })));
  });

  it("cada sobrancelha e cada nariz dão um rosto diferente", () => {
    const brows = (["finas", "arqueadas", "retas", "grossas", "bravas"] as const).map((brows) =>
      key(look({ brows })),
    );
    expect(new Set(brows).size).toBe(brows.length);
    const noses = (["pequeno", "reto", "arrebitado", "largo"] as const).map((nose) =>
      key(look({ nose })),
    );
    expect(new Set(noses).size).toBe(noses.length);
  });

  it("todas as predefinições desenham sem erro", () => {
    for (const p of PRESETS)
      expect(renderPortrait(applyPreset(DEFAULT_APPEARANCE, p)).rects.length).toBeGreaterThan(50);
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
      expect(r.x).toBeGreaterThanOrEqual(0);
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
