import { createEffectPlayer, seek, type EffectOptions } from "./player";

export interface MountOptions extends EffectOptions {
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

/** Toca um efeito num canvas. O canvas fica no tamanho em pixels do efeito; escale com CSS. */
export function mountEffect(canvas: HTMLCanvasElement, options: MountOptions): MountedEffect {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");

  let seed = options.seed ?? 1;
  let player = createEffectPlayer({ ...options, seed });
  canvas.width = player.width;
  canvas.height = player.height;
  const image = ctx.createImageData(player.width, player.height);

  const paint = () => {
    player.render(image.data);
    ctx.putImageData(image, 0, 0);
  };

  let raf = 0;
  let last = 0;
  let wait = 0;

  const restart = () => {
    seed += 1;
    player = createEffectPlayer({ ...options, seed });
  };

  const tick = (now: number) => {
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
    if (options.still) {
      seek(player, 0.35);
      paint();
      return;
    }
    last = 0;
    wait = 0;
    raf = requestAnimationFrame(tick);
  };

  start();

  return {
    replay() {
      restart();
      start();
    },
    destroy() {
      cancelAnimationFrame(raf);
    },
  };
}
