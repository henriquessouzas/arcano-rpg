// Pistolas duplas: uma arma em cada mão, disparos alternados em rajada.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as muzzle from "../../vendor/pixelfx/src/fx/projectiles/muzzle-pistol.js";
import * as tracer from "../../vendor/pixelfx/src/fx/projectiles/bullet-tracer.js";
import * as spark from "../../vendor/pixelfx/src/fx/impacts/hit-spark.js";
import { shot, tinted } from "./_chain.js";

const SHOTS = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78],
  FLY = 0.1,
  TX = 186;
const HIGH = { x: 28, y: -32 },
  LOW = { x: 24, y: -27 };

export const meta = {
  size: [280, 80],
  origin: [60, 74],
  duration: 1.9,
  loop: false,
  actor: 2,
};

const REST_ = {
  ...READY,
  weapon: "pistol",
  offWeapon: "pistol",
  sa: 0.9,
  fx: 10,
  fy: -17,
  bx: 7,
  by: -16,
};
const AIM = {
  ...REST_,
  crouch: 3,
  lean: 2,
  fx: 18,
  fy: -28,
  sa: 0,
  bx: 14,
  by: -23,
  ffx: 11,
  fbx: -9,
};
const KICK_N = { ...AIM, fy: -33, sa: -0.45 };
const KICK_F = { ...AIM, by: -27 };
const keys = SHOTS.flatMap((t, i) => [
  [t, AIM],
  [t + 0.001, i % 2 ? KICK_F : KICK_N, "snap"],
  [t + 0.07, AIM],
]);

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, REST_],
    [-0.05, AIM],
    ...keys,
    [1.1, { ...AIM, crouch: 1 }],
    [1.5, REST_],
    [1.9, REST_],
  ],
  hits: SHOTS.map((t, i) => ({
    t: t + FLY,
    stop: i === SHOTS.length - 1 ? 0.08 : 0.02,
    shake: 0.06,
    amp: 1,
    push: i % 2 ? -1.4 : 1.6,
    straw: 8,
    y: -30,
    kick: 1,
  })),
};

export const create = tinted(
  SHOTS.flatMap((t, i) => {
    const g = i % 2 ? LOW : HIGH;
    return shot({ muzzle, tracer, spark }, t, { from: g.x, to: TX, y: g.y, fly: FLY });
  }),
);
