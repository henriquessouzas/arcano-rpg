// Movimentos próprios do Arcano, montados com efeitos do pixelfx (vendor/pixelfx, MIT).
import { chain } from "../../vendor/pixelfx/src/core/index.js";

/**
 * Igual ao `chain` do pixelfx, mas a paleta escolhida para a técnica vale para todas as peças
 * (o `chain` original deixa cada peça com as cores dela).
 */
export const tinted = (cues) => (o) =>
  chain(o.palette ? cues.map((c) => ({ palette: o.palette, ...c })) : cues)(o);

/** Um tiro: clarão no cano, traçado até o alvo, faísca no impacto. */
export const shot = (fx, t, { from, to, y, fly }) => [
  { fx: fx.muzzle, t, x: from, height: -y },
  {
    fx: fx.tracer,
    t,
    until: t + fly,
    x: (u) => from + 4 + (u - t) * ((to - from - 14) / fly),
    y,
  },
  { fx: fx.spark, t: t + fly, x: to - 10, height: -y - 4 },
];
