import type { Appearance, BodyType } from "./model";

/**
 * Retrato em pixel art (busto) numa grade de 48 x 48, montado por camadas.
 *
 * Cada camada é uma forma (elipses, polígonos, faixas) calculada no centro de cada pixel.
 * O compositor dá a cada camada contorno, sombra embaixo/à direita e luz em cima/à esquerda,
 * então formas novas já saem com volume. Detalhes pequenos do rosto (olhos, boca) são
 * desenhados pixel a pixel. Tudo é determinístico: a mesma aparência dá a mesma imagem.
 */

export const PORTRAIT_SIZE = 48;
const N = PORTRAIT_SIZE;
const CX = N / 2;

export interface PortraitRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly fill: string;
  readonly opacity?: number;
}

// ---------------------------------------------------------------------------
// Cores

const INK = "#140f1e";
const WHITE = "#ffffff";

function toRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mistura duas cores: t = 0 é `from`, t = 1 é `to`. */
export function mix(from: string, to: string, t: number): string {
  const a = toRgb(from);
  const b = toRgb(to);
  const channel = (i: number) =>
    Math.round(a[i]! + (b[i]! - a[i]!) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

const dark = (hex: string, t: number) => mix(hex, INK, t);
const light = (hex: string, t: number) => mix(hex, WHITE, t);

// ---------------------------------------------------------------------------
// Formas: predicados sobre o centro do pixel (px, py)

type Shape = (px: number, py: number) => boolean;
type Mask = boolean[][];

const ellipse =
  (cx: number, cy: number, rx: number, ry: number): Shape =>
  (px, py) =>
    ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;

const rect =
  (x0: number, y0: number, x1: number, y1: number): Shape =>
  (px, py) =>
    px >= x0 && px <= x1 && py >= y0 && py <= y1;

function polygon(points: readonly (readonly [number, number])[]): Shape {
  return (px, py) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i]!;
      const [xj, yj] = points[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}

/** Elipse de borda ondulada, para cabelo crespo e cacheado. */
const bumpy =
  (cx: number, cy: number, rx: number, ry: number, bumps = 9, depth = 0.09): Shape =>
  (px, py) => {
    const ang = Math.atan2(py - cy, px - cx);
    return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1 + depth * Math.sin(ang * bumps);
  };

/** Uma "minhoca": círculos ao longo de uma curva, com raio que varia do início ao fim. */
function tube(
  points: readonly (readonly [number, number])[],
  r0: number,
  r1: number,
  steps = 24,
): Shape {
  const at = (t: number): [number, number] => {
    // curva de Bézier com os pontos dados (2 a 4)
    let pts = points.map((p) => [p[0], p[1]] as [number, number]);
    while (pts.length > 1) {
      pts = pts
        .slice(1)
        .map((p, i) => [
          pts[i]![0] + (p[0] - pts[i]![0]) * t,
          pts[i]![1] + (p[1] - pts[i]![1]) * t,
        ]);
    }
    return pts[0]!;
  };
  const circles = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const [x, y] = at(t);
    return [x, y, r0 + (r1 - r0) * t] as const;
  });
  return (px, py) => circles.some(([x, y, r]) => (px - x) ** 2 + (py - y) ** 2 <= r * r);
}

const any =
  (...shapes: Shape[]): Shape =>
  (px, py) =>
    shapes.some((s) => s(px, py));
const both =
  (a: Shape, b: Shape): Shape =>
  (px, py) =>
    a(px, py) && b(px, py);
const minus =
  (a: Shape, b: Shape): Shape =>
  (px, py) =>
    a(px, py) && !b(px, py);
/** A forma e o seu espelho em relação ao centro do retrato. */
const sym =
  (s: Shape): Shape =>
  (px, py) =>
    s(px, py) || s(N - px, py);
const below =
  (y: number): Shape =>
  (_px, py) =>
    py >= y;
const above =
  (y: number): Shape =>
  (_px, py) =>
    py <= y;
const NONE: Shape = () => false;

function materialize(shape: Shape): Mask {
  return Array.from({ length: N }, (_, y) =>
    Array.from({ length: N }, (_, x) => shape(x + 0.5, y + 0.5)),
  );
}

// ---------------------------------------------------------------------------
// Tela

interface Cell {
  fill: string;
  layer: string;
}

type Texture = (x: number, y: number) => number;

interface LayerOptions {
  /** Contorno escuro na borda (padrão: sim). */
  readonly outline?: boolean;
  /** Luz e sombra na borda interna (padrão: sim). */
  readonly shade?: boolean;
  /** -1 sombra, 1 luz, 0 nada, para dar textura (fios, cachos, malha...). */
  readonly texture?: Texture;
  /** 0 a 1: mistura com o que já está embaixo (véu, energia). */
  readonly alpha?: number;
  /** Bordas que encostam no limite da tela não ganham contorno (corpo cortado). */
  readonly openBottom?: boolean;
  /** Borda que encosta nestas camadas ganha contorno suave (cabelo sobre o rosto). */
  readonly softOver?: readonly string[];
}

class Canvas {
  readonly cells: (Cell | null)[][] = Array.from({ length: N }, () =>
    Array<Cell | null>(N).fill(null),
  );

  layer(name: string, shape: Shape, base: string, o: LayerOptions = {}): Mask {
    const m = materialize(shape);
    const inside = (x: number, y: number) => {
      if (x < 0 || x >= N || y < 0) return false;
      if (y >= N) return o.openBottom !== false;
      return m[y]![x]!;
    };
    const outline = o.outline !== false;
    const shadeOn = o.shade !== false;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!m[y]![x]) continue;
        let fill = base;
        const edge =
          !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (outline && edge) {
          const soft =
            o.softOver &&
            [
              [x - 1, y],
              [x + 1, y],
              [x, y - 1],
              [x, y + 1],
            ].every(([nx, ny]) => {
              if (inside(nx!, ny!)) return true;
              const layer = this.cells[ny!]?.[nx!]?.layer;
              return layer !== undefined && o.softOver!.includes(layer);
            });
          fill = dark(base, soft ? 0.32 : 0.62);
        } else if (shadeOn && (!inside(x + 1, y + 1) || !inside(x + 2, y) || !inside(x, y + 2))) {
          fill = dark(base, 0.26);
        } else if (shadeOn && (!inside(x - 1, y - 1) || !inside(x - 2, y))) {
          fill = light(base, 0.16);
        } else if (o.texture) {
          const t = o.texture(x, y);
          if (t < 0) fill = dark(base, 0.22 * -t);
          else if (t > 0) fill = light(base, 0.18 * t);
        }
        const under = this.cells[y]![x];
        if (o.alpha !== undefined && under) fill = mix(under.fill, fill, o.alpha);
        this.cells[y]![x] = { fill, layer: name };
      }
    }
    return m;
  }

  /** Pinta pixels soltos (sem contorno), em coordenadas de grade. */
  dots(name: string, points: readonly (readonly [number, number])[], fill: string): void {
    for (const [x, y] of points) {
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      this.cells[y]![x] = { fill, layer: name };
    }
  }

  is(x: number, y: number, layer: string): boolean {
    return this.cells[y]?.[x]?.layer === layer;
  }
}

/** Pontos do lado esquerdo + o espelho no lado direito. */
const mirrorPts = (pts: readonly (readonly [number, number])[]) =>
  pts.flatMap(([x, y]) => [[x, y] as const, [N - 1 - x, y] as const]);

/** Pixels de um desenho em texto: cada caractere vira um papel de cor. */
function sprite(
  rows: readonly string[],
  x0: number,
  y0: number,
  flip = false,
): [number, number, string][] {
  const out: [number, number, string][] = [];
  rows.forEach((row, dy) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!;
      if (ch === ".") continue;
      out.push([flip ? x0 - i : x0 + i, y0 + dy, ch]);
    }
  });
  return out;
}

// ---------------------------------------------------------------------------
// Medidas do corpo

const HEAD_TOP = 7.5;
const CROWN = 19; // linha mais larga da cabeça

