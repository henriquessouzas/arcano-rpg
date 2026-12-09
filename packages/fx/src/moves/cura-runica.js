// Cura rúnica: um círculo de runas se acende sob os pés, flores de luz brotam e a cura sobe pelo corpo.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as circle from "../../vendor/pixelfx/src/fx/arcane/rune-circle.js";
import * as bloom from "../../vendor/pixelfx/src/fx/nature/healing-bloom.js";
import * as heal from "../../vendor/pixelfx/src/fx/holy/heal.js";
import { tinted } from "./_chain.js";

export const meta = { size: [200, 130], origin: [100, 112], duration: 3.6, loop: false, actor: 2 };

const PRAY = { ...READY, crouch: 2, fx: 6, fy: -30, bx: 10, by: -30, ffx: 6, fbx: -6 };
const OPEN = {
  ...READY,
  crouch: 0,
  lean: -2,
  fx: -4,
  fy: -38,
  bx: 14,
  by: -38,
  turn: 1,
  ffx: 6,
  fbx: -6,
};

export const act = {
  poses: [
    [-0.3, READY],
    [0.2, PRAY],
    [1.1, { ...PRAY, crouch: 3 }],
    [1.3, OPEN, "snap"],
    [2.6, OPEN],
    [3.2, READY],
    [3.6, READY],
  ],
};

export const create = tinted([
  { fx: circle, t: 0.1, until: 3.2 },
  { fx: bloom, t: 1.1 },
  { fx: heal, t: 1.3 },
]);
