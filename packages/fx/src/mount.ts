import { loadEffect, type EffectKey, type EffectModule } from "./effects";
import { createEffectPlayer, seek, type EffectOptions } from "./player";

export interface MountOptions extends EffectOptions {
  readonly effect: EffectKey;
  /** Recomeça com outra semente depois de uma pausa. Padrão: true. */
  readonly repeat?: boolean;
  /** Mostra um quadro parado no lugar da animação. */
  readonly still?: boolean;
}

export interface MountedEffect {
  replay(): void;
  destroy(): void;
}

const PAUSE = 0.7;

/**
 * Toca um efeito num canvas. O efeito é carregado na hora; até chegar, o canvas fica como está.
 * O canvas fica no tamanho em pixels do efeito; escale com CSS.
 */
export function mountEffect(canvas: HTMLCanvasElement, options: MountOptions): MountedEffect {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");

  let destroyed = false;
  let mod: EffectModule | null = null;
  let seed = options.seed ?? 1;
  let player: ReturnType<typeof createEffectPlayer> | null = null;
  let image: ImageData | null = null;
  let raf = 0;
  let last = 0;
  let wait = 0;

  const restart = () => {
    if (!mod) return;
    seed += 1;
    player = createEffectPlayer(mod, { ...options, seed });
  };

  const paint = () => {
    if (!player || !image) return;
    player.render(image.data);
    ctx.putImageData(image, 0, 0);
  };

  const tick = (now: number) => {
    if (!player) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0) restart();
    } else if (player.step(dt)) {
      if (options.repeat === false) return paint();
      wait = PAUSE;
    }
    paint();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    cancelAnimationFrame(raf);
    if (!player) return;
    if (options.still) {
      seek(player, 0.45);
      paint();
      return;
    }
    last = 0;
    wait = 0;
    raf = requestAnimationFrame(tick);
  };

  void loadEffect(options.effect).then((loaded) => {
    if (destroyed) return;
    mod = loaded;
    player = createEffectPlayer(mod, { ...options, seed });
    canvas.width = player.width;
    canvas.height = player.height;
    image = ctx.createImageData(player.width, player.height);
    start();
  });

  return {
    replay() {
      restart();
      start();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
    },
  };
}