interface Frame {
  readonly r: number; // meia largura da cabeça
  readonly chin: number;
  readonly neck: number; // meia largura do pescoço
  readonly shoulder: number; // meia largura nos ombros
  /** Meia largura do rosto na linha py. */
  hw(py: number): number;
  /** Meia largura do tronco na linha py (0 acima do pescoço). */
  torso(py: number): number;
}

const NECK: Record<BodyType, number> = { esguio: 3.1, medio: 3.6, atletico: 4.3, largo: 5 };
const SHOULDER: Record<BodyType, number> = { esguio: 14, medio: 15.8, atletico: 18, largo: 19.6 };

function frame(a: Appearance): Frame {
  const face = a.face;
  const r = face === "redondo" || face === "quadrado" ? 10 : face === "longo" ? 8.8 : 9.4;
  const chin = face === "longo" ? 33.5 : face === "redondo" ? 31 : 32.2;
  const lower = (t: number): number => {
    switch (face) {
      case "redondo":
        return r * Math.sqrt(Math.max(0, 1 - t ** 2));
      case "coracao":
        return 1.2 + (r - 1.2) * (1 - t ** 1.35);
      case "fino":
        return 1 + (r - 1) * (1 - t ** 1.9);
      case "quadrado":
        return t < 0.6 ? r : 1.6 + (r - 1.6) * Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2));
      default:
        return r * Math.sqrt(Math.max(0, 1 - t ** 2.3));
    }
  };
  const neck = NECK[a.body];
  const shoulder = SHOULDER[a.body];
  return {
    r,
    chin,
    neck,
    shoulder,
    hw(py) {
      if (py < HEAD_TOP || py > chin) return 0;
      if (py <= CROWN)
        return r * Math.sqrt(Math.max(0, 1 - ((py - CROWN) / (CROWN - HEAD_TOP)) ** 2));
      return lower((py - CROWN) / (chin - CROWN));
    },
    torso(py) {
      if (py < 26) return 0;
      if (py < 35) return neck;
      if (py < 41) return neck + (shoulder - neck) * Math.sqrt((py - 35) / 6);
      return shoulder + (py - 41) * 0.18;
    },
  };
}

const dxOf = (px: number) => px - CX;

// ---------------------------------------------------------------------------
// Texturas

const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

const TEX: Record<string, Texture> = {
  liso: (x, y) => ((x * 5 + Math.floor(y / 2)) % 9 === 0 ? -1 : 0),
  ondas: (x, y) => ((x + Math.round(Math.sin(y * 0.7) * 1.6) + 40) % 4 === 0 ? -1 : 0),
  cachos: (x, y) => {
    const h = hash(x, y) % 7;
    return h === 0 ? -1.4 : h === 3 ? 1 : 0;
  },
  tranca: (x, y) => ((y + (x % 2)) % 3 === 0 ? -1.3 : (y + (x % 2)) % 3 === 1 ? 0.8 : 0),
  dreads: (x) => (x % 2 === 0 ? -1 : 0),
  malha: (x, y) => ((x + y) % 2 === 0 ? -0.9 : 0.5),
  placas: (_x, y) => (y % 3 === 0 ? -1.2 : y % 3 === 1 ? 0.8 : 0),
  pelo: (x, y) => (hash(x, y) % 3 === 0 ? -1.2 : hash(x, y) % 5 === 0 ? 1 : 0),
  penas: (x, y) => ((y + Math.floor(x / 3)) % 3 === 0 ? -1 : 0),
};

const HAIR_TEXTURE: Partial<Record<Appearance["hair"], Texture>> = {
  ondulado: TEX.ondas,
  "longo-ondulado": TEX.ondas,
  cacheado: TEX.cachos,
  "black-power": TEX.cachos,
  "crespo-curto": TEX.cachos,
  dreads: TEX.dreads,
};

// ---------------------------------------------------------------------------
// Camadas: asas, cabelo de trás, corpo, roupas

function drawWings(c: Canvas, a: Appearance, f: Frame) {
  if (a.wings === "nenhuma") return;
  const s = f.shoulder;
  if (a.wings === "penas") {
    const wing = polygon([
      [CX - s + 4, 34],
      [CX - s - 4, 18],
      [CX - s - 9, 9],
      [CX - s - 10, 22],
      [CX - s - 8, 34],
      [CX - s - 6, 46],
      [CX - s + 2, 46],
    ]);
    c.layer("asas", sym(wing), a.hornColor, { texture: TEX.penas });
  } else if (a.wings === "morcego") {
    const wing = minus(
      polygon([
        [CX - s + 4, 34],
        [CX - s - 6, 10],
        [CX - s - 10, 16],
        [CX - s - 11, 32],
        [CX - s - 4, 42],
      ]),
      any(ellipse(CX - s - 9, 37, 3, 4), ellipse(CX - s - 12, 26, 2, 3.4)),
    );
    c.layer("asas", sym(wing), dark(a.hornColor, 0.35));
    c.dots(
      "asas",
      mirrorPts(
        (
          [
            [6, 11],
            [5, 14],
            [4, 17],
            [3, 20],
            [1, 26],
          ] as const
        ).map(([dx, y]) => [Math.floor(CX - s - dx), y] as const),
      ),
      dark(a.hornColor, 0.6),
    );
  } else {
    const wing = polygon([
      [CX - s + 4, 34],
      [CX - s - 7, 12],
      [CX - s - 11, 20],
      [CX - s - 9, 36],
      [CX - s - 2, 44],
    ]);
    c.layer("asas", sym(wing), a.glow, { outline: false, alpha: 0.75 });
  }
}

