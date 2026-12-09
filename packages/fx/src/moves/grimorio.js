// Grimório: runas giram sob os pés enquanto um selo é escrito no ar e explode no alvo.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as circle from "../../vendor/pixelfx/src/fx/arcane/rune-circle.js";
import * as sigil from "../../vendor/pixelfx/src/fx/shadow/hex-sigil.js";
import * as burst from "../../vendor/pixelfx/src/fx/arcane/mana-burst.js";
import { tinted } from "./_chain.js";

const TX = 150,
  BURST = 3.4;

export const meta = {
  size: [280, 170],
  origin: [70, 150],
  duration: 5.2,
  loop: false,
  actor: 2,
};

const READ = { ...READY, crouch: 2, fx: 12, fy: -24, bx: 10, by: -24, ffx: 9, fbx: -7 };
const PUSH = {
  ...READY,
  crouch: 4,
  lean: 4,
  fx: 20,
  fy: -30,
  bx: 16,
  by: -28,
  ffx: 12,
  fbx: -10,
  toeB: true,
};

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, READY],
    [0, READ],
    [1.2, { ...READ, crouch: 3 }],
    [2.4, READ],
    [BURST - 0.25, { ...READ, lean: -3 }],
    [BURST, PUSH, "snap"],
    [4.2, { ...PUSH, crouch: 2 }],
    [5.2, READY],
  ],
  hits: [{ t: BURST + 0.1, stop: 0.12, shake: 0.3, amp: 2, push: 3, straw: 18, y: -30 }],
};

export const create = tinted([
  { fx: circle, t: 0, until: 4.2 },
  { fx: sigil, t: 0.1, x: 72, y: -10 },
  { fx: burst, t: BURST, x: TX, y: -26 },
]);
