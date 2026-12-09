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
  const dy = sit ? 2 : 0; // sentado, cabeça e tronco descem
  const wide = look.build === "largo" ? 1 : 0;
  const thin = look.build === "esguio" ? 1 : 0;

  const pants = dark(look.top, 0.62);
  const boots = shade(OUTLINE, "#5a4636", 0.45);
  const sleeve = look.outer ?? look.top;

  // ---- pernas
  if (sit) {
    // coxas para a frente, botas embaixo
    if (side) {
      c.rect(6, 15, 7, 4, OUTLINE);
      c.rect(7, 16, 5, 1, pants);
      c.rect(10, 17, 2, 1, boots);
    } else {
      c.rect(4, 15, 8, 5, OUTLINE);
      c.rect(5, 16, 2, 2, pants);
      c.rect(9, 16, 2, 2, pants);
      c.rect(5, 18, 2, 1, boots);
      c.rect(9, 18, 2, 1, boots);
    }
  } else if (side) {
    const swing = pose === "passo1" ? 1 : pose === "passo2" ? -1 : 0;
    for (const [lx, s] of [
      [6, -swing],
      [8, swing],
    ] as const) {
      c.rect(lx - 1 + s, 15, 4, 5, OUTLINE);
      c.rect(lx + s, 16, 2, 2, pants);
      c.rect(lx + s, 18, 2, 1, boots);
    }
  } else {
    for (const [lx, lifted] of [
      [5, pose === "passo1"],
      [9, pose === "passo2"],
    ] as const) {
      const up = lifted ? 1 : 0;
      c.rect(lx - 1, 15, 4, 5 - up, OUTLINE);
      c.rect(lx, 16, 2, 2 - up, pants);
      c.rect(lx, 18 - up, 2, 1, boots);
    }
  }

  // ---- tronco
  if (side) {
    c.rect(5 - wide, 9 + dy, 6 + wide * 2, 8 - dy, OUTLINE);
    c.rect(6 - wide, 10 + dy, 4 + wide * 2, 6 - dy, look.top);
    c.rect(6 - wide, 15, 4 + wide * 2, 1, dark(look.top));
    if (look.outer) c.rect(6 - wide, 10 + dy, 2, 6 - dy, look.outer);
  } else {
    const x0 = 4 + thin - wide;
    const w = 8 - thin * 2 + wide * 2;
    c.rect(x0, 9 + dy, w, 8 - dy, OUTLINE);
    c.rect(x0 + 1, 10 + dy, w - 2, 6 - dy, look.top);
    c.rect(x0 + 1, 15, w - 2, 1, dark(look.top));
    if (look.outer) {
      if (back) c.rect(x0 + 1, 10 + dy, w - 2, 6 - dy, look.outer);
      else {
        c.rect(x0 + 1, 10 + dy, 2, 6 - dy, look.outer);
        c.rect(x0 + w - 3, 10 + dy, 2, 6 - dy, look.outer);
      }
    }
    if (!back) c.dot(7, 10 + dy, dark(look.top, 0.2)); // gola
  }

  // ---- braços
  if (side) {
    const swing = sit ? 0 : pose === "passo1" ? -1 : pose === "passo2" ? 1 : 0;
    const ax = 7 + swing;
    c.rect(ax, 10 + dy, 2, 4, dark(sleeve, 0.2));
    c.dot(ax + 2, 11 + dy, OUTLINE);
    c.rect(ax, 14 + dy, 2, 1, look.skin);
    c.rect(ax, 15 + dy, 2, 1, OUTLINE);
  } else {
    const l = 3 + thin - wide;
    const r = 12 - thin + wide;
    for (const ax of [l, r]) {
      c.rect(ax - (ax === l ? 1 : 0), 10 + dy, 2, 6, OUTLINE);
      c.rect(ax, 10 + dy, 1, 4, dark(sleeve, 0.1));
      c.rect(ax, 14 + dy, 1, 1, back ? dark(sleeve, 0.1) : look.skin);
    }
  }

  // ---- cabeça (cabelo volumoso fica atrás, em volta dela)
  const hy = dy;
  if (look.hairShape === "volume") {
    c.rect(2, Math.max(0, hy - 1), 12, back ? 11 : 8, OUTLINE);
    c.rect(3, hy, 10, back ? 9 : 6, look.hair);
  }
  c.rect(3, hy, 10, 10, OUTLINE);
  c.rect(4, hy + 1, 8, 8, look.skin);
  c.rect(4, hy + 8, 8, 1, dark(look.skin, 0.22));

  const hair = look.hair;
  const hairDark = dark(hair, 0.3);
  const hairLight = shade(hair, "#ffffff", 0.28);
  const shape = look.hairShape;

  // comprido e rabo caem por trás
  if (shape === "longo") {
    if (back) {
      c.rect(3, hy + 2, 10, 11, OUTLINE);
      c.rect(4, hy + 1, 8, 11, hair);
    } else if (side) {
      c.rect(2, hy + 3, 5, 10, OUTLINE);
      c.rect(3, hy + 3, 3, 9, hair);
    } else {
      c.rect(2, hy + 3, 3, 10, OUTLINE);
      c.rect(11, hy + 3, 3, 10, OUTLINE);
      c.rect(3, hy + 3, 1, 9, hair);
      c.rect(12, hy + 3, 1, 9, hair);
    }
  }
  if (shape === "rabo") {
    if (back) {
      c.rect(6, hy + 8, 4, 6, OUTLINE);
      c.rect(7, hy + 8, 2, 5, hair);
    } else if (side) {
      c.rect(1, hy + 3, 4, 7, OUTLINE);
      c.rect(2, hy + 4, 2, 5, hair);
    }
  }

  if (shape === "raspado") {
    c.rect(4, hy + 1, 8, 2, shade(hair, look.skin, 0.55));
  } else if (shape !== "nenhum") {
    if (back) {
      c.rect(4, hy + 1, 8, 7, hair);
      c.rect(4, hy + 7, 8, 1, hairDark);
    } else if (side) {
      c.rect(4, hy + 1, 8, 2, hair);
      c.rect(4, hy + 1, 4, 6, hair);
      c.dot(11, hy + 3, hair);
      c.dot(7, hy + 6, hairDark);
    } else {
      c.rect(4, hy + 1, 8, 2, hair);
      c.rect(4, hy + 3, 1, 3, hair);
      c.rect(11, hy + 3, 1, 3, hair);
      c.rect(5, hy + 3, 2, 1, hair); // franja
      c.dot(9, hy + 3, hair);
    }
    c.rect(5, hy + 1, 2, 1, hairLight);
  }
  if (shape === "coque") {
    c.rect(5, Math.max(0, hy - 1), 6, 3, OUTLINE);
    c.rect(6, hy, 4, 1, hair);
    c.dot(7, hy, hairLight);
  }

  // ---- rosto
  if (!back) {
    const blush = shade(look.skin, "#ff7a7a", 0.3);
    if (side) {
      c.rect(10, hy + 4, 1, 2, look.eyes);
      c.dot(10, hy + 7, blush);
    } else {
      c.rect(6, hy + 4, 1, 2, look.eyes);
      c.rect(9, hy + 4, 1, 2, look.eyes);
      c.dot(5, hy + 6, blush);
      c.dot(10, hy + 6, blush);
    }
  }

  // ---- chifres e orelhas de bicho
  if (look.extra === "chifres") {
    const ys = Math.max(0, hy - 1);
    c.rect(3, ys, 2, 2, look.extraColor);
    c.rect(11, ys, 2, 2, look.extraColor);
    c.dot(3, ys, shade(look.extraColor, "#ffffff", 0.4));
  } else if (look.extra === "orelhas") {
    const ys = Math.max(0, hy - 1);
    c.rect(3, ys, 3, 3, OUTLINE);
    c.rect(10, ys, 3, 3, OUTLINE);
    c.rect(4, ys + 1, 1, 2, hair);
    c.rect(11, ys + 1, 1, 2, hair);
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