/** Formas do cabelo: o que fica atrás do corpo e o que fica na frente do rosto. */
function hairShapes(a: Appearance, f: Frame): { back: Shape; front: Shape; extra: Shape } {
  const r = f.r;
  const faceWindow = (px: number, py: number) =>
    py >= 12.2 && Math.abs(dxOf(px)) < Math.max(0, f.hw(py) - 1.3);
  const cap = (grow: number, bottom: number) =>
    minus(both(ellipse(CX, 18.6, r + grow, 12.4 + grow * 0.5), above(bottom)), faceWindow);
  const sideLocks =
    (outer: number, bottom: number, wave = 0) =>
    (px: number, py: number) => {
      const d = Math.abs(dxOf(px));
      const o = outer + (wave ? Math.sin(py * 0.8) * wave : 0);
      return py >= 12 && py <= bottom && d <= o && d >= Math.max(0, f.hw(py) - 1.3);
    };
  const shoulderLocks = (from: number, to: number, bottom: number, wave = 0) =>
    sym((px, py) => {
      const w = wave ? Math.sin(py * 0.8) * wave : 0;
      return py >= 30 && py <= bottom && px >= CX - to + w && px <= CX - from + w;
    });
  const backFall =
    (half: number, bottom: number, wave = 0) =>
    (px: number, py: number) =>
      py >= 10 &&
      py <= bottom &&
      Math.abs(dxOf(px)) <=
        half +
          (py > 30 ? (py - 30) * 0.22 : 0) +
          (wave ? Math.sin(py * 0.8) * wave : 0) -
          (bottom < N && py > bottom - 3 ? (py - (bottom - 3)) ** 2 * 0.5 : 0);
  const tight = cap(1.1, 20);
  const n = f.neck;

  switch (a.hair) {
    case "careca":
      return { back: NONE, front: NONE, extra: NONE };
    case "raspado":
      return { back: NONE, front: cap(0.5, 18), extra: NONE };
    case "curto":
      return { back: NONE, front: cap(1.5, 21), extra: NONE };
    case "undercut":
      return {
        back: NONE,
        front: any(
          both(ellipse(CX + 1, 11, r + 0.6, 5.2), above(14)),
          ellipse(CX - 2, 8.5, 6, 3.2),
        ),
        extra: cap(0.4, 19),
      };
    case "topete":
      return { back: NONE, front: any(cap(1.3, 21), ellipse(CX - 1, 8, 8.5, 4.8)), extra: NONE };
    case "moicano":
      return {
        back: NONE,
        front: both(
          (px, py) => Math.abs(dxOf(px)) < 2.6 && py <= 12.5,
          any(ellipse(CX, 15, 3.4, 13), ellipse(CX, 4, 2.6, 3)),
        ),
        extra: cap(0.4, 17),
      };
    case "pixie":
      return { back: NONE, front: any(cap(1.3, 23), sideLocks(r + 1.4, 23)), extra: NONE };
    case "crespo-curto":
      return {
        back: NONE,
        front: any(cap(1.8, 20), both(bumpy(CX, 12.5, r + 2.4, 7.5, 11), above(15))),
        extra: NONE,
      };
    case "chanel":
      return {
        back: backFall(r + 2.2, 31),
        front: any(cap(1.8, 31), sideLocks(r + 2.2, 31)),
        extra: NONE,
      };
    case "ondulado":
      return {
        back: backFall(r + 3, 38, 0.8),
        front: any(cap(2, 30), sideLocks(r + 3, 34, 0.8)),
        extra: NONE,
      };
    case "cacheado":
      return {
        back: bumpy(CX, 23, r + 6.5, 17, 15, 0.1),
        front: minus(both(bumpy(CX, 20, r + 4.6, 15, 13, 0.12), above(35)), faceWindow),
        extra: NONE,
      };
    case "black-power":
      return {
        back: bumpy(CX, 16, r + 7.5, 13.5, 14, 0.08),
        front: any(cap(3, 24), both(bumpy(CX, 10.5, r + 4.5, 6.5, 12), above(15.5))),
        extra: NONE,
      };
    case "longo":
    case "meio-preso":
      return {
        back: backFall(r + 2.6, N),
        front: any(cap(1.8, 30), sideLocks(r + 2.6, 34), shoulderLocks(n + 1.5, n + 6, N)),
        extra: a.hair === "meio-preso" ? ellipse(CX, 6.5, 4, 3.2) : NONE,
      };
    case "longo-ondulado":
      return {
        back: backFall(r + 3.4, N, 1),
        front: any(
          cap(2.2, 30),
          sideLocks(r + 3.4, 34, 0.9),
          shoulderLocks(n + 1.5, n + 7, N, 0.9),
        ),
        extra: NONE,
      };
    case "dreads":
      return {
        back: backFall(r + 3, 44),
        front: any(cap(2.4, 28), sideLocks(r + 3, 34), shoulderLocks(n + 1.5, n + 6, 44)),
        extra: NONE,
      };
    case "rabo-de-cavalo":
      return {
        front: tight,
        extra: NONE,
        back: tube(
          [
            [CX + r - 2.5, 15],
            [CX + r + 5, 24],
            [CX + r + 3, 38],
            [CX + r + 4.5, 46],
          ],
          2.8,
          1.6,
        ),
      };
    case "rabo-alto":
      return {
        back: NONE,
        front: tight,
        extra: tube(
          [
            [CX + 2, 5.5],
            [CX + 13, 2],
            [CX + 15, 18],
            [CX + 13.5, 32],
          ],
          3,
          1.6,
        ),
      };
    case "maria-chiquinha":
      return {
        back: NONE,
        front: tight,
        extra: sym(
          tube(
            [
              [CX - r + 0.5, 15],
              [CX - r - 6, 20],
              [CX - r - 4, 32],
              [CX - r - 5.5, 40],
            ],
            3,
            1.6,
          ),
        ),
      };
    case "coque":
      return { back: NONE, front: tight, extra: ellipse(CX, 5, 4.8, 4) };
    case "coques-duplos":
      return { back: NONE, front: tight, extra: sym(ellipse(CX - 7.5, 7.5, 3.6, 3.4)) };
    case "tranca":
      return {
        back: NONE,
        front: tight,
        extra: tube(
          [
            [CX - r - 0.4, 19],
            [CX - r - 2.4, 28],
            [CX - n - 3, 38],
            [CX - n - 3.5, 46],
          ],
          2.4,
          1.7,
        ),
      };
    case "trancas":
      return {
        back: NONE,
        front: tight,
        extra: sym(
          tube(
            [
              [CX - r + 1, 18],
              [CX - r - 1.5, 28],
              [CX - n - 3, 38],
              [CX - n - 3, 46],
            ],
            2.2,
            1.6,
          ),
        ),
      };
  }
}

/** Franja: só onde há testa, para nunca cobrir os olhos. */
function bangsShape(a: Appearance, f: Frame): Shape {
  if (["careca", "raspado", "undercut", "moicano"].includes(a.hair)) return NONE;
  const forehead = (px: number, py: number) =>
    py >= 10 && Math.abs(dxOf(px)) < f.hw(py) + 0.4 && py <= 18.4;
  switch (a.bangs) {
    case "nenhuma":
      return NONE;
    case "reta":
      return both(forehead, above(16.8));
    case "repicada":
      return both(forehead, (px, py) => py <= 15.8 + (Math.floor(px) % 3 === 0 ? 1.1 : 0));
    case "lateral":
      return both(forehead, (px, py) => py <= 11.5 + (dxOf(px) + 9) * 0.42);
    case "cortina":
      return both(forehead, (px, py) => py <= 11.2 + Math.abs(dxOf(px)) * 0.75);
  }
}

function drawBody(c: Canvas, a: Appearance, f: Frame) {
  const skinTex: Texture = (x) => (Math.abs(x + 0.5 - CX) > f.torso(30) + 0.4 ? -0.5 : 0);
  // pescoço e tronco
  c.layer("pele", (px, py) => Math.abs(dxOf(px)) <= f.torso(py), a.skin, { texture: skinTex });
  // sombra do queixo no pescoço
  const shadow = dark(a.skin, 0.28);
  for (let y = Math.ceil(f.chin); y < Math.ceil(f.chin) + 2; y++)
    for (let x = 0; x < N; x++)
      if (c.is(x, y, "pele") && Math.abs(dxOf(x + 0.5)) < f.neck - 0.4)
        c.cells[y]![x] = { fill: shadow, layer: "pele" };
}

/** Onde a parte de cima começa a cobrir o corpo (linha do decote), por traje. */
function neckline(a: Appearance, f: Frame): Shape {
  const n = f.neck;
  const s = f.shoulder;
  const body = (px: number, py: number) => Math.abs(dxOf(px)) <= f.torso(py);
  const bustDip = a.bust === "nenhum" ? 0 : a.bust === "pequeno" ? 0.8 : 1.6;
  const d = (px: number) => Math.abs(dxOf(px));
  switch (a.top) {
    case "gola-alta":
      return both(body, below(31.5));
    case "sacerdotal":
      return both(body, below(34));
    case "armadura":
      return both(body, below(36.5));
    case "camisa":
    case "colete":
      return both(body, (px, py) => py >= 37.5 + Math.max(0, 2.6 - d(px)));
    case "decote-v":
      return both(body, (px, py) => py >= 37 + Math.max(0, 7.5 - d(px) * 1.7));
    case "kimono":
      return both(body, (px, py) => py >= 37 + Math.max(0, 5.5 - d(px) * 1.25));
    case "ombro-a-ombro":
      return both(body, (px, py) =>
        d(px) > s - 3.2 ? py >= 40.6 : py >= 41.5 + (d(px) < 2.2 ? bustDip : 0),
      );
    case "regata":
      return both(body, (px, py) => {
        if (d(px) > s - 3) return false;
        if (d(px) >= n + 2 && d(px) <= n + 3.6) return py >= 37;
        return py >= 41.2 + Math.max(0, 2 - d(px) * 0.5);
      });
    case "corset":
      return both(
        body,
        (px, py) =>
          d(px) <= s - 3 && py >= 42 + (d(px) < 1.6 ? bustDip : 0) - (d(px) > 4 ? 0.6 : 0),
      );
    case "vestido":
      return both(body, (px, py) => {
        if (d(px) >= n + 3.2 && d(px) <= n + 4.2) return py >= 37.5;
        if (d(px) > s - 2.6) return py >= 41;
        return py >= 41 + (d(px) < 2 ? bustDip + 0.5 : 0);
      });
    case "malha":
    case "tunica":
      return both(body, (px, py) => py >= 37.6 + Math.max(0, 1.4 - d(px) * 0.4));
  }
}

