// Cura à distância: a mão aponta para um aliado, luz desce sobre ele e flores de cura brotam aos pés dele.
import { READY } from "../../vendor/pixelfx/src/core/index.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as blessing from "../../vendor/pixelfx/src/fx/holy/blessing.js";
import * as bloom from "../../vendor/pixelfx/src/fx/nature/healing-bloom.js";
import * as heal from "../../vendor/pixelfx/src/fx/holy/heal.js";
import { tinted } from "./_chain.js";

const TX = 150,
  SEND = 0.9;

export const meta = { size: [260, 150], origin: [60, 132], duration: 3.8, loop: false, actor: 2 };

const HOLD = { ...READY, crouch: 3, fx: 12, fy: -24, bx: 9, by: -26 };
const POINT = { ...READY, crouch: 2, lean: 2, fx: 20, fy: -30, bx: 6, by: -22, ffx: 9, fbx: -7 };

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, READY],
    [0.1, HOLD],
    [SEND - 0.02, { ...HOLD, crouch: 4 }],
    [SEND, POINT, "snap"],
    [2.8, POINT],
    [3.4, READY],
    [3.8, READY],
  ],
  // sem empurrão: o alvo só brilha, quem recebe é um aliado
  hits: [{ t: SEND + 0.1, push: 0, straw: 0, skin: "holy" }],
};

export const create = tinted([
  { fx: charge, t: 0, until: SEND, x: 13, y: -2 },
  { fx: blessing, t: SEND, until: SEND + 2.2, x: TX },
  { fx: bloom, t: SEND + 0.3, x: TX },
  { fx: heal, t: SEND + 0.2, x: TX },
]);
