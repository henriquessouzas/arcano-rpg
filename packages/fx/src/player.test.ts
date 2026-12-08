import { describe, expect, it } from "vitest";
import { createEffectPlayer, EFFECT_KEYS, PALETTES, seek } from "./index";

const litPixels = (data: Uint8ClampedArray, background: Uint8ClampedArray) => {
  let n = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i] !== background[i] || data[i + 1] !== background[i + 1]) n++;
  return n;
};

describe("createEffectPlayer", () => {
  it.each(EFFECT_KEYS)("desenha e termina: %s", (effect) => {
    const player = createEffectPlayer({ effect, palette: PALETTES.arcane! });
    const empty = new Uint8ClampedArray(player.width * player.height * 4);
    player.render(empty);

    seek(player, 0.4);
    const mid = new Uint8ClampedArray(empty.length);
    player.render(mid);
    expect(litPixels(mid, empty)).toBeGreaterThan(50);

    let done = false;
    for (let i = 0; i < 600 && !done; i++) done = player.step(1 / 30);
    expect(done).toBe(true);
  });

  it("é determinístico para a mesma semente", () => {
    const render = (seed: number) => {
      const p = createEffectPlayer({ effect: "explosao", palette: PALETTES.fire!, seed });
      seek(p, 0.5);
      const out = new Uint8ClampedArray(p.width * p.height * 4);
      p.render(out);
      return out;
    };
    expect(render(3)).toEqual(render(3));
    expect(render(3)).not.toEqual(render(4));
  });
});
