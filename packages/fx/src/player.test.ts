import { describe, expect, it } from "vitest";
import { createEffectPlayer, EFFECT_KEYS, hasActor, loadEffect, PALETTES, seek } from "./index";

const litPixels = (data: Uint8ClampedArray, background: Uint8ClampedArray) => {
  let n = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i] !== background[i] || data[i + 1] !== background[i + 1]) n++;
  return n;
};

describe("createEffectPlayer", () => {
  it.each(EFFECT_KEYS)("desenha e termina: %s", async (effect) => {
    const mod = await loadEffect(effect);
    const player = createEffectPlayer(mod, { palette: PALETTES.arcane! });
    expect(player.width).toBeGreaterThan(20);
    expect(player.duration).toBeGreaterThan(0);

    const blank = createEffectPlayer(mod, { palette: PALETTES.arcane!, background: "#000000" });
    const empty = new Uint8ClampedArray(blank.width * blank.height * 4);
    for (let i = 0; i < empty.length; i += 4) empty[i + 3] = 255;

    seek(blank, 0.5);
    const mid = new Uint8ClampedArray(empty.length);
    blank.render(mid);
    expect(litPixels(mid, empty)).toBeGreaterThan(30);

    let done = false;
    for (let i = 0; i < 30 * 15 && !done; i++) done = player.step(1 / 30);
    expect(done).toBe(true);
  });

  it("é determinístico para a mesma semente", async () => {
    const mod = await loadEffect("explosao");
    const render = (seed: number) => {
      const p = createEffectPlayer(mod, { palette: PALETTES.fire!, seed });
      seek(p, 0.5);
      const out = new Uint8ClampedArray(p.width * p.height * 4);
      p.render(out);
      return out;
    };
    expect(render(3)).toEqual(render(3));
    expect(render(3)).not.toEqual(render(4));
  });

  it("golpes com personagem mostram o corpo, efeitos de área não", async () => {
    expect(hasActor(await loadEffect("corte"))).toBe(true);
    expect(hasActor(await loadEffect("tiros"))).toBe(true);
    expect(hasActor(await loadEffect("pilar-de-luz"))).toBe(false);
  });
});
