import {
  clearFrame,
  composite,
  createFrame,
  createFx,
  hex,
} from "../vendor/pixelfx/src/core/index.js";
import { EFFECTS, type EffectKey, type EffectModule } from "./effects";

export interface EffectOptions {
  readonly effect: EffectKey;
  /** Rampa de cores do escuro ao claro (hex). */
  readonly palette: readonly string[];
  readonly seed?: number;
  /** Cor de fundo (hex). O chão do efeito é desenhado um tom acima. */
  readonly background?: string;
}

export interface EffectPlayer {
  readonly width: number;
  readonly height: number;
  readonly duration: number;
  /** Avança o tempo; devolve true quando o efeito acabou. */
  step(dt: number): boolean;
  /** Escreve o quadro atual em RGBA (width * height * 4 bytes). */
  render(out: Uint8ClampedArray): void;
}

// O TypeScript infere `bg = null` do JS como só `null`; o pixelfx aceita número ou Uint32Array.
const compositeOver = composite as (
  frame: ReturnType<typeof createFrame>,
  out: Uint8ClampedArray,
  bg: Uint32Array | number | null,
) => Uint8ClampedArray;

const lighten = (color: number, amount: number) => {
  const ch = (shift: number) => Math.min(255, ((color >>> shift) & 255) + amount);
  return (255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/**
 * Um efeito pronto para tocar, sem DOM: dá para testar e renderizar no servidor.
 * O tempo só anda quando `step` é chamado.
 */
export function createEffectPlayer(options: EffectOptions): EffectPlayer {
  const mod: EffectModule = EFFECTS[options.effect].module;
  const [width = 64, height = 64] = mod.meta.size;
  const [ox = width / 2, oy = height / 2] = mod.meta.origin ?? [];
  const duration = mod.meta.duration ?? 1;

  const frame = createFrame(width, height);
  const fx = createFx(mod, {
    x: ox,
    y: oy,
    palette: [...options.palette],
    seed: options.seed ?? 1,
  });

  // fundo liso com uma faixa de chão a partir da origem do efeito
  const base = hex(options.background ?? "#0e0c16");
  const floor = lighten(base, 10);
  const background = new Uint32Array(width * height);
  for (let y = 0; y < height; y++)
    background.fill(y > oy ? floor : base, y * width, (y + 1) * width);

  return {
    width,
    height,
    duration,
    step(dt) {
      fx.update(Math.min(Math.max(dt, 0), 0.1));
      return fx.done();
    },
    render(out) {
      clearFrame(frame);
      fx.draw(frame, "back");
      fx.draw(frame, "front");
      compositeOver(frame, out, background);
    },
  };
}

/**
 * Avança um player até a fração `at` da duração, em passos de 1/30 s.
 * Serve para mostrar um quadro parado quando o usuário pede menos movimento.
 */
export function seek(player: EffectPlayer, at: number): void {
  const target = player.duration * Math.min(Math.max(at, 0), 1);
  for (let t = 0; t < target; t += 1 / 30) player.step(1 / 30);
}
