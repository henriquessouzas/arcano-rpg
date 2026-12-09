// Peças pequenas desenhadas aqui mesmo, para os movimentos próprios.
import { PAL, fit, Rng, WHITE, ease } from "../../vendor/pixelfx/src/core/index.js";

/**
 * Lampejo de teleporte: uma coluna de luz que se fecha numa linha, um anel no chão e faíscas
 * espirrando. Fica nos pés (0, 0).
 */
export const lampejo = {
  meta: {
    size: [80, 90],
    origin: [40, 80],
    duration: 0.7,
    loop: false,
    options: { palette: PAL.arcane, seed: 3 },
  },
  draw(p, t, o) {
    const C = fit(o.palette, 8);
    const D = lampejo.meta.duration;
    const u = t / D;
    // coluna: larga no começo, fina e alta no meio, some no fim
    const open = u < 0.25 ? ease.outQuart(u / 0.25) : 1 - ease.inQuad((u - 0.25) / 0.75);
    const w = Math.max(0, (u < 0.25 ? 7 : 7 * (1 - (u - 0.25) / 0.5)) * open);
    const h = 46 + 18 * Math.min(1, u * 3);
    if (w > 0.4) {
      for (let y = 0; y > -h; y--) {
        const k = 1 - Math.abs(y + h / 2) / (h / 2);
        const half = w * (0.5 + 0.5 * k);
        for (let x = -half; x <= half; x += 1) {
          const edge = Math.abs(x) > half - 1.2;
          p.dot(x, y, edge ? C[5] : Math.abs(x) < half * 0.4 ? WHITE : C[6]);
        }
      }
      p.glowLine(0, 0, 0, -h, w * 2 + 6, C[5], 0.35 * open);
    }
    // anel no chão
    const r = 4 + 22 * ease.outQuart(Math.min(1, u * 1.6));
    const fade = 1 - u;
    if (fade > 0.05)
      for (let a = 0; a < Math.PI * 2; a += 0.12)
        p.dot(Math.cos(a) * r, Math.sin(a) * r * 0.3, a % 0.48 < 0.12 ? WHITE : C[5], fade);
    // faíscas
    const R = new Rng(o.seed);
    for (let i = 0; i < 18; i++) {
      const ang = R.range(-Math.PI, 0),
        sp = R.range(14, 40),
        life = R.range(0.35, 0.65),
        t0 = R.range(0, 0.15);
      const k = (t - t0) / life;
      if (k < 0 || k > 1) continue;
      const d = sp * ease.outQuad(k);
      p.dot(Math.cos(ang) * d, -20 + Math.sin(ang) * d + k * k * 10, k < 0.4 ? WHITE : C[6], 1 - k);
    }
  },
};

/** Mira laser: uma linha fina e tremida até o alvo, com um ponto aceso nele. Sai do cano (0, 0). */
export const mira = {
  meta: {
    size: [260, 20],
    origin: [0, 10],
    duration: 0.9,
    loop: false,
    options: { palette: PAL.blood, seed: 2, length: 180 },
  },
  draw(p, t, o) {
    const C = fit(o.palette, 8);
    const L = o.length;
    const on = Math.min(1, t / 0.12) * (t > mira.meta.duration - 0.06 ? 0 : 1);
    if (!on) return;
    const blink = Math.floor(t * 24) % 5 === 0 ? 0.55 : 0.85;
    for (let x = 2; x < L; x++) if ((x + Math.floor(t * 40)) % 3) p.dot(x, 0, C[5], blink * on);
    p.dot(L, 0, WHITE);
    p.dot(L - 1, 0, C[6]);
    p.dot(L + 1, 0, C[6]);
    p.dot(L, -1, C[6]);
    p.dot(L, 1, C[6]);
    p.glow(L, 0, 6, C[5], 0.5 * on);
  },
};
