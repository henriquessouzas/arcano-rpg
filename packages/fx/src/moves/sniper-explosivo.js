// Sniper explosivo: carrega uma bala com runas, dispara e o alvo explode logo depois do impacto.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as muzzle from "../../vendor/pixelfx/src/fx/projectiles/muzzle-shotgun.js";
import * as tracer from "../../vendor/pixelfx/src/fx/projectiles/bullet-tracer.js";
import * as spark from "../../vendor/pixelfx/src/fx/impacts/hit-spark.js";
import * as boom from "../../vendor/pixelfx/src/fx/explosions/small-explosion.js";
import { mira } from "./_pecas.js";
import { tinted, shot } from "./_chain.js";

const MX = 30,
  BY = -27,
  FIRE = 1.6,
  TX = 240,
  BOOM = FIRE + 0.35;

export const meta = { size: [360, 200], origin: [50, 190], duration: 4.4, loop: false, actor: 2 };

const REST_ = { ...READY, weapon: "pistol", sa: 0.9, fx: 10, fy: -17, bx: 7, by: -16 };
const KNEEL = {
  ...REST_,
  crouch: 9,
  lean: 4,
  fx: 20,
  fy: -24,
  sa: 0,
  bx: 15,
  by: -23,
  ffx: 11,
  fbx: -11,
  toeB: true,
};
const KICK = { ...KNEEL, x: -5, lean: -3, fx: 16, fy: -30, sa: -0.5, by: -27 };

export const act = {
  target: { x: TX },
  poses: [
    [-0.4, REST_],
    [-0.05, KNEEL],
    [FIRE - 0.02, { ...KNEEL, crouch: 10 }],
    [FIRE, KICK, "snap"],
    [FIRE + 0.4, { ...KNEEL, x: -2 }],
    [3, REST_],
    [4.4, REST_],
  ],
  hits: [
    { t: FIRE + 0.05, stop: 0.1, shake: 0.15, amp: 2, push: 2, straw: 10, y: -30 },
    { t: BOOM, stop: 0.16, shake: 0.45, amp: 4, push: 4, straw: 30, skin: "char" },
  ],
};

export const create = tinted([
  { fx: charge, t: 0, until: 0.9, x: MX - 13, y: BY + 22 },
  { fx: mira, t: 0.6, until: FIRE, x: MX + 2, y: BY, length: TX - MX - 10 },
  ...shot({ muzzle, tracer, spark }, FIRE, { from: MX, to: TX, y: BY, fly: 0.05 }),
  { fx: boom, t: BOOM, x: TX, size: 0.7 },
]);