function drawTop(c: Canvas, a: Appearance, f: Frame) {
  const color = a.topColor;
  const texture = a.top === "malha" ? TEX.malha : a.top === "armadura" ? TEX.placas : undefined;
  const base =
    a.top === "malha"
      ? mix(color, "#8a8a94", 0.6)
      : a.top === "armadura"
        ? mix(color, a.accentColor, 0.15)
        : color;
  const shape = neckline(a, f);
  c.layer("roupa", shape, base, { texture, openBottom: true });
  const d = (x: number) => Math.abs(dxOf(x + 0.5));
  const accent = a.accentColor;

  switch (a.top) {
    case "camisa": {
      // gola
      const collar = sym(
        polygon([
          [CX - 0.2, 39.8],
          [CX - 4.6, 37.2],
          [CX - 5, 39.4],
          [CX - 2, 41],
        ]),
      );
      c.layer("roupa", collar, light(color, 0.25), { shade: false });
      break;
    }
    case "colete": {
      const shirt = both(shape, (px) => Math.abs(dxOf(px)) < 3.2);
      c.layer("roupa", shirt, "#e8e2d4", { openBottom: true });
      c.dots(
        "roupa",
        [
          [23, 42],
          [24, 44],
          [23, 46],
        ].map(([x, y]) => [x!, y!] as const),
        dark(color, 0.5),
      );
      break;
    }
    case "kimono": {
      // faixa da gola acompanhando o V
      const band = both(shape, (px, py) => {
        const v = 37 + Math.max(0, 5.5 - Math.abs(dxOf(px)) * 1.25);
        return py - v < 1.6 && Math.abs(dxOf(px)) < 6;
      });
      c.layer("roupa", band, accent, { outline: false, openBottom: true });
      break;
    }
    case "sacerdotal": {
      const stole = both(shape, (px, py) => py >= 35 && Math.abs(Math.abs(dxOf(px)) - 3) < 1.1);
      c.layer("roupa", stole, accent, { outline: false, openBottom: true });
      break;
    }
    case "corset": {
      const lace: [number, number][] = [];
      for (let y = 43; y < N; y += 2) lace.push([23, y], [24, y + 1]);
      c.dots("roupa", lace, accent);
      break;
    }
    case "armadura": {
      // aresta do peitoral e rebites
      for (let y = 38; y < N; y++)
        if (c.is(23, y, "roupa")) c.cells[y]![23] = { fill: light(base, 0.35), layer: "roupa" };
      c.dots(
        "roupa",
        mirrorPts([
          [CX - 6, 39],
          [CX - 6, 42],
        ]),
        accent,
      );
      break;
    }
    case "gola-alta": {
      for (let x = 0; x < N; x++)
        if (c.is(x, 34, "roupa") && d(x) < f.neck + 1)
          c.cells[34]![x] = { fill: dark(color, 0.3), layer: "roupa" };
      break;
    }
    default:
      break;
  }

  // busto: volume sob o peito
  if (a.bust !== "nenhum") {
    const rb = a.bust === "pequeno" ? 2.6 : a.bust === "medio" ? 3.3 : 4.1;
    const off = f.shoulder * 0.3 + rb * 0.35;
    const cy = 45.2 - (a.bust === "grande" ? 0 : 0.4);
    for (let y = 38; y < N; y++)
      for (let x = 0; x < N; x++) {
        const cell = c.cells[y]![x];
        if (!cell || (cell.layer !== "roupa" && cell.layer !== "pele")) continue;
        const px = x + 0.5;
        const py = y + 0.5;
        const dist = Math.min(
          Math.hypot(px - (CX - off), py - cy),
          Math.hypot(px - (CX + off), py - cy),
        );
        if (Math.abs(dist - rb) < 0.6 && py > cy - 0.2) cell.fill = dark(cell.fill, 0.22);
        else if (dist < rb - 1 && py < cy - rb * 0.35) cell.fill = light(cell.fill, 0.08);
      }
  }
}

function drawOuter(c: Canvas, a: Appearance, f: Frame) {
  const body = (px: number, py: number) => Math.abs(dxOf(px)) <= f.torso(py) + 0.6;
  const color = a.outerColor;
  const n = f.neck;
  const d = (px: number) => Math.abs(dxOf(px));
  let shape: Shape = NONE;
  switch (a.outer) {
    case "nenhum":
      return;
    case "manto":
      shape = both(body, (px, py) => py >= 36.5 && d(px) >= n + 3.2 - (py > 44 ? 1 : 0));
      break;
    case "casaco":
      shape = both(body, (px, py) => py >= 37.5 && d(px) >= 3.4 + Math.max(0, 44 - py) * 0.55);
      break;
    case "sobretudo":
      shape = any(
        both(body, (px, py) => py >= 37 && d(px) >= 3 + Math.max(0, 43 - py) * 0.4),
        (px, py) => py >= 31.5 && py <= 39 && d(px) >= n + 0.4 && d(px) <= n + 3.2,
      );
      break;
    case "jaqueta":
      shape = both(body, (px, py) => py >= 37.6 && d(px) >= 5 + Math.max(0, 41 - py) * 0.4);
      break;
    case "capa-lateral":
      shape = both(
        (px, py) => Math.abs(dxOf(px)) <= f.torso(py) + 1.4,
        (px, py) => py >= 36 && dxOf(px) <= -(n + 0.5) + (py - 36) * 0.9,
      );
      break;
    case "estola":
      shape = both(body, (px, py) => py >= 36 && Math.abs(d(px) - (n + 2.2)) < 1.7);
      break;
  }
  c.layer("sobretudo", shape, color, { openBottom: true });
  if (a.outer === "manto") {
    c.dots("sobretudo", mirrorPts([[Math.floor(CX - n - 3.5), 38]]), a.accentColor);
  }
  if (a.outer === "casaco" || a.outer === "sobretudo") {
    c.dots(
      "sobretudo",
      mirrorPts([
        [Math.floor(CX - 5), 44],
        [Math.floor(CX - 5), 47],
      ]),
      a.accentColor,
    );
  }
}

function drawShoulders(c: Canvas, a: Appearance, f: Frame) {
  const s = f.shoulder;
  switch (a.shoulders) {
    case "nenhuma":
      return;
    case "leves":
      c.layer("ombros", sym(ellipse(CX - s + 2.6, 40.5, 4.2, 2.6)), a.accentColor);
      return;
    case "pesadas":
      c.layer(
        "ombros",
        sym(
          any(
            ellipse(CX - s + 2.4, 40, 5.8, 3.6),
            polygon([
              [CX - s - 0.5, 38],
              [CX - s + 1.5, 32.5],
              [CX - s + 3.2, 38],
            ]),
          ),
        ),
        a.accentColor,
      );
      return;
    case "pelo": {
      const fur = (px: number, py: number) =>
        py >= 34.5 &&
        py <= 40.5 &&
        Math.abs(dxOf(px)) <= f.torso(py) + 1.2 &&
        Math.abs(dxOf(px)) >= f.neck - 0.6 - (py - 34.5) * 0.2;
      c.layer("ombros", fur, light(a.outerColor, 0.35), { texture: TEX.pelo });
    }
  }
}

function drawNeckwear(c: Canvas, a: Appearance, f: Frame) {
  const n = f.neck;
  const metal = a.accentColor;
  switch (a.neckwear) {
    case "nenhum":
      return;
    case "gargantilha":
      c.layer(
        "pescoco",
        (px, py) => py >= 33.2 && py <= 34.8 && Math.abs(dxOf(px)) <= n + 0.2,
        "#221b2b",
        { shade: false },
      );
      c.dots(
        "pescoco",
        [
          [23, 34],
          [24, 34],
        ],
        metal,
      );
      return;
    case "colar":
    case "amuleto": {
      const chain: [number, number][] = [];
      for (let x = Math.floor(CX - n - 1.5); x < CX; x++) {
        const t = (x + 0.5 - (CX - n - 1.5)) / (n + 1.5);
        chain.push([x, Math.round(36 + t * 5)]);
      }
      c.dots("pescoco", mirrorPts(chain), metal);
      if (a.neckwear === "amuleto") {
        c.layer("pescoco", ellipse(CX, 43, 2, 2.2), a.glow);
      } else {
        c.dots(
          "pescoco",
          [
            [23, 42],
            [24, 42],
          ],
          light(metal, 0.3),
        );
      }
      return;
    }
    case "cachecol":
      c.layer(
        "pescoco",
        any(
          (px, py) => py >= 31.5 && py <= 37.5 && Math.abs(dxOf(px)) <= n + 2.4,
          rect(CX - 4.5, 36, CX - 1, 45),
        ),
        a.outerColor === a.topColor ? light(a.outerColor, 0.3) : a.outerColor,
        { texture: (x, y) => ((x + y) % 4 === 0 ? -0.8 : 0) },
      );
  }
}

