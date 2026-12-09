// Base das fusões de elementos: espada numa mão, a outra conjura (grimório). Ele junta dois elementos e solta.
import { READY } from "../../vendor/pixelfx/src/core/index.js";

export const SWORD = { ...READY, weapon: "sword", sa: -1.2, fx: 10, fy: -19 };
/** Espada baixa, a mão livre puxa o poder para perto do peito. */
export const GATHER = { ...SWORD, crouch: 5, lean: -1, bx: 4, by: -27, fx: 6, fy: -16, sa: -2 };
/** A mão livre empurra o poder para a frente. */
export const PUSH = {
  ...SWORD,
  crouch: 4,
  lean: 5,
  bx: 21,
  by: -28,
  fx: 2,
  fy: -18,
  sa: -2.4,
  ffx: 12,
  fbx: -10,
  toeB: true,
};

/** O act de uma fusão: junta até `release`, solta num estalo, fica no gesto e volta. */
export const castAct = (release, total, target, hits) => ({
  target: { x: target },
  poses: [
    [-0.3, SWORD],
    [0.2, GATHER],
    [release - 0.03, { ...GATHER, crouch: 6 }],
    [release, PUSH, "snap"],
    [release + 0.9, { ...PUSH, crouch: 3 }],
    [Math.min(total, release + 1.8), SWORD],
    [total, SWORD],
  ],
  hits,
});
