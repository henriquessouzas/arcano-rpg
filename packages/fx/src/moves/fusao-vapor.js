// Fogo e gelo: uma bola de fogo e uma lança de gelo voam juntas e explodem em vapor no alvo.
import { PAL } from "../../vendor/pixelfx/src/core/index.js";
import * as charge from "../../vendor/pixelfx/src/fx/arcane/spell-charge.js";
import * as fireball from "../../vendor/pixelfx/src/fx/fire/fireball.js";
import * as lance from "../../vendor/pixelfx/src/fx/ice/ice-lance.js";
import * as plasma from "../../vendor/pixelfx/src/fx/explosions/plasma-explosion.js";
import { chain } from "../../vendor/pixelfx/src/core/index.js";
import { castAct } from "./_fusao.js";

const REL = 0.9,
  FLY = 0.4,
  HIT = REL + FLY,
  TX = 190;
const STEAM = ["#262a36", "#3e4656", "#66728a", "#9aa8bc", "#cad6e4", "#eef4fa", "#ffffff"];
const fly = (from) => (t) => from + ((t - REL) * (TX - from - 6)) / FLY;

export const meta = {
  size: [320, 210],
  origin: [60, 160],
  duration: HIT + 1.8,
  loop: false,
  actor: 2,
};

export const act = castAct(REL, HIT + 1.8, TX, [
  { t: HIT, stop: 0.18, shake: 0.4, amp: 3, push: 3.6, straw: 26, y: -24 },
  { t: HIT + 0.05, push: 0, straw: 0, skin: "ice" },
  { t: HIT + 1.4, push: 0, straw: 0, flash: 0, skin: null },
]);

export const create = chain([
  { fx: charge, t: 0, until: REL, x: 4, y: -6, palette: PAL.fire },
  { fx: charge, t: 0.15, until: REL, x: 4, y: 2, palette: PAL.ice },
  { fx: fireball, t: REL, until: HIT, x: fly(30), y: -30, palette: PAL.fire },
  { fx: lance, t: REL, until: HIT, x: fly(30), y: -20, palette: PAL.ice },
  { fx: plasma, t: HIT, x: TX, y: -26, palette: STEAM, accent: STEAM.slice(1, 6) },
]);