// ---------------------------------------------------------------------------
// Cabeça

function drawEars(c: Canvas, a: Appearance, f: Frame) {
  const r = f.r;
  const lobe = ellipse(CX - r - 0.2, 22.5, 1.9, 3.2);
  const ear =
    a.ears === "humanas"
      ? lobe
      : a.ears === "pontudas"
        ? any(
            lobe,
            polygon([
              [CX - r + 1, 20],
              [CX - r - 3.6, 15.5],
              [CX - r - 1.2, 23],
            ]),
          )
        : any(
            lobe,
            polygon([
              [CX - r + 1, 20.5],
              [CX - r - 8, 13],
              [CX - r - 1.4, 23.5],
            ]),
          );
  c.layer("orelha", sym(ear), a.skin);
}

function drawHead(c: Canvas, a: Appearance, f: Frame) {
  const cheek: Texture = (x, y) => (dxOf(x + 0.5) > f.hw(y + 0.5) * 0.55 ? -0.7 : 0);
  c.layer("rosto", (px, py) => Math.abs(dxOf(px)) < f.hw(py), a.skin, { texture: cheek });
}

const EYE_ROWS: Record<Appearance["eyes"], { rows: string[]; top: number }> = {
  amendoados: { rows: [".llll", "lWgIW", ".kII."], top: 20 },
  redondos: { rows: [".lll.", "lWgIl", "lWIIl", ".kkk."], top: 19 },
  grandes: { rows: [".llll.", "lWgPIW", "lWIIIW", ".kkkk."], top: 19 },
  felinos: { rows: ["l....", ".llll", ".WgIW", "..kI."], top: 19 },
  sonolentos: { rows: ["lllll", ".kgIW", "....."], top: 20 },
  severos: { rows: ["ll...", ".llll", ".WgIW"], top: 19 },
};

function drawFace(c: Canvas, a: Appearance, f: Frame) {
  const skinShadow = dark(a.skin, 0.28);
  const iris = a.eyeGlow ? a.glow : a.eyeColor;
  const colors: Record<string, string> = {
    l: a.eyeliner === "nenhum" ? dark(a.skin, 0.75) : INK,
    W: a.eyeGlow ? light(a.glow, 0.7) : "#f2efe6",
    I: iris,
    P: dark(iris, 0.45),
    g: a.eyeGlow ? WHITE : light(iris, 0.75),
    k: skinShadow,
  };
  const eye = EYE_ROWS[a.eyes];
  const x0 = 18;
  const pixels = sprite(eye.rows, x0, eye.top);
  const width = Math.max(...eye.rows.map((r) => r.length));

  // sombra (maquiagem) acima do olho
  if (a.eyeshadow) {
    const shadowPts: [number, number][] = [];
    for (let i = 0; i < width; i++) shadowPts.push([x0 + i, eye.top - 1]);
    shadowPts.push([x0 - 1, eye.top]);
    c.dots("maquiagem", mirrorPts(shadowPts), mix(a.skin, a.eyeshadow, 0.65));
  }

  for (const [x, y, ch] of pixels) {
    c.dots("olho", mirrorPts([[x, y]]), colors[ch]!);
  }
  // íris dos dois olhos olhando para frente: o espelho já inverte, o brilho fica por dentro

  // cílios e delineado, sempre no canto de fora
  const lashTop = eye.top + eye.rows.findIndex((r) => r.includes("l"));
  const lash: [number, number][] = [];
  if (a.lashes === "longos" || a.lashes === "volumosos")
    lash.push([x0 - 1, lashTop - 1], [x0, lashTop - 1]);
  if (a.lashes === "volumosos") lash.push([x0 - 2, lashTop - 2], [x0 + 2, lashTop - 1]);
  if (a.eyeliner === "fino") lash.push([x0 - 1, lashTop + 1]);
  if (a.eyeliner === "gatinho") lash.push([x0 - 1, lashTop], [x0 - 2, lashTop - 1]);
  c.dots("olho", mirrorPts(lash), INK);

  // sobrancelhas
  const browColor = dark(a.hairColor === "#f2f0f5" ? "#b0aab8" : a.hairColor, 0.25);
  const BROW: Record<Appearance["brows"], string[]> = {
    finas: [".bbbb."],
    arqueadas: ["..bbb.", ".b...b"],
    retas: ["bbbbbb"],
    grossas: ["bbbbbb", ".bbbbb"],
    bravas: ["bb....", ".bbbb.", "....bb"],
  };
  const brow = BROW[a.brows];
  const browTop = lashTop - 1 - brow.length - (a.brows === "bravas" ? 0 : 1);
  c.dots(
    "sobrancelha",
    mirrorPts(sprite(brow, x0 - 1, browTop).map(([x, y]) => [x, y] as const)),
    browColor,
  );

  // olheiras, blush
  if (a.marks.includes("olheiras"))
    c.dots(
      "rosto",
      mirrorPts([
        [19, 24],
        [20, 24],
        [21, 24],
      ]),
      mix(a.skin, "#5a3a6a", 0.3),
    );
  if (a.blush)
    c.dots(
      "rosto",
      mirrorPts([
        [18, 26],
        [19, 26],
        [20, 26],
        [19, 27],
      ]),
      mix(a.skin, "#e0607a", 0.35),
    );

  // nariz
  const NOSE: Record<Appearance["nose"], [number, number][]> = {
    pequeno: [
      [24, 25],
      [23, 26],
    ],
    reto: [
      [24, 22],
      [24, 23],
      [24, 24],
      [25, 25],
      [23, 26],
      [24, 26],
    ],
    arrebitado: [
      [24, 24],
      [22, 26],
      [25, 26],
    ],
    largo: [
      [24, 23],
      [24, 24],
      [21, 25],
      [26, 25],
      [22, 26],
      [25, 26],
    ],
  };
  c.dots("nariz", NOSE[a.nose], skinShadow);
  if (a.nose === "arrebitado") c.dots("nariz", [[23, 24]], light(a.skin, 0.3));

  drawMouth(c, a);
  drawMarks(c, a, f);
}

function drawMouth(c: Canvas, a: Appearance) {
  const lip = a.lipColor || mix(a.skin, "#a04050", 0.32);
  const line = dark(lip, a.lipColor ? 0.45 : 0.55);
  const upper = dark(lip, 0.12);
  const lower = light(lip, 0.12);
  const y = 29;
  const pts = (list: [number, number][], fill: string, mirror = true) =>
    c.dots("boca", mirror ? mirrorPts(list) : list, fill);

  const thick = a.lips;
  // lábio de cima e de baixo (aparecem mais com batom ou lábios cheios)
  if (thick !== "finos") {
    pts(
      [
        [22, y - 1],
        [23, y - 1],
      ],
      upper,
    );
    pts(
      [
        [22, y + 1],
        [23, y + 1],
      ],
      lower,
    );
    if (thick === "cheios") {
      pts([[21, y - 1]], upper);
      pts(
        [
          [21, y + 1],
          [22, y + 2],
          [23, y + 2],
        ],
        lower,
      );
    }
  } else if (a.lipColor) {
    pts(
      [
        [22, y + 1],
        [23, y + 1],
      ],
      lower,
    );
  }

  switch (a.mouth) {
    case "neutra":
      pts(
        [
          [21, y],
          [22, y],
          [23, y],
        ],
        line,
      );
      break;
    case "firme":
      pts(
        [
          [20, y],
          [21, y],
          [22, y],
          [23, y],
        ],
        dark(line, 0.2),
      );
      break;
    case "sorriso":
      pts(
        [
          [20, y - 1],
          [21, y],
          [22, y],
          [23, y],
        ],
        line,
      );
      break;
    case "sorriso-de-lado":
      pts(
        [
          [21, y],
          [22, y],
          [23, y],
          [24, y],
          [25, y],
          [26, y - 1],
        ],
        line,
        false,
      );
      break;
    case "aberta":
      pts(
        [
          [20, y - 1],
          [21, y],
          [22, y],
          [23, y],
        ],
        line,
      );
      pts(
        [
          [22, y + 1],
          [23, y + 1],
        ],
        "#3a1820",
      );
      pts(
        [
          [22, y],
          [23, y],
        ],
        "#f2efe6",
      );
      break;
    case "beicinho":
      pts(
        [
          [22, y],
          [23, y],
        ],
        line,
      );
      pts(
        [
          [22, y + 1],
          [23, y + 1],
        ],
        lower,
      );
      break;
  }
}

