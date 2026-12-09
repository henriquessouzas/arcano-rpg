// Explosão solar: um sol se acende sobre as mãos erguidas e cai sobre o alvo como um pilar de luz.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as sun from "../../vendor/pixelfx/src/fx/holy/sunburst.js";
import * as pillar from "../../vendor/pixelfx/src/fx/holy/holy-pillar.js";
import { tinted } from "./_chain.js";

const TX = 150,
  DROP = 1.4;

export const meta = {
  size: [330, 250],
  origin: [70, 224],
  duration: 5.2,
  loop: false,
  actor: 2,
};

const UP = { turn: 1.15, crouch: -1, fx: -7, fy: -44, bx: 8, by: -44, ffx: -3, fbx: 4 };
const DOWN = {
  ...READY,
  crouch: 5,
  lean: 5,
  fx: 17,
  fy: -29,
  bx: 13,
  by: -25,
  ffx: 12,
  fbx: -10,
  toeB: true,
};

export const act = {
  target: { x: TX },
  poses: [
    [-0.4, READY],
    [0, UP],
    [DROP - 0.01, { ...UP, y: -1 }],
    [DROP, DOWN, "snap"],
    [2.4, { ...DOWN, crouch: 3, lean: 3 }],
    [3.4, READY],
    [5.2, READY],
  ],
  hits: [
    { t: DROP + 0.9, stop: 0.12, shake: 0.3, amp: 3, push: 2.4, straw: 22, skin: "holy", y: -30 },
    { t: 4.2, push: 0, straw: 0, flash: 0, skin: null },
  ],
};

export const create = tinted([
  { fx: sun, t: 0, until: DROP + 0.1, x: 0, y: -62 },
  { fx: pillar, t: DROP - 0.2, x: TX },
]);
