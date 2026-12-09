// Lâmina de fogo e gelo: runas acendem a espada, um corte de fogo e, no rastro dele, espinhos de gelo rompem até o alvo.
import { PAL, chain, shiftKeys, shiftHits } from "../../vendor/pixelfx/src/core/index.js";
import * as slash from "../../vendor/pixelfx/src/fx/melee/sword-slash.js";
import * as spikes from "../../vendor/pixelfx/src/fx/ice/ice-spikes.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import { SWORD } from "./_fusao.js";

// fogo sem os tons escuros, para o corte aparecer
const HOT = PAL.fire.slice(3);
const CUT = 0.9,
  ICE = CUT + 0.3,
  TX = 150;

export const meta = { size: [300, 130], origin: [40, 112], duration: 4.4, loop: false, actor: 2 };

export const act = {
  target: { x: TX },
  poses: [
    [-0.3, SWORD],
    [0.1, { ...SWORD, crouch: 3, bx: 12, by: -24 }],
    ...shiftKeys(slash.act.poses, CUT).filter(([t]) => t > 0.2),
    [4.4, SWORD],
  ].sort((a, b) => a[0] - b[0]),
  hits: [
    ...shiftHits(slash.act.hits, CUT).map((h) => ({ ...h, target: false })),
    {
      t: ICE + 0.35,
      stop: 0.16,
      shake: 0.3,
      amp: 3,
      push: 2.8,
      straw: 18,
      skin: "ice",
      shiver: 1.2,
    },
    { t: 3.8, push: 0, straw: 0, flash: 0, skin: null },
  ],
};

export const create = chain([
  { fx: charge, t: 0, until: CUT - 0.1, x: 14, y: -6, palette: PAL.fire },
  { fx: slash, t: CUT, palette: HOT },
  { fx: spikes, t: ICE, x: 18, reach: TX - 10, palette: PAL.ice },
]);