function drawMarks(c: Canvas, a: Appearance, f: Frame) {
  const m = new Set(a.marks);
  if (m.has("sardas"))
    c.dots(
      "marca",
      mirrorPts([
        [18, 25],
        [20, 25],
        [19, 26],
        [21, 26],
        [17, 26],
      ]),
      mix(a.skin, "#7a4a2a", 0.4),
    );
  if (m.has("pinta")) c.dots("marca", [[27, 28]], dark(a.skin, 0.6));
  if (m.has("cicatriz"))
    c.dots(
      "marca",
      [
        [17, 22],
        [18, 23],
        [18, 24],
        [19, 25],
        [20, 26],
      ],
      mix(a.skin, "#a0414a", 0.55),
    );
  if (m.has("cicatriz-olho"))
    c.dots(
      "marca",
      [
        [28, 17],
        [28, 18],
        [27, 19],
        [28, 23],
        [28, 24],
        [28, 25],
      ],
      mix(a.skin, "#a0414a", 0.6),
    );
  if (m.has("marcas-de-energia")) {
    c.dots(
      "marca",
      mirrorPts([
        [19, 24],
        [20, 25],
        [18, 26],
      ]),
      a.glow,
    );
    c.dots(
      "marca",
      [
        [23, 13],
        [24, 13],
        [23, 14],
        [24, 14],
      ],
      a.glow,
    );
  }
  if (m.has("tatuagem"))
    c.dots(
      "marca",
      [
        [16, 18],
        [16, 19],
        [17, 20],
        [16, 21],
        [16, 22],
        [17, 23],
        [24, 32],
        [24, 33],
      ],
      "#2a4a5a",
    );
  if (m.has("escamas")) {
    const scales: [number, number][] = [];
    for (let y = 20; y < 27; y++)
      for (let x = 0; x < CX; x++)
        if (c.is(x, y, "rosto") && dxOf(x + 0.5) < -(f.hw(y + 0.5) - 2.2) && (x + y) % 2 === 0)
          scales.push([x, y]);
    c.dots("marca", mirrorPts(scales), mix(a.skin, a.hornColor, 0.45));
  }
}

function drawBeard(c: Canvas, a: Appearance, f: Frame) {
  if (a.beard === "nenhuma") return;
  const color = a.hairColor;
  const lips = (px: number, py: number) => Math.abs(dxOf(px)) < 3.2 && py > 28 && py < 31;
  const face = (px: number, py: number) => Math.abs(dxOf(px)) < f.hw(py) + 0.3;
  const jaw = (px: number, py: number) =>
    face(px, py) && py >= 24 && (Math.abs(dxOf(px)) > f.hw(py) - 2.6 || py >= 31);
  const stache = (px: number, py: number) => Math.abs(dxOf(px)) < 3.6 && py >= 27 && py <= 28.4;
  if (a.beard === "por-fazer") {
    for (let y = 24; y < N; y++)
      for (let x = 0; x < N; x++)
        if (c.is(x, y, "rosto") && (jaw(x + 0.5, y + 0.5) || stache(x + 0.5, y + 0.5)))
          c.cells[y]![x] = { fill: mix(c.cells[y]![x]!.fill, color, 0.28), layer: "rosto" };
    return;
  }
  const tex = HAIR_TEXTURE[a.hair] ?? TEX.liso;
  const shapes: Record<Exclude<Appearance["beard"], "nenhuma" | "por-fazer">, Shape> = {
    bigode: any(
      stache,
      (px, py) => Math.abs(Math.abs(dxOf(px)) - 3.4) < 0.7 && py >= 27 && py <= 30,
    ),
    cavanhaque: any(
      stache,
      minus((px, py) => Math.abs(dxOf(px)) < 2.4 && py >= 30.6 && py <= 34, lips),
    ),
    curta: minus(any(jaw, stache), lips),
    cheia: minus(
      any(
        (px, py) => face(px, py) && py >= 23 && (Math.abs(dxOf(px)) > f.hw(py) - 4 || py >= 28.5),
        (px, py) => Math.abs(dxOf(px)) < 6 - (py - 31) * 0.9 && py >= 31 && py <= 36,
      ),
      lips,
    ),
    longa: minus(
      any(
        (px, py) => face(px, py) && py >= 23 && (Math.abs(dxOf(px)) > f.hw(py) - 4 || py >= 28.5),
        (px, py) => Math.abs(dxOf(px)) < 6.5 - (py - 31) * 0.32 && py >= 31 && py <= 46,
      ),
      lips,
    ),
  };
  c.layer("barba", shapes[a.beard], color, { texture: tex });
}

// ---------------------------------------------------------------------------
// Acessórios

function hoodColor(a: Appearance) {
  return a.outer !== "nenhum" ? a.outerColor : a.topColor;
}

