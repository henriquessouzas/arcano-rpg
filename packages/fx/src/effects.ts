// Catálogo de efeitos: a única parte que conhece os arquivos do pixelfx.
import * as arcaneMissiles from "../vendor/pixelfx/src/fx/arcane/arcane-missiles.js";
import * as manaBurst from "../vendor/pixelfx/src/fx/arcane/mana-burst.js";
import * as heal from "../vendor/pixelfx/src/fx/holy/heal.js";
import * as smite from "../vendor/pixelfx/src/fx/holy/smite.js";
import * as critHit from "../vendor/pixelfx/src/fx/impacts/crit-hit.js";
import { PAL } from "../vendor/pixelfx/src/core/index.js";

/** Um módulo de efeito do pixelfx, visto só pelo que o player usa. */
export interface EffectModule {
  readonly meta: {
    readonly size: readonly number[];
    readonly origin?: readonly number[];
    readonly duration?: number;
    readonly loop?: boolean;
  };
}

export const EFFECTS = {
  projetil: {
    name: "Projétil",
    description: "Uma rajada que sai da mão e explode no alvo.",
    module: arcaneMissiles,
  },
  explosao: {
    name: "Explosão",
    description: "A energia se concentra num ponto e estoura em anéis.",
    module: manaBurst,
  },
  golpe: { name: "Golpe", description: "Um acerto crítico corpo a corpo.", module: critHit },
  julgamento: {
    name: "Julgamento",
    description: "Um raio desce do alto e racha o chão.",
    module: smite,
  },
  cura: { name: "Cura", description: "Luz sobe pelo corpo e restaura o alvo.", module: heal },
} as const satisfies Record<string, { name: string; description: string; module: EffectModule }>;

export type EffectKey = keyof typeof EFFECTS;

export const EFFECT_KEYS = Object.keys(EFFECTS) as EffectKey[];

/** Paletas do pixelfx, do tom mais escuro ao mais claro. */
export const PALETTES: Readonly<Record<string, readonly string[]>> = PAL;
