"use client";

import { mountEffect, type EffectKey, type MountedEffect } from "@arcano/fx";
import { useEffect, useRef, useState } from "react";

interface Props {
  readonly effect: EffectKey;
  readonly palette: readonly string[];
  readonly label: string;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Canvas em pixels reais do efeito, ampliado sem suavização. */
export function EffectCanvas({ effect, palette, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mounted = useRef<MountedEffect | null>(null);
  const [reduced, setReduced] = useState(false);
  const [playOnce, setPlayOnce] = useState(0);

  useEffect(() => setReduced(prefersReducedMotion()), []);

  useEffect(() => {
    if (!canvas.current) return;
    // com menos movimento, mostra um quadro parado; o jogador pode tocar uma vez de propósito
    const still = reduced && playOnce === 0;
    mounted.current = mountEffect(canvas.current, {
      effect,
      palette,
      still,
      repeat: !reduced,
    });
    return () => mounted.current?.destroy();
  }, [effect, palette, reduced, playOnce]);

  return (
    <figure className="grid gap-3">
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className="w-full rounded-xl border border-pergaminho/10 [image-rendering:pixelated]"
      />
      <button
        type="button"
        onClick={() => (reduced ? setPlayOnce((n) => n + 1) : mounted.current?.replay())}
        className="press justify-self-start rounded-full border border-pergaminho/15 px-4 py-1.5 text-sm"
      >
        Tocar de novo
      </button>
    </figure>
  );
}
