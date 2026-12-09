// Gelo e vento: um redemoinho de neve envolve o alvo e explode numa nova de gelo.
import { PAL, chain } from "../../vendor/pixelfx/src/core/index.js";
import * as tornado from "../../vendor/pixelfx/src/fx/nature/tornado.js";
import * as nova from "../../vendor/pixelfx/src/fx/ice/frost-nova.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import { castAct } from "./_fusao.js";

const REL = 0.8,
  BURST = REL + 1.3,
  TX = 170;

export const meta = {
  size: [340, 200],
  origin: [50, 160],
  duration: BURST + 2.6,
  loop: false,
  actor: 2,
};

export const act = castAct(REL, BURST + 2.6, TX, [
  { t: REL + 0.3, stop: 0.04, push: 1.2, straw: 8 },
  { t: BURST, stop: 0.16, shake: 0.3, amp: 3, push: 2.6, straw: 16, skin: "ice", shiver: 1.4 },
  { t: BURST + 2.2, push: 0, straw: 0, flash: 0, skin: null },
]);

export const create = chain([
  { fx: charge, t: 0, until: REL, x: 4, y: -6, palette: PAL.ice },
  { fx: tornado, t: REL, until: BURST + 0.2, x: TX, palette: PAL.ice },
  { fx: nova, t: BURST, x: TX, palette: PAL.ice },
]);
