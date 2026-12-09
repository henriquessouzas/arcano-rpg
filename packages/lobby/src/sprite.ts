import type { Direction } from "./motion";

/**
 * Avatares da sala: bonecos de 16 × 24 pixels montados por código a partir da aparência do
 * personagem. As 4 primeiras linhas ficam livres para chapéus, coroas e chifres. Arte própria;
 * nada copiado de outros jogos.
 */

export const SPRITE_W = 16;
export const SPRITE_H = 24;
/** Linhas acima da cabeça, reservadas para o que vai por cima dela. */
export const HEADROOM = 4;

export type HairShape =
  | "nenhum"
  | "raspado"
  | "curto"
  | "volume"
  | "longo"
  | "rabo"
  | "coque"
  | "tranca"
  | "chiquinha"
  | "moicano";
export type Build = "esguio" | "medio" | "largo";
export type HeadExtra = "nenhum" | "chifres" | "orelhas";
export type Beard = "nenhuma" | "curta" | "cheia";
export type Headwear =
  "nenhum" | "capuz" | "bruxa" | "coroa" | "tiara" | "elmo" | "chapeu" | "flor" | "faixa";

export interface AvatarLook {
  readonly skin: string;
  readonly hair: string;
  readonly hairShape: HairShape;
  readonly bangs: boolean;
  readonly beard: Beard;
  readonly eyes: string;
  readonly top: string;
  /** Casaco ou manto por cima; null sem. */
  readonly outer: string | null;
  /** O que vai por cima desce até os pés (manto, capa, sobretudo). */
  readonly cape: boolean;
  readonly dress: boolean;
  readonly armor: boolean;
  readonly bust: boolean;
  readonly build: Build;
  readonly extra: HeadExtra;
  readonly extraColor: string;
  readonly pointyEars: boolean;
  readonly wings: string | null;
  readonly headwear: Headwear;
  /** Cor de detalhes: chapéus, faixas, flores. */
  readonly accent: string;
}

export const DEFAULT_LOOK: AvatarLook = {
  skin: "#c98e6a",
  hair: "#3a2a20",
  hairShape: "curto",
  bangs: false,
  beard: "nenhuma",
  eyes: "#1e1a2a",
  top: "#5a6ea8",
  outer: null,
  cape: false,
  dress: false,
  armor: false,
  bust: false,
  build: "medio",
  extra: "nenhum",
  extraColor: "#d8d0c0",
  pointyEars: false,
  wings: null,
  headwear: "nenhum",
  accent: "#d4a94a",
};

/** Visual do mestre quando ele não escolhe um personagem: manto longo e capuz. */
export const GM_LOOK: AvatarLook = {
  ...DEFAULT_LOOK,
  hair: "#2a1f3a",
  top: "#3c2a5a",
  outer: "#6a3fa0",
  cape: true,
  headwear: "capuz",
  accent: "#6a3fa0",
};

/** Um quadro: linhas de cores ("#rrggbb") ou null para transparente. */
export type Frame = (string | null)[][];

export type Pose = "parado" | "passo1" | "passo2" | "sentado";

const OUTLINE = "#1a1420";
const GOLD = "#e2b54a";
const METAL = "#9aa3b5";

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

/** Tela do quadro. As coordenadas de desenho começam na cabeça; acima dela, y negativo. */
class Canvas {
  readonly px: Frame = Array.from({ length: SPRITE_H }, () =>
    Array<string | null>(SPRITE_W).fill(null),
  );

  rect(x: number, y: number, w: number, h: number, c: string | null): void {
    for (let j = y + HEADROOM; j < y + HEADROOM + h; j++)
      for (let i = x; i < x + w; i++)
        if (j >= 0 && j < SPRITE_H && i >= 0 && i < SPRITE_W) this.px[j]![i] = c;
  }

  /** Retângulo com contorno de 1 pixel. */
  box(x: number, y: number, w: number, h: number, c: string): void {
    this.rect(x, y, w, h, OUTLINE);
    this.rect(x + 1, y + 1, w - 2, h - 2, c);
  }

