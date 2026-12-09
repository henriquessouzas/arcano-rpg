// Água e raio: uma onda varre o alvo e um raio cai na água, eletrificando tudo.
import { PAL, chain } from "../../vendor/pixelfx/src/core/index.js";
import * as wave from "../../vendor/pixelfx/src/fx/water/wave-crash.js";
import * as strike from "../../vendor/pixelfx/src/fx/lightning/lightning-strike.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import { castAct } from "./_fusao.js";

const REL = 0.8,
  BOLT = REL + 0.76,
  TX = 160;

export const meta = { size: [300, 280], origin: [50, 250], duration: 4, loop: false, actor: 2 };

export const act = castAct(REL, 4, TX, [
  { t: REL + 0.35, stop: 0.06, push: 2, straw: 10, y: -14 },
  { t: BOLT, stop: 0.16, shake: 0.35, amp: 3, push: 3, straw: 24, skin: "shock", shiver: 1.4 },
  { t: 3.4, push: 0, straw: 0, flash: 0, skin: null },
]);

export const create = chain([
  { fx: charge, t: 0, until: REL, x: 4, y: -6, palette: PAL.water },
  { fx: wave, t: REL, x: TX - 10, palette: PAL.water },
  { fx: strike, t: REL, x: TX, palette: PAL.electric },
]);
