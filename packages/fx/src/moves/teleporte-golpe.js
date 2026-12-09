// Teleporte e golpe: some num lampejo, reaparece colado no alvo e corta antes que ele reaja.
import { READY, shiftKeys, shiftHits } from "../../vendor/pixelfx/src/core/index.js";
import * as slash from "../../vendor/pixelfx/src/fx/melee/sword-slash.js";
import { lampejo } from "./_pecas.js";
import { tinted } from "./_chain.js";

const TX = 190,
  NEAR = TX - 58, // onde ele reaparece: a distância do corte
  OUT = 0.2, // some
  IN = 0.55, // reaparece
  CUT = 0.85;

export const meta = { size: [290, 110], origin: [50, 98], duration: 2.6, loop: false, actor: 2 };

const SWORD = { ...READY, weapon: "sword", sa: -1.2, fx: 10, fy: -19 };

export const actorAlpha = (t) => (t >= OUT && t < IN ? 0 : 1);

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, SWORD],
    [OUT - 0.08, { ...SWORD, crouch: 6, lean: 3 }],
    [IN, { ...SWORD, x: NEAR, crouch: 6, lean: 3 }, "snap"],
    ...shiftKeys(slash.act.poses, CUT, { dx: NEAR }).filter(([t]) => t > IN),
    [2.6, { ...SWORD, x: NEAR }],
  ].sort((a, b) => a[0] - b[0]),
  hits: shiftHits(slash.act.hits, CUT),
};

export const create = tinted([
  { fx: lampejo, t: OUT - 0.1 },
  { fx: lampejo, t: IN - 0.12, x: NEAR },
  { fx: slash, t: CUT, x: NEAR },
]);
