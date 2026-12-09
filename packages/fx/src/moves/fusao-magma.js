// Terra e fogo: espinhos de rocha incandescente rompem o chão sob o alvo e uma coluna de fogo sobe entre eles.
import { PAL, chain } from "../../vendor/pixelfx/src/core/index.js";
import * as spike from "../../vendor/pixelfx/src/fx/nature/earth-spike.js";
import * as pillar from "../../vendor/pixelfx/src/fx/fire/flame-pillar.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import { castAct } from "./_fusao.js";

const REL = 0.8,
  TX = 160;

export const meta = { size: [320, 200], origin: [50, 180], duration: 4.2, loop: false, actor: 2 };

export const act = castAct(REL, 4.2, TX, [
  { t: REL + 0.15, stop: 0.16, shake: 0.4, amp: 3, push: 3, straw: 24, skin: "char" },
  { t: REL + 2.9, push: 0, straw: 0, flash: 0, skin: null },
]);

export const create = chain([
  { fx: charge, t: 0, until: REL, x: 4, y: -6, palette: PAL.lava },
  { fx: spike, t: REL, until: REL + 3, x: TX, palette: PAL.lava },
  { fx: pillar, t: REL + 0.3, until: REL + 2.6, x: TX, height: 90, palette: PAL.fire },
]);
