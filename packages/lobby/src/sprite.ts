import type { Direction } from "./motion";

/**
 * Avatares da sala: bonecos de 16 × 20 pixels montados por código a partir de poucas cores e
 * formas. Arte própria; nada copiado de outros jogos.
 */

export const SPRITE_W = 16;
export const SPRITE_H = 20;

export type HairShape = "nenhum" | "raspado" | "curto" | "volume" | "longo" | "rabo" | "coque";
export type Build = "esguio" | "medio" | "largo";
export type HeadExtra = "nenhum" | "chifres" | "orelhas";

export interface AvatarLook {
  readonly skin: string;
  readonly hair: string;
  readonly hairShape: HairShape;
  readonly eyes: string;
  readonly top: string;
  /** Casaco ou manto por cima; null sem. */
  readonly outer: string | null;
  readonly build: Build;
  readonly extra: HeadExtra;
  readonly extraColor: string;
}

export const DEFAULT_LOOK: AvatarLook = {
  skin: "#c98e6a",
  hair: "#3a2a20",
  hairShape: "curto",
  eyes: "#1e1a2a",
  top: "#5a6ea8",
  outer: null,
  build: "medio",
  extra: "nenhum",
  extraColor: "#d8d0c0",
};

/** Visual do mestre quando ele não escolhe um personagem: manto e capuz. */
export const GM_LOOK: AvatarLook = {
  ...DEFAULT_LOOK,
  hair: "#2a1f3a",
  hairShape: "curto",
  top: "#3c2a5a",
  outer: "#6a3fa0",
};

/** Um quadro: linhas de cores ("#rrggbb") ou null para transparente. */
export type Frame = (string | null)[][];

export type Pose = "parado" | "passo1" | "passo2" | "sentado";

const OUTLINE = "#1a1420";