  dot(x: number, y: number, c: string): void {
    this.rect(x, y, 1, 1, c);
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
  const light = (col: string, t = 0.3) => shade(col, "#ffffff", t);
  const side = dir === "direita";
  const back = dir === "cima";
  const front = !side && !back;
  const sit = pose === "sentado";
  const dy = sit ? 2 : 0; // sentado, cabeça e tronco descem
  const hy = dy;
  const wide = look.build === "largo" ? 1 : 0;
  const thin = look.build === "esguio" ? 1 : 0;

  const pants = dark(look.top, 0.62);
  const boots = shade(OUTLINE, "#5a4636", 0.45);
  const sleeve = look.outer ?? look.top;
  const capeColor = look.cape ? (look.outer ?? look.top) : null;

  // ---- asas (sempre atrás)
  if (look.wings) {
    const w = look.wings;
    if (side) {
      c.box(1, 7 + dy, 6, 7, w);
      c.rect(2, 8 + dy, 3, 1, light(w));
    } else {
      const big = back ? 1 : 0;
      c.box(0, 7 + dy - big, 5, 7 + big, w);
      c.box(11, 7 + dy - big, 5, 7 + big, w);
      c.rect(1, 8 + dy - big, 2, 1, light(w));
      c.rect(13, 8 + dy - big, 2, 1, light(w));
    }
  }

  // ---- capa por trás do corpo (de frente e de lado)
  if (capeColor && !back) {
    if (side) c.box(2, 9 + dy, 6, 11 - dy, dark(capeColor, 0.15));
    else c.box(3, 9 + dy, 10, 11 - dy, dark(capeColor, 0.2));
  }

  // ---- cabelo que cai por trás (longo, trança)
  const hair = look.hair;
  const hairDark = dark(hair, 0.3);
  const hairLight = light(hair, 0.28);
  const shape = look.hairShape;
  const hooded = look.headwear === "capuz" || look.headwear === "elmo";
  if (!hooded && shape === "longo") {
    if (side) c.box(2, hy + 3, 5, 10, hair);
    else if (front) {
      c.box(2, hy + 3, 3, 10, hair);
      c.box(11, hy + 3, 3, 10, hair);
    }
  }
  if (!hooded && shape === "tranca" && side) {
    c.box(2, hy + 5, 3, 9, hair);
    for (let j = 0; j < 3; j++) c.dot(3, hy + 7 + j * 2, hairDark);
  }

  // ---- pernas
  if (look.dress && !sit) {
    // saia que abre embaixo
    c.rect(4 - wide, 13, 8 + wide * 2, 6, OUTLINE);
    c.rect(3 - wide, 16, 10 + wide * 2, 3, OUTLINE);
    c.rect(5 - wide, 14, 6 + wide * 2, 4, look.top);
    c.rect(4 - wide, 16, 8 + wide * 2, 2, look.top);
    c.rect(4 - wide, 17, 8 + wide * 2, 1, dark(look.top, 0.25));
    const step = pose === "passo1" ? -1 : pose === "passo2" ? 1 : 0;
    c.rect(5 + step, 19, 2, 1, boots);
    c.rect(9 - step, 19, 2, 1, boots);
  } else if (sit) {
    const legs = look.dress ? look.top : pants;
    if (side) {
      c.rect(6, 15, 7, 4, OUTLINE);
      c.rect(7, 16, 5, 1, legs);
      c.rect(10, 17, 2, 1, boots);
    } else {
      c.rect(4, 15, 8, 5, OUTLINE);
      c.rect(5, 16, 2, 2, legs);
      c.rect(9, 16, 2, 2, legs);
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
  const plate = look.armor ? light(look.top, 0.35) : null;
  if (side) {
    c.rect(5 - wide, 9 + dy, 6 + wide * 2, 8 - dy, OUTLINE);
    c.rect(6 - wide, 10 + dy, 4 + wide * 2, 6 - dy, look.top);
    c.rect(6 - wide, 15, 4 + wide * 2, 1, dark(look.top));
    if (look.outer) c.rect(6 - wide, 10 + dy, 2, 6 - dy, look.outer);
    if (plate) c.rect(8, 10 + dy, 2, 1, plate);
    if (look.bust) c.dot(10 + wide, 12 + dy, look.top);
  } else {
    const x0 = 4 + thin - wide;
    const w = 8 - thin * 2 + wide * 2;
    c.rect(x0, 9 + dy, w, 8 - dy, OUTLINE);
    c.rect(x0 + 1, 10 + dy, w - 2, 6 - dy, look.top);
    c.rect(x0 + 1, 15, w - 2, 1, dark(look.top));
    if (plate && front) {
      c.rect(x0 + 1, 10 + dy, w - 2, 1, plate);
      c.dot(7, 12 + dy, plate);
    }
    if (look.bust && front) c.rect(x0 + 2, 12 + dy, w - 4, 1, dark(look.top, 0.22));
    if (look.outer) {
      if (back) c.rect(x0 + 1, 10 + dy, w - 2, 6 - dy, look.outer);
      else {
        c.rect(x0 + 1, 10 + dy, 2, 6 - dy, look.outer);
        c.rect(x0 + w - 3, 10 + dy, 2, 6 - dy, look.outer);
      }
    }
    if (front && !look.outer) c.dot(7, 10 + dy, dark(look.top, 0.2)); // gola
    if (front && !look.dress) c.rect(x0 + 1, 14, w - 2, 1, dark(look.top, 0.45)); // cinto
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

  // ---- capa por cima das costas
  if (capeColor && back) {
    c.box(3, 9 + dy, 10, 11 - dy, capeColor);
    c.rect(4, 10 + dy, 1, 8 - dy, light(capeColor, 0.15));
  }

  // ---- cabeça
  if (!hooded && shape === "volume") {
    c.box(2, hy - 1, 12, back ? 11 : 8, hair);
  }
  if (!hooded && shape === "chiquinha") {
    c.box(1, hy + 4, 3, 5, hair);
    c.box(12, hy + 4, 3, 5, hair);
  }
  c.rect(3, hy, 10, 10, OUTLINE);
  c.rect(4, hy + 1, 8, 8, look.skin);
  c.rect(4, hy + 8, 8, 1, dark(look.skin, 0.22));

  // orelhas pontudas (antes do cabelo, que pode cobrir a base)
  if (look.pointyEars && !hooded) {
    if (side) {
      c.box(3, hy + 3, 3, 3, look.skin);
      c.dot(2, hy + 3, OUTLINE);
    } else if (front) {
      c.rect(1, hy + 3, 3, 3, OUTLINE);
      c.rect(12, hy + 3, 3, 3, OUTLINE);
      c.rect(2, hy + 4, 2, 1, look.skin);
      c.rect(12, hy + 4, 2, 1, look.skin);
      c.dot(1, hy + 3, look.skin);
      c.dot(14, hy + 3, look.skin);
    }
  }

  // ---- cabelo por cima
  if (!hooded) {
    if (shape === "raspado") {
      c.rect(4, hy + 1, 8, 2, shade(hair, look.skin, 0.55));
    } else if (shape === "moicano") {
      c.rect(4, hy + 1, 8, 1, shade(hair, look.skin, 0.6));
      c.rect(6, hy - 2, 4, 4, OUTLINE);
      c.rect(7, hy - 1, 2, 3, hair);
      c.dot(7, hy - 1, hairLight);
    } else if (shape !== "nenhum") {
      if (back) {
        c.rect(4, hy + 1, 8, 7, hair);
        c.rect(4, hy + 7, 8, 1, hairDark);
        if (shape === "longo") {
          c.rect(3, hy + 2, 10, 11, OUTLINE);
          c.rect(4, hy + 1, 8, 11, hair);
          c.rect(4, hy + 11, 8, 1, hairDark);
        }
        if (shape === "rabo" || shape === "tranca") {
          const len = shape === "tranca" ? 8 : 6;
          c.rect(6, hy + 8, 4, len, OUTLINE);
          c.rect(7, hy + 8, 2, len - 1, hair);
          if (shape === "tranca") for (let j = 0; j < 3; j++) c.dot(7, hy + 9 + j * 2, hairDark);
        }
      } else if (side) {
        c.rect(4, hy + 1, 8, 2, hair);
        c.rect(4, hy + 1, 4, 6, hair);
        c.dot(11, hy + 3, hair);
        c.dot(7, hy + 6, hairDark);
        if (shape === "rabo") {
          c.rect(1, hy + 3, 4, 7, OUTLINE);
          c.rect(2, hy + 4, 2, 5, hair);
        }
      } else {
        c.rect(4, hy + 1, 8, 2, hair);
        c.rect(4, hy + 3, 1, 3, hair);
        c.rect(11, hy + 3, 1, 3, hair);
        if (look.bangs) c.rect(5, hy + 3, 6, 1, hair);
        else {
          c.rect(5, hy + 3, 2, 1, hair); // franja de lado
          c.dot(9, hy + 3, hair);
        }
        if (shape === "longo") {
          c.rect(3, hy + 3, 1, 9, hair);
          c.rect(12, hy + 3, 1, 9, hair);
        }
        if (shape === "tranca") {
          c.rect(11, hy + 6, 3, 8, OUTLINE);
          c.rect(12, hy + 6, 1, 7, hair);
          c.dot(12, hy + 8, hairDark);
          c.dot(12, hy + 10, hairDark);
        }
      }
      c.rect(5, hy + 1, 2, 1, hairLight);
    }
    if (shape === "coque") {
      c.rect(5, hy - 2, 6, 3, OUTLINE);
      c.rect(6, hy - 1, 4, 1, hair);
      c.dot(7, hy - 1, hairLight);
    }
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

  // ---- barba
  if (look.beard !== "nenhuma" && !back) {
    if (side) {
      c.rect(8, hy + 7, 4, look.beard === "cheia" ? 2 : 1, hair);
      if (look.beard === "cheia") c.rect(7, hy + 5, 1, 3, hair);
    } else if (look.beard === "cheia") {
      c.rect(4, hy + 6, 8, 3, hair);
      c.rect(6, hy + 7, 4, 1, dark(look.skin, 0.35)); // boca
      c.rect(5, hy + 9, 6, 1, OUTLINE);
      c.rect(6, hy + 9, 4, 1, hair);
    } else {
      c.rect(6, hy + 8, 4, 1, hair);
      c.rect(6, hy + 6, 4, 1, hair); // bigode
    }
  }

  // ---- o que vai na cabeça
  const acc = look.accent;
  switch (look.headwear) {
    case "capuz": {
      const hood = look.outer ?? acc;
      if (back) {
        c.box(2, hy - 1, 12, 11, hood);
        c.rect(3, hy, 10, 1, light(hood, 0.15));
      } else if (side) {
        c.rect(2, hy - 1, 10, 4, OUTLINE);
        c.rect(3, hy, 8, 3, hood);
        c.rect(2, hy + 3, 5, 7, OUTLINE);
        c.rect(3, hy + 3, 3, 6, hood);
      } else {
        c.rect(2, hy - 1, 12, 4, OUTLINE);
        c.rect(3, hy, 10, 3, hood);
        c.rect(2, hy + 3, 3, 7, OUTLINE);
        c.rect(11, hy + 3, 3, 7, OUTLINE);
        c.rect(3, hy + 3, 1, 6, hood);
        c.rect(12, hy + 3, 1, 6, hood);
        c.rect(4, hy + 3, 8, 1, dark(look.skin, 0.3)); // sombra do capuz na testa
      }
      break;
    }
    case "bruxa": {
      const hat = acc;
      c.rect(1, hy, 14, 3, OUTLINE);
      c.rect(2, hy + 1, 12, 1, hat);
      for (let i = 0; i < 4; i++) {
        const w = 8 - i * 2;
        c.rect(4 + i + (i > 1 ? 1 : 0), hy - 1 - i, w, 1, i === 3 ? OUTLINE : hat);
        c.dot(3 + i + (i > 1 ? 1 : 0), hy - 1 - i, OUTLINE);
        c.dot(4 + i + w + (i > 1 ? 1 : 0), hy - 1 - i, OUTLINE);
      }
      c.rect(5, hy, 6, 1, light(hat, 0.35)); // fita
      break;
    }
    case "chapeu": {
      c.rect(2, hy, 12, 3, OUTLINE);
      c.rect(3, hy + 1, 10, 1, acc);
      c.rect(4, hy - 3, 8, 4, OUTLINE);
      c.rect(5, hy - 2, 6, 2, acc);
      c.rect(5, hy, 6, 1, dark(acc, 0.4));
      break;
    }
    case "elmo": {
      c.box(3, hy - 1, 10, back ? 10 : 7, METAL);
      c.rect(4, hy, 8, 1, light(METAL, 0.4));
      if (front) c.rect(5, hy + 4, 6, 1, OUTLINE); // fenda
      if (side) c.rect(9, hy + 4, 3, 1, OUTLINE);
      break;
    }
    case "coroa": {
      c.rect(4, hy - 2, 8, 3, OUTLINE);
      c.rect(5, hy - 1, 6, 1, GOLD);
      for (const x of [4, 7, 11]) c.dot(x, hy - 3, GOLD);
      c.dot(7, hy - 1, acc);
      break;
    }
    case "tiara":
      c.rect(4, hy + 1, 8, 1, GOLD);
      if (!back) c.dot(7, hy, acc);
      break;
    case "faixa":
      c.rect(4, hy + 2, 8, 1, acc);
      if (back) c.rect(7, hy + 3, 2, 3, acc);
      break;
    case "flor":
      c.rect(side ? 4 : 10, hy, 3, 3, OUTLINE);
      c.dot(side ? 5 : 11, hy + 1, acc);
      c.dot(side ? 5 : 11, hy, light(acc, 0.4));
      break;
    case "nenhum":
      break;
  }

  // ---- chifres e orelhas de bicho
  if (look.extra === "chifres") {
    const ys = hy - 2;
    c.rect(3, ys, 2, 3, look.extraColor);
    c.rect(11, ys, 2, 3, look.extraColor);
    c.dot(2, ys - 1, look.extraColor);
    c.dot(13, ys - 1, look.extraColor);
    c.dot(3, ys, light(look.extraColor, 0.4));
  } else if (look.extra === "orelhas" && !hooded) {
    const ys = hy - 2;
    c.rect(3, ys, 3, 4, OUTLINE);
    c.rect(10, ys, 3, 4, OUTLINE);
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
