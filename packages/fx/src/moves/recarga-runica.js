// Recarga rúnica: um círculo de runas gira sob os pés e a munição se forma de luz na mão.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as circle from "../../vendor/pixelfx/src/fx/arcane/rune-circle.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as spark from "../../vendor/pixelfx/src/fx/impacts/hit-spark.js";
import { tinted } from "./_chain.js";

export const meta = {
  size: [150, 110],
  origin: [75, 96],
  duration: 2,
  loop: false,
  actor: 2,
};

const DOWN = { ...READY, weapon: "pistol", sa: 1.4, fx: 8, fy: -12, bx: 10, by: -18, crouch: 2 };
const LOAD = { ...DOWN, bx: 12, by: -14, crouch: 3 };
const READY_ = { ...READY, weapon: "pistol", sa: -0.3, fx: 12, fy: -30, bx: 7, by: -16 };

export const act = {
  poses: [
    [-0.2, { ...READY, weapon: "pistol", sa: 0.9, fx: 10, fy: -17, bx: 7, by: -16 }],
    [0, DOWN],
    [0.4, LOAD],
    [0.7, DOWN],
    [1.0, LOAD],
    [1.3, DOWN],
    [1.36, READY_, "snap"],
    [2, READY_],
  ],
};

export const create = tinted([
  { fx: circle, t: 0, until: 1.6 },
  { fx: charge, t: 0.1, until: 1.32, x: -3, y: 6 },
  { fx: spark, t: 1.34, x: 10, height: 30, aim: -1.2 },
]);
