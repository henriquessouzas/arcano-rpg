// Piscar: some num lampejo e reaparece mais à frente, duas vezes, deixando rastros de luz.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import { lampejo } from "./_pecas.js";
import { tinted } from "./_chain.js";

const A = 0.3,
  B = 0.6,
  C = 1.3,
  D = 1.6,
  STEP = 70;

export const meta = { size: [280, 110], origin: [40, 98], duration: 2.6, loop: false, actor: 2 };

export const actorAlpha = (t) => ((t >= A && t < B) || (t >= C && t < D) ? 0 : 1);

const CROUCH = { ...READY, crouch: 7, lean: 4, toeB: true };
export const act = {
  poses: [
    [-0.2, READY],
    [A - 0.05, CROUCH],
    [B, { ...CROUCH, x: STEP }, "snap"],
    [B + 0.2, { ...READY, x: STEP }],
    [C - 0.05, { ...CROUCH, x: STEP }],
    [D, { ...CROUCH, x: STEP * 2 }, "snap"],
    [D + 0.3, { ...READY, x: STEP * 2 }],
    [2.6, { ...READY, x: STEP * 2 }],
  ],
};

export const create = tinted([
  { fx: lampejo, t: A - 0.1 },
  { fx: lampejo, t: B - 0.12, x: STEP },
  { fx: lampejo, t: C - 0.1, x: STEP },
  { fx: lampejo, t: D - 0.12, x: STEP * 2 },
]);
