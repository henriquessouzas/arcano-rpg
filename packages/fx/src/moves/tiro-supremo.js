// Tiro supremo: um círculo se desenha sob os pés, a energia se junta no cano e um disparo enorme rompe o alvo.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as circle from "../../vendor/pixelfx/src/fx/arcane/magic-circle-cast.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as beam from "../../vendor/pixelfx/src/fx/arcane/arcane-beam.js";
import * as muzzle from "../../vendor/pixelfx/src/fx/projectiles/muzzle-shotgun.js";
import * as burst from "../../vendor/pixelfx/src/fx/arcane/mana-burst.js";
import * as crit from "../../vendor/pixelfx/src/fx/impacts/crit-hit.js";
import { tinted } from "./_chain.js";

const MX = 28,
  BY = -32,
  FIRE = 2.2,
  TX = 206;

export const meta = {
  size: [320, 230],
  origin: [90, 200],
  duration: 4.4,
  loop: false,
  actor: 2,
};

const REST_ = { ...READY, weapon: "pistol", sa: 0.9, fx: 10, fy: -17, bx: 7, by: -16 };
const RAISE = { ...REST_, sa: -1.2, fx: 6, fy: -40, crouch: 1 };
const AIM = {
  ...REST_,
  crouch: 5,
  lean: 3,
  fx: 18,
  fy: -28,
  sa: 0,
  bx: 12,
  by: -25,
  ffx: 12,
  fbx: -11,
  toeB: true,
};
const KICK = { ...AIM, x: -6, lean: -4, fx: 14, fy: -36, sa: -0.8, by: -30 };

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, REST_],
    [0.2, RAISE],
    [1.2, RAISE],
    [1.5, AIM],
    [FIRE - 0.01, { ...AIM, crouch: 6 }],
    [FIRE, KICK, "snap"],
    [FIRE + 0.5, { ...AIM, crouch: 4 }],
    [3.6, REST_],
    [4.4, REST_],
  ],
  hits: [
    { t: FIRE + 0.05, stop: 0.2, shake: 0.4, amp: 3, push: 4, straw: 18, y: -30, kick: 1 },
    { t: FIRE + 0.5, stop: 0.04, shake: 0.2, amp: 2, push: 2, straw: 8, y: -30 },
  ],
};

export const create = tinted([
  { fx: circle, t: 0, until: 3.2 },
  { fx: charge, t: 1.3, until: FIRE, x: MX - 15, y: BY + 22 },
  { fx: muzzle, t: FIRE, x: MX, height: -BY },
  { fx: beam, t: FIRE, until: FIRE + 0.6, x: MX - 15, y: BY + 24 },
  { fx: crit, t: FIRE + 0.05, x: TX - 8, height: 30 },
  { fx: burst, t: FIRE + 0.4, x: TX, y: -24 },
]);