function drawHeadwear(c: Canvas, a: Appearance, f: Frame) {
  const metal = a.accentColor;
  const r = f.r;
  const head = (px: number, py: number) => Math.abs(dxOf(px)) < f.hw(py) + 1.2;
  switch (a.headwear) {
    case "nenhum":
    case "capuz": // o capuz é desenhado antes, envolvendo o rosto
      return;
    case "diadema":
      c.layer(
        "chapeu",
        both(head, (_px, py) => py >= 11.6 && py <= 12.9),
        metal,
        { shade: false },
      );
      c.dots(
        "chapeu",
        [
          [23, 12],
          [24, 12],
        ],
        a.glow,
      );
      return;
    case "tiara":
      c.layer(
        "chapeu",
        any(
          both(head, (_px, py) => py >= 9.5 && py <= 10.7),
          polygon([
            [CX - 3, 10],
            [CX, 5.5],
            [CX + 3, 10],
          ]),
          sym(
            polygon([
              [CX - 6.5, 10],
              [CX - 5, 7.2],
              [CX - 3.5, 10],
            ]),
          ),
        ),
        metal,
      );
      c.dots(
        "chapeu",
        [
          [23, 8],
          [24, 8],
        ],
        a.glow,
      );
      return;
    case "coroa": {
      const band = both(
        (px) => Math.abs(dxOf(px)) < r - 0.5,
        (_px, py) => py >= 6.5 && py <= 9.5,
      );
      const points = sym(
        any(
          polygon([
            [CX - 8.5, 7],
            [CX - 8.5, 2],
            [CX - 6, 7],
          ]),
          polygon([
            [CX - 4.5, 7],
            [CX - 2.5, 1.5],
            [CX - 0.5, 7],
          ]),
        ),
      );
      c.layer("chapeu", any(band, points), metal, { texture: () => 0 });
      c.dots("chapeu", mirrorPts([[Math.floor(CX - 5), 8]]), "#c0303a");
      c.dots(
        "chapeu",
        [
          [23, 8],
          [24, 8],
        ],
        a.glow,
      );
      return;
    }
    case "coroa-de-flores": {
      const colors = ["#f0b8cc", "#f2efe6", "#f0d060", "#c890e0"];
      for (let i = 0; i < 7; i++) {
        const x = CX - 9 + i * 3;
        const y = 9.5 - Math.sin((i / 6) * Math.PI) * 2.2;
        c.layer("chapeu", ellipse(x, y, 1.7, 1.5), colors[i % colors.length]!, { shade: false });
        c.dots("chapeu", [[Math.floor(x), Math.floor(y)]], "#f0d060");
      }
      c.dots(
        "chapeu",
        [
          [14, 11],
          [33, 11],
          [17, 8],
          [30, 8],
        ],
        "#4a8a4a",
      );
      return;
    }
    case "flor":
      c.layer(
        "chapeu",
        any(ellipse(CX + r - 1, 12, 2.6, 2.3), ellipse(CX + r + 1.2, 13.6, 1.4, 1.3)),
        "#f0a0c0",
      );
      c.dots("chapeu", [[Math.floor(CX + r - 1), 12]], "#f0d060");
      c.dots(
        "chapeu",
        [
          [Math.floor(CX + r - 3), 15],
          [Math.floor(CX + r - 4), 15],
        ],
        "#4a8a4a",
      );
      return;
    case "laco":
      c.layer(
        "chapeu",
        any(
          polygon([
            [CX + 6, 7],
            [CX + 2, 3.5],
            [CX + 2, 10.5],
          ]),
          polygon([
            [CX + 6, 7],
            [CX + 10, 3.5],
            [CX + 10, 10.5],
          ]),
          ellipse(CX + 6, 7, 1.3, 1.3),
        ),
        light(a.topColor, 0.15),
      );
      return;
    case "bandana":
      c.layer(
        "chapeu",
        any(
          both(head, (_px, py) => py >= 10 && py <= 13.4),
          tube(
            [
              [CX - r, 12],
              [CX - r - 3, 15],
              [CX - r - 2.5, 19],
            ],
            1.3,
            0.9,
          ),
        ),
        a.outerColor !== a.topColor ? a.outerColor : light(a.topColor, 0.2),
        { texture: (x, y) => ((x + y) % 5 === 0 ? 1 : 0) },
      );
      return;
    case "chapeu-de-bruxa": {
      const color = dark(hoodColor(a), 0.35);
      c.layer(
        "chapeu",
        any(
          ellipse(CX, 11.2, 16.5, 2.5),
          polygon([
            [CX - 8.5, 11],
            [CX + 8.5, 11],
            [CX + 6, 3],
            [CX + 12, -1.5],
            [CX + 2, 0.5],
          ]),
        ),
        color,
      );
      c.layer(
        "chapeu",
        both(
          polygon([
            [CX - 8.5, 11],
            [CX + 8.5, 11],
            [CX + 6, 3],
            [CX - 4, 3],
          ]),
          (_px, py) => py >= 8 && py <= 9.6,
        ),
        metal,
        { outline: false },
      );
      return;
    }
    case "chapeu": {
      const color = dark(a.outerColor, 0.1);
      c.layer("chapeu", any(ellipse(CX, 10.8, 15.5, 2.3), rect(CX - 8, 2.5, CX + 8, 10.5)), color);
      c.layer("chapeu", rect(CX - 8, 8, CX + 8, 9.4), metal, { outline: false, shade: false });
      return;
    }
    case "elmo": {
      const helm = minus(
        both(ellipse(CX, 17.5, r + 2.6, 13), above(25)),
        both((px) => Math.abs(dxOf(px)) < 6.5, below(14)),
      );
      c.layer("chapeu", helm, mix("#9aa0aa", metal, 0.25), { texture: TEX.placas });
      c.layer(
        "chapeu",
        both(
          (px) => Math.abs(dxOf(px)) < 0.9,
          (_px, py) => py >= 13 && py <= 22,
        ),
        light("#9aa0aa", 0.2),
        { outline: false },
      );
    }
  }
}

function drawHood(c: Canvas, a: Appearance, f: Frame) {
  const r = f.r;
  const opening = (px: number, py: number) =>
    ((px - CX) / (r - 0.6)) ** 2 + ((py - 23.5) / 11.5) ** 2 <= 1 && py > 11;
  const hood = minus(
    any(
      ellipse(CX, 19, r + 5, 15.5),
      (px, py) => py >= 26 && py <= 40 && Math.abs(dxOf(px)) <= r + 5 - (py - 26) * 0.1,
    ),
    opening,
  );
  c.layer("capuz", hood, hoodColor(a), { texture: (x, y) => ((x * 3 + y) % 13 === 0 ? -1 : 0) });
}

function drawFaceAccessory(c: Canvas, a: Appearance, f: Frame) {
  const metal = a.accentColor;
  switch (a.faceAccessory) {
    case "nenhum":
      return;
    case "tapa-olho": {
      c.layer("acessorio", ellipse(28, 21, 3.4, 2.8), "#221b2b", { shade: false });
      const strap: [number, number][] = [];
      for (let x = 14; x < 26; x++) strap.push([x, Math.round(15 + (x - 14) * 0.38)]);
      c.dots("acessorio", strap, "#221b2b");
      return;
    }
    case "oculos": {
      const ring = (cx: number) => minus(ellipse(cx, 21, 3.6, 3.1), ellipse(cx, 21, 2.6, 2.1));
      c.layer("acessorio", any(ring(20.5), ring(27.5)), metal, { outline: false, shade: false });
      c.dots(
        "acessorio",
        [
          [23, 20],
          [24, 20],
        ],
        metal,
      );
      return;
    }
    case "monoculo":
      c.layer("acessorio", minus(ellipse(27.5, 21, 3.6, 3.2), ellipse(27.5, 21, 2.6, 2.2)), metal, {
        outline: false,
        shade: false,
      });
      c.dots(
        "acessorio",
        [
          [31, 23],
          [31, 24],
          [32, 25],
          [32, 26],
          [33, 27],
          [33, 28],
        ],
        metal,
      );
      return;
    case "mascara": {
      const band = (px: number, py: number) =>
        py >= 18 && py <= 24 && Math.abs(dxOf(px)) < f.hw(py) + 0.8;
      const holes = (px: number, py: number) => c.is(Math.floor(px), Math.floor(py), "olho");
      c.layer(
        "acessorio",
        minus(band, holes),
        hoodColor(a) === a.topColor ? "#221b2b" : hoodColor(a),
      );
      return;
    }
    case "veu":
      c.layer(
        "acessorio",
        (px, py) =>
          py >= 25.5 && py <= 35 && Math.abs(dxOf(px)) < f.hw(Math.min(py, f.chin - 1)) + 1.2,
        light(a.topColor, 0.55),
        { alpha: 0.45, outline: false, shade: false },
      );
  }
}

function drawEarrings(c: Canvas, a: Appearance, f: Frame) {
  if (a.earrings === "nenhum") return;
  const x = Math.floor(CX - f.r - 0.5);
  const metal = a.accentColor;
  if (a.earrings === "pequenos") c.dots("brinco", mirrorPts([[x, 26]]), metal);
  if (a.earrings === "argolas")
    c.dots(
      "brinco",
      mirrorPts([
        [x, 26],
        [x - 1, 27],
        [x - 1, 28],
        [x, 29],
        [x + 1, 28],
      ]),
      metal,
    );
  if (a.earrings === "pingentes") {
    c.dots(
      "brinco",
      mirrorPts([
        [x, 26],
        [x, 27],
      ]),
      metal,
    );
    c.dots(
      "brinco",
      mirrorPts([
        [x, 28],
        [x, 29],
      ]),
      a.glow,
    );
  }
}

function drawHorns(c: Canvas, a: Appearance, f: Frame) {
  const color = a.hornColor;
  const tex = (_x: number, y: number) => (y % 2 === 0 ? -0.8 : 0);
  switch (a.horns) {
    case "nenhum":
      return;
    case "curtos":
      c.layer(
        "chifre",
        sym(
          tube(
            [
              [CX - 5.5, 9.5],
              [CX - 6.5, 5],
              [CX - 6, 2.5],
            ],
            1.8,
            0.6,
          ),
        ),
        color,
        { texture: tex },
      );
      return;
    case "carneiro":
      c.layer(
        "chifre",
        sym(minus(ellipse(CX - f.r - 1, 16, 4.6, 4.6), ellipse(CX - f.r - 0.4, 16.8, 1.8, 1.8))),
        color,
        { texture: tex },
      );
      return;
    case "demonio":
      c.layer(
        "chifre",
        sym(
          tube(
            [
              [CX - 6, 10],
              [CX - 9, 5],
              [CX - 15, 4],
              [CX - 16, -1],
            ],
            2.3,
            0.6,
          ),
        ),
        color,
        { texture: tex },
      );
      return;
    case "galhada":
      c.layer(
        "chifre",
        sym(
          any(
            tube(
              [
                [CX - 6, 9.5],
                [CX - 10, 4],
                [CX - 16, 1],
              ],
              1.4,
              0.8,
            ),
            tube(
              [
                [CX - 9.5, 5],
                [CX - 9, 0],
              ],
              0.9,
              0.7,
            ),
            tube(
              [
                [CX - 13, 2.5],
                [CX - 14, -1],
              ],
              0.9,
              0.7,
            ),
          ),
        ),
        color,
      );
  }
}