function parse(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mistura duas cores ("#rrggbb"), t de 0 (a) a 1 (b). */
export function shade(a: string, b: string, t: number): string {
  const x = parse(a);
  const y = parse(b);
  const c = x.map((v, i) => Math.round(v + (y[i]! - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

class Canvas {
  readonly px: Frame = Array.from({ length: SPRITE_H }, () =>
    Array<string | null>(SPRITE_W).fill(null),
  );

  rect(x: number, y: number, w: number, h: number, c: string | null): void {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++)
        if (j >= 0 && j < SPRITE_H && i >= 0 && i < SPRITE_W) this.px[j]![i] = c;
  }

  dot(x: number, y: number, c: string): void {
    this.rect(x, y, 1, 1, c);
  }

  mirror(): Frame {
    return this.px.map((row) => [...row].reverse());
  }
}

/**
 * Desenha um quadro. "esquerda" é o espelho de "direita".
 */
export function drawAvatar(look: AvatarLook, dir: Direction, pose: Pose): Frame {
  if (dir === "esquerda") {
    const right = drawAvatar(look, "direita", pose);
    return right.map((row) => [...row].reverse());
  }
  const c = new Canvas();
  const dark = (col: string, t = 0.35) => shade(col, OUTLINE, t);
  const side = dir === "direita";
  const back = dir === "cima";
  const sit = pose === "sentado";
  const y0 = sit ? 2 : 0; // sentado, o corpo desce um pouco
  const inset = look.build === "esguio" ? 1 : look.build === "largo" ? -1 : 0;

  // ---- pernas (atrás do corpo)
  const pants = dark(look.top, 0.6);
  const boots = shade(OUTLINE, "#4a3a30", 0.4);
  if (sit) {
    c.rect(4, 15, 8, 3, OUTLINE);
    c.rect(5, 15, 6, 2, pants);
    c.rect(5, 17, 2, 1, boots);
    c.rect(9, 17, 2, 1, boots);
  } else {
    const lift = (leg: 0 | 1) =>
      (pose === "passo1" && leg === 0) || (pose === "passo2" && leg === 1) ? 1 : 0;
    const legs: [number, 0 | 1][] = side
      ? [
          [6, 0],
          [8, 1],
        ]
      : [
          [5, 0],
          [9, 1],
        ];
    for (const [lx, leg] of legs) {
      const up = lift(leg);
      c.rect(lx - 1, 16 - up, 4, 4, OUTLINE);
      c.rect(lx, 16 - up, 2, 2, pants);
      c.rect(lx, 18 - up, 2, 1, boots);
    }
  }

  // ---- corpo
  const bx = 3 + inset;
  const bw = 10 - inset * 2;
  c.rect(bx, 9 + y0, bw, 8 - (sit ? 1 : 0), OUTLINE);
  c.rect(bx + 1, 10 + y0, bw - 2, 6 - (sit ? 1 : 0), look.top);
  c.rect(bx + 1, 15 + y0 - (sit ? 1 : 0), bw - 2, 1, dark(look.top));
  if (look.outer) {
    const o = look.outer;
    if (back) c.rect(bx + 1, 10 + y0, bw - 2, 6 - (sit ? 1 : 0), o);
    else if (side) c.rect(bx + 1, 10 + y0, 3, 6 - (sit ? 1 : 0), o);
    else {
      c.rect(bx + 1, 10 + y0, 2, 6 - (sit ? 1 : 0), o);
      c.rect(bx + bw - 3, 10 + y0, 2, 6 - (sit ? 1 : 0), o);
    }
  }
  // mãos
  if (!back) {
    if (side) c.dot(9, 13 + y0, look.skin);
    else {
      c.dot(bx + 1, 14 + y0, look.skin);
      c.dot(bx + bw - 2, 14 + y0, look.skin);
    }
  }

  // ---- cabeça
  const hy = y0;
  const skinDark = dark(look.skin, 0.25);
  c.rect(3, hy + 1, 10, 9, OUTLINE);
  c.rect(4, hy + 2, 8, 7, look.skin);
  c.rect(4, hy + 8, 8, 1, skinDark);

  const hair = look.hair;
  const hairDark = dark(hair, 0.3);
  const shape = look.hairShape;

  // cabelo comprido cai por trás dos ombros
  if (shape === "longo") {
    if (back) c.rect(4, hy + 2, 8, 11, hair);
    else if (side) c.rect(3, hy + 3, 4, 9, hair);
    else {
      c.rect(3, hy + 4, 2, 8, hair);
      c.rect(11, hy + 4, 2, 8, hair);
    }
  }
  if (shape === "rabo") {
    if (back) c.rect(7, hy + 8, 2, 5, hair);
    else if (side) c.rect(2, hy + 4, 2, 6, hair);
  }

  if (shape !== "nenhum") {
    if (shape === "raspado") {
      c.rect(4, hy + 2, 8, 1, shade(hair, look.skin, 0.5));
    } else if (back) {
      c.rect(4, hy + 2, 8, 6, hair);
      c.rect(4, hy + 7, 8, 1, hairDark);
    } else if (side) {
      c.rect(4, hy + 2, 8, 2, hair);
      c.rect(4, hy + 2, 4, 5, hair);
      c.dot(11, hy + 3, hair);
    } else {
      c.rect(4, hy + 2, 8, 2, hair);
      c.rect(4, hy + 2, 1, 5, hair);
      c.rect(11, hy + 2, 1, 5, hair);
      c.dot(5, hy + 4, hair);
    }
    if (shape === "volume") {
      c.rect(2, hy + 1, 12, 3, OUTLINE);
      c.rect(3, hy, 10, 1, OUTLINE);
      c.rect(3, hy + 1, 10, 3, hair);
      c.rect(4, hy, 8, 1, hair);
      if (!back) {
        c.rect(3, hy + 4, 1, 3, hair);
        c.rect(12, hy + 4, 1, 3, hair);
      }
    }
    if (shape === "coque") {
      c.rect(6, Math.max(0, hy - 1), 4, 3, OUTLINE);
      c.rect(7, hy, 2, 2, hair);
    }
    // brilho
    if (shape !== "raspado") c.dot(6, hy + 2, shade(hair, "#ffffff", 0.3));
  }

  // ---- rosto
  if (!back) {
    if (side) {
      c.rect(10, hy + 5, 1, 2, look.eyes);
    } else {
      c.rect(6, hy + 5, 1, 2, look.eyes);
      c.rect(9, hy + 5, 1, 2, look.eyes);
    }
  }

  // ---- chifres e orelhas de bicho
  if (look.extra === "chifres") {
    c.dot(4, hy, look.extraColor);
    c.dot(11, hy, look.extraColor);
  } else if (look.extra === "orelhas") {
    c.rect(4, hy, 2, 2, hair);
    c.rect(10, hy, 2, 2, hair);
    if (!back) {
      c.dot(4, hy + 1, shade(hair, "#ffc0c0", 0.5));
      c.dot(11, hy + 1, shade(hair, "#ffc0c0", 0.5));
    }
  }

  return c.px;
}

export const DIRECTIONS: readonly Direction[] = ["baixo", "cima", "esquerda", "direita"];
export const POSES: readonly Pose[] = ["parado", "passo1", "passo2", "sentado"];

/** Quadro da animação de andar: alterna passos a cada 0,15 s. */
export function poseAt(moving: boolean, sitting: boolean, time: number): Pose {
  if (sitting) return "sentado";
  if (!moving) return "parado";
  const n = Math.floor(time / 0.15) % 4;
  return n === 0 ? "passo1" : n === 2 ? "passo2" : "parado";
}
