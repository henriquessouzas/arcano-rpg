// Formas da arma: a mesma arma muda de forma entre os golpes (cajado, espada, lança) e termina como barreira.
import { READY, shiftKeys, shiftHits } from "../../vendor/pixelfx/src/core/index.js";
import * as slash from "../../vendor/pixelfx/src/fx/melee/sword-slash.js";
import * as thrust from "../../vendor/pixelfx/src/fx/melee/thrust.js";
import * as sweep from "../../vendor/pixelfx/src/fx/melee/spear-sweep.js";
import * as shield from "../../vendor/pixelfx/src/fx/holy/divine-shield.js";
import * as spark from "../../vendor/pixelfx/src/fx/impacts/hit-spark.js";
import { tinted } from "./_chain.js";

// quando cada forma golpeia
const SWORD = 0.9,
  SPEAR = 2.2,
  SWEEP = 3.5,
  WALL = 4.6;

export const meta = {
  size: [240, 110],
  origin: [80, 96],
  duration: 6.4,
  loop: false,
  actor: 2,
};

const STAFF = { ...READY, weapon: "spear", fx: 12, fy: -21, sa: -1.3 };
const WALL_POSE = { ...READY, fx: 14, fy: -30, bx: 10, by: -30, crouch: 3, ffx: 11, fbx: -9 };
// troca de forma: a arma some num clarão na mão
const morph = (t) => ({ fx: spark, t, x: 14, height: 26, aim: -1.4 });
const as = (weapon, keys) => keys.map(([t, pose, how]) => [t, { ...pose, weapon }, how]);

export const act = {
  target: { x: 76 },
  poses: [
    [-0.3, STAFF],
    [0.2, { ...STAFF, crouch: 2 }],
    ...as("sword", shiftKeys(slash.act.poses, SWORD)),
    ...as("spear", shiftKeys(thrust.act.poses, SPEAR)),
    ...as("spear", shiftKeys(sweep.act.poses, SWEEP)),
    [WALL - 0.2, WALL_POSE],
    [WALL + 1.4, WALL_POSE],
    [6.4, STAFF],
  ].sort((a, b) => a[0] - b[0]),
  hits: [
    ...shiftHits(slash.act.hits, SWORD),
    ...shiftHits(thrust.act.hits, SPEAR),
    ...shiftHits(sweep.act.hits ?? [], SWEEP),
  ],
};

export const create = tinted([
  morph(0.35),
  { fx: slash, t: SWORD },
  morph(SPEAR - 0.6),
  { fx: thrust, t: SPEAR },
  { fx: sweep, t: SWEEP },
  morph(WALL - 0.3),
  { fx: shield, t: WALL, until: WALL + 1.6 },
]);
