import {
  actBounds,
  clearFrame,
  composite,
  createAct,
  createFrame,
  hex,
} from "../vendor/pixelfx/src/core/index.js";
import type { EffectModule } from "./effects";

export interface EffectOptions {
  /** Rampa de cores do escuro ao claro (hex). */
  readonly palette: readonly string[];
  readonly seed?: number;
  /** Cor de fundo (hex). O chão é desenhado um tom acima. */
  readonly background?: string;
}

export interface EffectPlayer {
  readonly width: number;
  readonly height: number;
  /** Duração total em segundos, com o preparo e a volta do personagem. */
  readonly duration: number;
  /** Avança o tempo; devolve true quando a animação acabou. */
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

/** Efeitos em loop tocam esse número de voltas antes de recomeçar. */
const LOOP_TURNS = 2;
const PAD = 6;

/** Tem personagem: um "act" (preparo, impacto, volta) ou um efeito desenhado sobre o corpo. */
export const hasActor = (mod: EffectModule) => Boolean(mod.act) || Boolean(mod.meta.actor);

/**
 * Um efeito pronto para tocar, sem DOM: dá para testar e renderizar no servidor.
 * Quando o efeito tem personagem, ele aparece fazendo o movimento, com o boneco de treino como alvo.
 * O tempo só anda quando `step` é chamado.
 */
export function createEffectPlayer(mod: EffectModule, options: EffectOptions): EffectPlayer {
  const actor = hasActor(mod);
  let width: number, height: number, ox: number, oy: number;
  if (actor) {
    const b = actBounds(mod);
    width = Math.ceil(b.x1 - b.x0 + PAD * 2);
    height = Math.ceil(b.y1 - b.y0 + PAD * 2);
    ox = PAD - b.x0;
    oy = PAD - b.y0;
  } else {
    [width = 64, height = 64] = mod.meta.size;
    [ox = width / 2, oy = height / 2] = mod.meta.origin ?? [];
  }

  const frame = createFrame(width, height);
  const act = createAct(mod, {
    x: ox,
    y: oy,
    palette: [...options.palette],
    seed: options.seed ?? 1,
  });
  const start = act.t; // negativo quando há preparo antes do efeito
  const loopEnd = (mod.meta.duration ?? 1) * LOOP_TURNS;
  const duration = mod.meta.loop ? loopEnd - start : estimate(mod, start);

  // fundo liso com uma faixa de chão a partir dos pés
  const base = hex(options.background ?? "#0e0c16");
  const floor = lighten(base, 10);
  const background = new Uint32Array(width * height);
  for (let y = 0; y < height; y++)
    background.fill(y > oy ? floor : base, y * width, (y + 1) * width);

  const shaken = new Uint8ClampedArray(width * height * 4);

  return {
    width,
    height,
    duration,
    step(dt) {
      act.update(Math.min(Math.max(dt, 0), 0.1));
      return mod.meta.loop ? act.t >= loopEnd : act.done();
    },
    render(out) {
      clearFrame(frame);
      act.draw(frame, { body: actor, target: actor });
      const [sx, sy] = act.shake as [number, number];
      if (!sx && !sy) {
        compositeOver(frame, out, background);
        return;
      }
      // tremor do impacto: desloca a imagem inteira, repetindo a borda
      compositeOver(frame, shaken, background);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const X = Math.max(0, Math.min(width - 1, x - sx));
          const Y = Math.max(0, Math.min(height - 1, y - sy));
          const d = (y * width + x) * 4;
          const s = (Y * width + X) * 4;
          out[d] = shaken[s]!;
          out[d + 1] = shaken[s + 1]!;
          out[d + 2] = shaken[s + 2]!;
          out[d + 3] = shaken[s + 3]!;
        }
    },
  };
}

/** Duração de um efeito de uma vez só, contando o preparo e a volta (o act tem as poses). */
function estimate(mod: EffectModule, start: number): number {
  const poses = (mod.act as { poses?: [number][] } | undefined)?.poses;
  const last = poses?.length ? poses[poses.length - 1]![0] : 0;
  return Math.max(mod.meta.duration ?? 1, last) - start;
}

/**
 * Avança um player até a fração `at` da duração, em passos de 1/30 s.
 * Serve para mostrar um quadro parado quando o usuário pede menos movimento.
 */
export function seek(player: EffectPlayer, at: number): void {
  const target = player.duration * Math.min(Math.max(at, 0), 1);
  for (let t = 0; t < target; t += 1 / 30) player.step(1 / 30);
}
