// Tiro de sniper: ajoelhado, uma mira laser treme até parar no alvo e um único disparo pesado o derruba.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as muzzle from "../../vendor/pixelfx/src/fx/projectiles/muzzle-shotgun.js";
import * as tracer from "../../vendor/pixelfx/src/fx/projectiles/bullet-tracer.js";
import * as crit from "../../vendor/pixelfx/src/fx/impacts/crit-hit.js";
import { mira } from "./_pecas.js";
import { tinted, shot } from "./_chain.js";

const MX = 30,
  BY = -27,
  FIRE = 1.5,
  TX = 250;

export const meta = { size: [330, 96], origin: [50, 88], duration: 3.4, loop: false, actor: 2 };

const REST_ = { ...READY, weapon: "pistol", sa: 0.9, fx: 10, fy: -17, bx: 7, by: -16 };
// ajoelhado, as duas mãos na arma, o ombro encostado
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
  fby: -1,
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
    [2.6, REST_],
    [3.4, REST_],
  ],
  hits: [{ t: FIRE + 0.05, stop: 0.2, shake: 0.3, amp: 3, push: 4, straw: 22, y: -30, kick: 1 }],
};

export const create = tinted([
  { fx: mira, t: 0.1, until: FIRE, x: MX + 2, y: BY, length: TX - MX - 10 },
  ...shot({ muzzle, tracer, spark: crit }, FIRE, { from: MX, to: TX, y: BY, fly: 0.05 }),
]);
