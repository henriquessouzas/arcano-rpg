// Tiro de precisão rúnico: mira parada, runas se juntam no cano, um disparo longo atravessa o alvo.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as beam from "../../vendor/pixelfx/src/fx/arcane/arcane-beam.js";
import * as muzzle from "../../vendor/pixelfx/src/fx/projectiles/muzzle-pistol.js";
import * as crit from "../../vendor/pixelfx/src/fx/impacts/crit-hit.js";
import { tinted } from "./_chain.js";

const MX = 28,
  BY = -32,
  FIRE = 0.9,
  TX = 206;

export const meta = {
  size: [300, 90],
  origin: [60, 82],
  duration: 2.1,
  loop: false,
  actor: 2,
};

const REST_ = { ...READY, weapon: "pistol", sa: 0.9, fx: 10, fy: -17, bx: 7, by: -16 };
const AIM = {
  ...REST_,
  crouch: 4,
  lean: 3,
  fx: 18,
  fy: -28,
  sa: 0,
  bx: 12,
  by: -25,
  ffx: 12,
  fbx: -10,
  toeB: true,
};
const KICK = { ...AIM, lean: -2, x: -3, fx: 15, fy: -34, sa: -0.6, by: -29 };

export const act = {
  target: { x: TX },
  poses: [
    [-0.4, REST_],
    [-0.1, AIM],
    [0.4, { ...AIM, crouch: 5 }],
    [FIRE - 0.01, { ...AIM, crouch: 5 }],
    [FIRE, KICK, "snap"],
    [FIRE + 0.25, { ...AIM, crouch: 3 }],
    [1.6, REST_],
    [2.1, REST_],
  ],
  hits: [{ t: FIRE + 0.04, stop: 0.12, shake: 0.2, amp: 2, push: 3, straw: 14, y: -30, kick: 1 }],
};

export const create = tinted([
  { fx: charge, t: 0, until: FIRE, x: MX - 15, y: BY + 22 },
  { fx: muzzle, t: FIRE, x: MX, height: -BY },
  { fx: beam, t: FIRE, until: FIRE + 0.22, x: MX - 15, y: BY + 24 },
  { fx: crit, t: FIRE + 0.04, x: TX - 8, height: 30 },
]);
