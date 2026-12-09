// Santuário: o personagem crava a luz no chão, um pilar se abre e uma onda de cura se espalha em volta.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as circle from "../../vendor/pixelfx/src/fx/arcane/magic-circle-cast.js";
import * as pillar from "../../vendor/pixelfx/src/fx/holy/holy-pillar.js";
import * as area from "../../vendor/pixelfx/src/fx/holy/heal-aoe.js";
import * as halo from "../../vendor/pixelfx/src/fx/holy/halo.js";
import { tinted } from "./_chain.js";

const DOWN = 1.2;

export const meta = { size: [300, 220], origin: [150, 200], duration: 4.6, loop: false, actor: 2 };

const UP = { ...READY, crouch: 0, lean: -2, fx: 2, fy: -44, bx: 8, by: -42, ffx: 6, fbx: -6 };
const KNEEL = {
  ...READY,
  crouch: 9,
  lean: 6,
  fx: 14,
  fy: -4,
  bx: 8,
  by: -8,
  ffx: 10,
  fbx: -10,
  toeB: true,
};

export const act = {
  poses: [
    [-0.3, READY],
    [0.3, UP],
    [DOWN - 0.03, { ...UP, y: -1 }],
    [DOWN, KNEEL, "snap"],
    [3.2, KNEEL],
    [4, READY],
    [4.6, READY],
  ],
};

export const create = tinted([
  { fx: circle, t: 0, until: DOWN + 0.2 },
  { fx: halo, t: 0.2, until: DOWN + 1.6 },
  { fx: pillar, t: DOWN },
  { fx: area, t: DOWN + 0.15 },
]);