function drawAnimalEars(c: Canvas, a: Appearance) {
  const fur = a.hairColor;
  const inner = mix(a.skin, "#e08a9a", 0.4);
  switch (a.animalEars) {
    case "nenhuma":
      return;
    case "gato":
      c.layer(
        "orelha-animal",
        sym(
          polygon([
            [CX - 9.5, 10],
            [CX - 9.5, 1.5],
            [CX - 3.5, 7],
          ]),
        ),
        fur,
      );
      c.layer(
        "orelha-animal",
        sym(
          polygon([
            [CX - 8.5, 8.5],
            [CX - 8.5, 4],
            [CX - 5.5, 7],
          ]),
        ),
        inner,
        { outline: false, shade: false },
      );
      return;
    case "lobo":
      c.layer(
        "orelha-animal",
        sym(
          polygon([
            [CX - 10, 11],
            [CX - 9, 0.5],
            [CX - 3.5, 8],
          ]),
        ),
        fur,
        { texture: TEX.pelo },
      );
      c.layer(
        "orelha-animal",
        sym(
          polygon([
            [CX - 8.6, 9],
            [CX - 8.2, 3.5],
            [CX - 5.2, 7.6],
          ]),
        ),
        inner,
        { outline: false, shade: false },
      );
      return;
    case "coelho":
      c.layer("orelha-animal", sym(ellipse(CX - 4.5, 0.5, 2.6, 9.5)), fur);
      c.layer("orelha-animal", sym(ellipse(CX - 4.5, 1, 1.1, 7)), inner, {
        outline: false,
        shade: false,
      });
  }
}

// ---------------------------------------------------------------------------
// Montagem

/** Camadas do rosto: o cabelo que cai sobre elas ganha borda suave, não contorno. */
const FACE_LAYERS = [
  "rosto",
  "olho",
  "sobrancelha",
  "nariz",
  "boca",
  "marca",
  "maquiagem",
  "orelha",
];

/** Pixels do retrato (cor ou null), de trás para a frente. */
export function portraitPixels(a: Appearance): (string | null)[][] {
  const f = frame(a);
  const c = new Canvas();
  const hooded = a.headwear === "capuz";
  const helmet = a.headwear === "elmo";
  const hair = hairShapes(a, f);
  const hairTex = HAIR_TEXTURE[a.hair] ?? TEX.liso;
  const hairColor = a.hair === "raspado" ? mix(a.hairColor, a.skin, 0.45) : a.hairColor;

  drawWings(c, a, f);
  if (!hooded) c.layer("cabelo-tras", hair.back, dark(a.hairColor, 0.12), { texture: hairTex });
  drawBody(c, a, f);
  drawTop(c, a, f);
  drawNeckwear(c, a, f);
  drawOuter(c, a, f);
  drawShoulders(c, a, f);
  if (a.ears === "humanas") drawEars(c, a, f);
  drawHead(c, a, f);
  drawFace(c, a, f);
  drawBeard(c, a, f);

  if (!helmet) {
    // undercut e moicano: laterais raspadas
    if ((a.hair === "undercut" || a.hair === "moicano") && !hooded)
      c.layer("cabelo", hair.extra, mix(a.hairColor, a.skin, 0.5), { texture: TEX.cachos });
    const front = hooded ? both(hair.front, above(26)) : hair.front;
    c.layer("cabelo", front, hairColor, { texture: hairTex, softOver: FACE_LAYERS });
    if (!["undercut", "moicano"].includes(a.hair) && !hooded)
      c.layer("cabelo", hair.extra, hairColor, {
        texture: a.hair === "tranca" || a.hair === "trancas" ? TEX.tranca : hairTex,
      });
    c.layer("cabelo", bangsShape(a, f), hairColor, { texture: hairTex, softOver: FACE_LAYERS });
  }
  if (a.hair === "careca" && !hooded && !helmet)
    c.dots(
      "rosto",
      [
        [19, 10],
        [20, 10],
        [19, 11],
      ],
      light(a.skin, 0.3),
    );

  // sombra do cabelo na testa
  for (let y = 1; y < N; y++)
    for (let x = 0; x < N; x++)
      if (c.is(x, y, "rosto") && c.is(x, y - 1, "cabelo"))
        c.cells[y]![x] = { fill: dark(a.skin, 0.22), layer: "rosto" };

  // mechas
  if (a.hairHighlight) {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const cell = c.cells[y]![x];
        if (!cell || cell.layer !== "cabelo" || x % 6 !== 2) continue;
        // só no miolo da mecha, sem pintar o contorno
        if (!c.is(x - 1, y, "cabelo") || !c.is(x + 1, y, "cabelo") || !c.is(x, y - 1, "cabelo"))
          continue;
        cell.fill = mix(cell.fill, a.hairHighlight, 0.7);
      }
  }

  if (hooded) drawHood(c, a, f);
  if (a.ears !== "humanas") drawEars(c, a, f);
  drawEarrings(c, a, f);
  drawFaceAccessory(c, a, f);
  drawHeadwear(c, a, f);
  if (!hooded && !helmet) drawAnimalEars(c, a);
  if (!hooded) drawHorns(c, a, f);

  return c.cells.map((row) => row.map((cell) => cell?.fill ?? null));
}

// ---------------------------------------------------------------------------
// Saída

interface OutCell {
  readonly fill: string;
  readonly opacity?: number;
}

/** Halo de duas camadas em volta da silhueta, na cor do brilho. */
function aura(pixels: (string | null)[][], glow: string): (OutCell | null)[][] {
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < N && y < N && pixels[y]![x] !== null;
  const near = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= r && filled(x + dx, y + dy)) return true;
    return false;
  };
  return pixels.map((row, y) =>
    row.map((fill, x) => {
      if (fill !== null) return null;
      if (near(x, y, 1)) return { fill: glow, opacity: 0.55 };
      if (near(x, y, 2)) return { fill: glow, opacity: 0.22 };
      if (near(x, y, 3)) return { fill: glow, opacity: 0.08 };
      return null;
    }),
  );
}

/** Junta pixels vizinhos de mesma cor na linha, para o SVG ficar pequeno. */
function runs(cells: readonly (readonly (OutCell | null)[])[]): PortraitRect[] {
  const rects: PortraitRect[] = [];
  cells.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const cell = row[x];
      if (!cell) {
        x++;
        continue;
      }
      let w = 1;
      while (
        x + w < row.length &&
        row[x + w]?.fill === cell.fill &&
        row[x + w]?.opacity === cell.opacity
      )
        w++;
      rects.push(
        cell.opacity === undefined
          ? { x, y, w, h: 1, fill: cell.fill }
          : { x, y, w, h: 1, fill: cell.fill, opacity: cell.opacity },
      );
      x += w;
    }
  });
  return rects;
}

export interface PortraitImage {
  readonly size: number;
  /** Cor de fundo do quadro inteiro, ou null quando transparente. */
  readonly background: string | null;
  readonly rects: readonly PortraitRect[];
}

/** O retrato pronto para desenhar: fundo, halo (se houver) e os pixels do personagem. */
export function renderPortrait(a: Appearance): PortraitImage {
  const pixels = portraitPixels(a);
  const body = pixels.map((row) => row.map((fill): OutCell | null => (fill ? { fill } : null)));
  const halo = a.background === "aura" ? runs(aura(pixels, a.glow)) : [];
  return {
    size: N,
    background: a.background === "nenhum" ? null : a.backgroundColor,
    rects: [...halo, ...runs(body)],
  };
}
