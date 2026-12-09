// Vento e fogo: um redemoinho se levanta no alvo e pega fogo de baixo para cima.
import { PAL, chain } from "../../vendor/pixelfx/src/core/index.js";
import * as tornado from "../../vendor/pixelfx/src/fx/nature/tornado.js";
import * as fireTornado from "../../vendor/pixelfx/src/fx/fire/fire-tornado.js";
import * as ring from "../../vendor/pixelfx/src/fx/fire/fire-ring.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import { castAct } from "./_fusao.js";

const REL = 0.8,
  IGNITE = REL + 0.9,
  END = IGNITE + 1.8,
  TX = 160;

export const meta = {
  size: [300, 190],
  origin: [50, 170],
  duration: END + 0.8,
  loop: false,
  actor: 2,
};

export const act = castAct(REL, END + 0.8, TX, [
  { t: REL + 0.3, stop: 0.04, push: 1.5, straw: 12 },
  { t: IGNITE, stop: 0.14, shake: 0.3, amp: 2, push: 2.4, straw: 20, skin: "char" },
  { t: END + 0.2, push: 0, straw: 0, flash: 0, skin: null },
]);

export const create = chain([
  { fx: charge, t: 0, until: REL, x: 4, y: -6, palette: PAL.dust },
  { fx: tornado, t: REL, until: IGNITE + 0.3, x: TX, palette: PAL.smoke },
  { fx: fireTornado, t: IGNITE, until: END, x: TX, height: 100, palette: PAL.fire },
  { fx: ring, t: IGNITE, until: END, x: TX, palette: PAL.fire },
]);
