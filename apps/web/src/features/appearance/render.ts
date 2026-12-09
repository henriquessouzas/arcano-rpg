import type { Appearance, BodyType } from "./model";

/**
 * Retrato em pixel art (busto), montado por camadas.
 *
 * O desenho é pensado numa grade de 48 x 48 (as medidas abaixo estão nela), mas a tela tem
 * SCALE vezes mais pixels: as formas são contínuas, então ganham detalhe sem mudar de lugar, e
 * o rosto (olhos, cílios, boca) é desenhado direto na resolução cheia.
 *
 * Cada camada é uma forma (elipses, polígonos, faixas) calculada no centro de cada pixel.
 * O compositor dá a cada camada contorno, sombra embaixo/à direita e luz em cima/à esquerda,
 * então formas novas já saem com volume. Detalhes pequenos do rosto (olhos, boca) são
 * desenhados pixel a pixel. Tudo é determinístico: a mesma aparência dá a mesma imagem.
 */

/** Lado da grade de desenho (as coordenadas do código). */
export const PORTRAIT_GRID = 48;
/** Pixels da tela por unidade da grade. */
const SCALE = 2;
/** Lado do retrato pronto, em pixels. */
export const PORTRAIT_SIZE = PORTRAIT_GRID * SCALE;
const N = PORTRAIT_GRID;
const R = PORTRAIT_SIZE;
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

/** Centro do pixel da tela (fx, fy) em coordenadas da grade. */
const toGrid = (f: number) => (f + 0.5) / SCALE;

function materialize(shape: Shape): Mask {
  return Array.from({ length: R }, (_, y) =>
    Array.from({ length: R }, (_, x) => shape(toGrid(x), toGrid(y))),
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
  /** Pixels da tela (R x R). */
  readonly cells: (Cell | null)[][] = Array.from({ length: R }, () =>
    Array<Cell | null>(R).fill(null),
  );

  layer(name: string, shape: Shape, base: string, o: LayerOptions = {}): Mask {
    const m = materialize(shape);
    const inside = (x: number, y: number) => {
      if (x < 0 || x >= R || y < 0) return false;
      if (y >= R) return o.openBottom !== false;
      return m[y]![x]!;
    };
    const outline = o.outline !== false;
    const shadeOn = o.shade !== false;
    const S = SCALE;
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < R; x++) {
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
        } else if (
          shadeOn &&
          (!inside(x + S, y + S) || !inside(x + 2 * S, y) || !inside(x, y + 2 * S))
        ) {
          fill = dark(base, 0.26);
        } else if (shadeOn && (!inside(x - S, y - S) || !inside(x - 2 * S, y))) {
          fill = light(base, 0.16);
        } else if (o.texture) {
          const t = o.texture(Math.floor(x / S), Math.floor(y / S));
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

  /** Pinta blocos da grade (SCALE x SCALE pixels cada), sem contorno. */
  dots(name: string, points: readonly (readonly [number, number])[], fill: string): void {
    for (const [x, y] of points)
      for (let dy = 0; dy < SCALE; dy++)
        for (let dx = 0; dx < SCALE; dx++) this.pixel(name, x * SCALE + dx, y * SCALE + dy, fill);
  }

  /** Pinta pixels da tela, em resolução cheia (para os detalhes do rosto). */
  fine(name: string, points: readonly (readonly [number, number])[], fill: string): void {
    for (const [x, y] of points) this.pixel(name, x, y, fill);
  }

  private pixel(name: string, fx: number, fy: number, fill: string) {
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    if (x < 0 || y < 0 || x >= R || y >= R) return;
    this.cells[y]![x] = { fill, layer: name };
  }

  /** A célula (x, y) da grade é desta camada? Olha o pixel do meio do bloco. */
  is(x: number, y: number, layer: string): boolean {
    const h = Math.floor(SCALE / 2);
    return this.cells[y * SCALE + h]?.[x * SCALE + h]?.layer === layer;
  }

  /** O ponto (px, py) da grade cai num pixel desta camada? */
  at(px: number, py: number, layer: string): boolean {
    return this.cells[Math.floor(py * SCALE)]?.[Math.floor(px * SCALE)]?.layer === layer;
  }

  /** Percorre os pixels da tela; px e py são o centro do pixel na grade. */
  each(fn: (cell: Cell | null, fx: number, fy: number, px: number, py: number) => void): void {
    for (let fy = 0; fy < R; fy++)
      for (let fx = 0; fx < R; fx++) fn(this.cells[fy]![fx]!, fx, fy, toGrid(fx), toGrid(fy));
  }
}

/** Pontos do lado esquerdo + o espelho no lado direito. */
const mirrorPts = (pts: readonly (readonly [number, number])[]) =>
  pts.flatMap(([x, y]) => [[x, y] as const, [N - 1 - x, y] as const]);

/** O mesmo, em pixels da tela. */
const mirrorFine = (pts: readonly (readonly [number, number])[]) =>
  pts.flatMap(([x, y]) => [[x, y] as const, [R - 1 - x, y] as const]);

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
  const top = Math.ceil(f.chin);
  c.each((cell, _fx, _fy, px, py) => {
    if (cell?.layer === "pele" && py >= top && py < top + 2 && Math.abs(dxOf(px)) < f.neck - 0.4)
      cell.fill = shadow;
  });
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
      c.each((cell, _fx, _fy, px, py) => {
        if (cell?.layer === "roupa" && py >= 38 && px >= 23 && px < 23.6)
          cell.fill = light(base, 0.35);
      });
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
      c.each((cell, _fx, _fy, px, py) => {
        if (cell?.layer === "roupa" && py >= 34 && py < 35 && d(Math.floor(px)) < f.neck + 1)
          cell.fill = dark(color, 0.3);
      });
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
    c.each((cell, _fx, _fy, px, py) => {
      if (py < 38 || !cell || (cell.layer !== "roupa" && cell.layer !== "pele")) return;
      {
        const dist = Math.min(
          Math.hypot(px - (CX - off), py - cy),
          Math.hypot(px - (CX + off), py - cy),
        );
        if (Math.abs(dist - rb) < 0.6 && py > cy - 0.2) cell.fill = dark(cell.fill, 0.22);
        else if (dist < rb - 1 && py < cy - rb * 0.35) cell.fill = light(cell.fill, 0.08);
      }
    });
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

// ---------------------------------------------------------------------------
// Rosto em resolução cheia: tudo abaixo está em pixels da tela (0 a R), não na grade.

/** Centro horizontal do rosto e linha dos olhos, em pixels da tela. */
const FACE_X = R / 2;
const EYE_X = 20 * SCALE; // centro do olho esquerdo (o do lado esquerdo da imagem)
const EYE_Y = 21.4 * SCALE;
const MOUTH_Y = 29 * SCALE;

interface EyeShape {
  /** Meia largura. */
  readonly w: number;
  /** Altura do arco de cima e do de baixo. */
  readonly up: number;
  readonly low: number;
  /** Quanto o canto de fora sobe (puxado, felino). */
  readonly tilt: number;
  readonly iris: number;
}

const EYE_SHAPES: Record<Appearance["eyes"], EyeShape> = {
  amendoados: { w: 5.2, up: 3.1, low: 2, tilt: 1, iris: 2.7 },
  redondos: { w: 4.8, up: 3.4, low: 2.8, tilt: 0, iris: 2.9 },
  grandes: { w: 5.6, up: 4, low: 3.1, tilt: 0.4, iris: 3.4 },
  felinos: { w: 5.6, up: 2.6, low: 1.7, tilt: 2.6, iris: 2.5 },
  sonolentos: { w: 5.2, up: 1.9, low: 1.9, tilt: -0.4, iris: 2.6 },
  severos: { w: 5.2, up: 2.3, low: 1.7, tilt: 1.3, iris: 2.4 },
};

/** Um olho: o lado vem de `dir` (1 = olho da esquerda da imagem, -1 = da direita). */
function eyeGeometry(shape: EyeShape, dir: 1 | -1) {
  const cx = dir === 1 ? EYE_X : R - EYE_X;
  // t vai de -1 (canto de fora) a 1 (canto de dentro)
  const tOf = (px: number) => ((px - cx) * dir) / shape.w;
  const mid = (t: number) => shape.tilt * t * 0.5;
  const top = (t: number) => EYE_Y + mid(t) - shape.up * Math.max(0, 1 - t * t) ** 0.75;
  const bottom = (t: number) => EYE_Y + mid(t) + shape.low * Math.max(0, 1 - t * t);
  const inside = (fx: number, fy: number) => {
    const t = tOf(fx + 0.5);
    if (Math.abs(t) >= 1) return false;
    return fy + 0.5 >= top(t) && fy + 0.5 <= bottom(t);
  };
  /** Ponto da imagem a `d` pixels para fora do canto externo (d < 0 entra no olho). */
  const outerX = (d: number) => cx - dir * (shape.w + d);
  return { cx, tOf, mid, top, bottom, inside, outerX };
}

function drawEyes(c: Canvas, a: Appearance) {
  const shape = EYE_SHAPES[a.eyes];
  const made = a.lashes !== "nenhum" || a.eyeliner !== "nenhum";
  const lid = made ? INK : dark(a.skin, 0.72);
  const lowLid = mix(a.skin, INK, 0.38);
  const iris = a.eyeGlow ? a.glow : a.eyeColor;
  const white = a.eyeGlow ? light(a.glow, 0.7) : "#f3efe6";
  const crease = dark(a.skin, 0.14);

  for (const dir of [1, -1] as const) {
    const g = eyeGeometry(shape, dir);
    const x0 = Math.floor(g.cx - shape.w - 6);
    const x1 = Math.ceil(g.cx + shape.w + 6);
    const y0 = Math.floor(EYE_Y - shape.up - 7);
    const y1 = Math.ceil(EYE_Y + shape.low + 3);
    const shadow: [number, number][] = [];
    const lines: [number, number][] = [];
    const lower: [number, number][] = [];
    const creases: [number, number][] = [];
    const eye: [number, number, string][] = [];
    const ix = g.cx + dir * 0.4;
    const iy = EYE_Y + 0.3;

    for (let fy = y0; fy <= y1; fy++)
      for (let fx = x0; fx <= x1; fx++) {
        const t = g.tOf(fx + 0.5);
        if (g.inside(fx, fy)) {
          if (!g.inside(fx, fy - 1)) lines.push([fx, fy]);
          else if (!g.inside(fx, fy + 1) && Math.abs(t) < 0.85) lower.push([fx, fy]);
          else {
            const d = Math.hypot(fx + 0.5 - ix, fy + 0.5 - iy);
            let fill = white;
            if (d <= shape.iris) {
              fill = iris;
              if (d <= shape.iris * 0.42) fill = dark(iris, 0.6);
              else if (fy + 0.5 > iy + shape.iris * 0.35) fill = light(iris, 0.28);
              if (!g.inside(fx, fy - 2)) fill = dark(fill, 0.3); // sombra da pálpebra
            } else if (!g.inside(fx, fy - 2) || Math.abs(t) > 0.8) fill = mix(white, a.skin, 0.35);
            eye.push([fx, fy, fill]);
          }
          continue;
        }
        if (Math.abs(t) >= 1.05) continue;
        // logo acima da pálpebra
        const above = g.top(t) - (fy + 0.5);
        if (above > 0 && above < 1.2 && (a.lashes === "volumosos" || a.eyeliner === "fino"))
          lines.push([fx, fy]);
        else if (above > 0 && above < 1.2 && a.lashes === "longos" && t < 0.2) lines.push([fx, fy]);
        else if (a.eyeshadow && above > 0 && above < 4.2 && Math.abs(t) < 1) shadow.push([fx, fy]);
        else if (!a.eyeshadow && above > 2 && above < 3 && Math.abs(t) < 0.7 && shape.up >= 3)
          creases.push([fx, fy]);
      }

    if (a.eyeshadow) c.fine("maquiagem", shadow, mix(a.skin, a.eyeshadow, 0.55));
    c.fine("rosto", creases, crease);
    for (const [x, y, fill] of eye) c.fine("olho", [[x, y]], fill);
    c.fine("olho", lower, lowLid);
    c.fine("olho", lines, lid);

    // cílios e delineado no canto de fora
    const ty = Math.round(g.top(-0.92) - 0.5);
    const ox = (d: number) => Math.round(g.outerX(d) - 0.5);
    const wing: [number, number][] = [];
    if (a.lashes === "longos") wing.push([ox(0), ty - 1], [ox(1), ty - 2]);
    if (a.lashes === "volumosos")
      wing.push(
        [ox(0), ty - 1],
        [ox(1), ty - 1],
        [ox(1), ty - 2],
        [ox(2), ty - 3],
        [Math.round(g.cx - dir * shape.w * 0.4), Math.round(g.top(-0.4)) - 2],
      );
    if (a.eyeliner === "gatinho")
      wing.push([ox(0), ty], [ox(1), ty], [ox(2), ty - 1], [ox(3), ty - 1], [ox(4), ty - 2]);
    c.fine("olho", wing, INK);

    // brilho: sempre em cima à esquerda da íris, nos dois olhos (a luz vem do mesmo lado)
    const gx = Math.round(ix - shape.iris * 0.45 - 0.5);
    const gy = Math.round(iy - shape.iris * 0.5 - 0.5);
    if (g.inside(gx, gy)) c.fine("olho", [[gx, gy]], WHITE);
    if (shape.iris >= 2.7 && g.inside(gx + 1, gy)) c.fine("olho", [[gx + 1, gy]], WHITE);
  }
}

interface BrowShape {
  readonly thick: number;
  readonly arc: number;
  /** Onde fica o pico (t, de -1 fora a 1 dentro). */
  readonly peak: number;
  /** Distância acima do olho. */
  readonly gap: number;
  /** Quanto o lado de dentro desce (cara brava). */
  readonly slope: number;
  /** Afina para fora (0 a 1). */
  readonly taper: number;
}

const BROW_SHAPES: Record<Appearance["brows"], BrowShape> = {
  finas: { thick: 1.1, arc: 2, peak: -0.25, gap: 4.4, slope: 0, taper: 0.5 },
  arqueadas: { thick: 1.7, arc: 3.2, peak: -0.4, gap: 4, slope: 0, taper: 0.6 },
  retas: { thick: 2, arc: 0.6, peak: 0, gap: 3.4, slope: 0.3, taper: 0.2 },
  grossas: { thick: 3, arc: 1, peak: -0.1, gap: 3, slope: 0.4, taper: 0.25 },
  bravas: { thick: 2.3, arc: 0.6, peak: -0.6, gap: 2.6, slope: 2.6, taper: 0.3 },
};

function drawBrows(c: Canvas, a: Appearance) {
  const shape = EYE_SHAPES[a.eyes];
  const brow = BROW_SHAPES[a.brows];
  const base = a.hairColor === "#f2f0f5" ? "#b0aab8" : a.hairColor;
  const color = dark(base, 0.25);
  for (const dir of [1, -1] as const) {
    const g = eyeGeometry(shape, dir);
    const pts: [number, number][] = [];
    const tips: [number, number][] = [];
    for (let fx = Math.floor(g.cx - shape.w - 3); fx <= Math.ceil(g.cx + shape.w + 3); fx++) {
      const t = g.tOf(fx + 0.5) / 1.12;
      if (t < -1.05 || t > 0.95) continue;
      const y =
        EYE_Y -
        shape.up -
        brow.gap +
        g.mid(t) * 0.5 +
        brow.slope * t -
        brow.arc * Math.max(0, 1 - ((t - brow.peak) / 1.4) ** 2);
      const th = brow.thick * (1 - brow.taper * Math.max(0, -t));
      for (let fy = Math.floor(y - th); fy <= Math.ceil(y + th); fy++) {
        if (Math.abs(fy + 0.5 - y) > Math.max(0.5, th / 2)) continue;
        (t < -0.85 ? tips : pts).push([fx, fy]);
      }
    }
    c.fine("sobrancelha", pts, color);
    c.fine("sobrancelha", tips, mix(color, a.skin, 0.4));
  }
}

function drawNose(c: Canvas, a: Appearance) {
  const shade = dark(a.skin, 0.24);
  const soft = dark(a.skin, 0.13);
  const hi = light(a.skin, 0.28);
  const tip = 25.6 * SCALE;
  const x = FACE_X;
  const fine = (pts: [number, number][], fill: string) => c.fine("nariz", pts, fill);
  switch (a.nose) {
    case "pequeno":
      fine([[x - 1, tip - 2]], hi);
      fine([[x, tip]], shade);
      fine(
        [
          [x - 1, tip],
          [x + 1, tip - 1],
        ],
        soft,
      );
      break;
    case "reto":
      fine(
        [
          [x + 1, tip - 7],
          [x + 1, tip - 6],
          [x + 1, tip - 5],
          [x + 1, tip - 4],
          [x + 2, tip - 3],
        ],
        soft,
      );
      fine([[x - 1, tip - 2]], hi);
      fine(
        [
          [x - 2, tip],
          [x + 2, tip],
          [x, tip + 1],
        ],
        shade,
      );
      fine(
        [
          [x - 1, tip + 1],
          [x + 1, tip + 1],
        ],
        soft,
      );
      break;
    case "arrebitado":
      fine(
        [
          [x - 1, tip - 3],
          [x - 1, tip - 2],
        ],
        hi,
      );
      fine(
        [
          [x - 2, tip],
          [x + 1, tip],
        ],
        shade,
      );
      fine(
        [
          [x - 1, tip + 1],
          [x, tip + 1],
        ],
        soft,
      );
      break;
    case "largo":
      fine(
        [
          [x - 2, tip - 6],
          [x + 2, tip - 6],
          [x - 2, tip - 4],
          [x + 2, tip - 4],
          [x + 3, tip - 2],
        ],
        soft,
      );
      fine([[x - 1, tip - 2]], hi);
      fine(
        [
          [x - 4, tip],
          [x - 3, tip],
          [x + 3, tip],
          [x + 4, tip],
          [x - 1, tip + 1],
          [x, tip + 1],
          [x + 1, tip + 1],
        ],
        shade,
      );
      fine(
        [
          [x - 3, tip - 1],
          [x + 3, tip - 1],
        ],
        soft,
      );
      break;
  }
}

function drawCheeks(c: Canvas, a: Appearance) {
  const blush = mix(a.skin, "#e06a82", 0.32);
  const bags = mix(a.skin, "#5a3a6a", 0.3);
  const shape = EYE_SHAPES[a.eyes];
  const cheek: [number, number][] = [];
  const under: [number, number][] = [];
  for (let fy = 0; fy < R; fy++)
    for (let fx = 0; fx < R / 2; fx++) {
      const px = fx + 0.5;
      const py = fy + 0.5;
      if (a.blush && ((px - (EYE_X - 3)) / 4) ** 2 + ((py - (EYE_Y + 9)) / 1.9) ** 2 <= 1)
        cheek.push([fx, fy]);
      const below = py - (EYE_Y + shape.low + 1.6);
      if (
        a.marks.includes("olheiras") &&
        below > 0 &&
        below < 1 &&
        Math.abs(px - EYE_X) < shape.w - 1
      )
        under.push([fx, fy]);
    }
  c.fine("rosto", mirrorFine(cheek), blush);
  c.fine("rosto", mirrorFine(under), bags);
}

function drawFace(c: Canvas, a: Appearance, f: Frame) {
  drawCheeks(c, a);
  drawEyes(c, a);
  drawBrows(c, a);
  drawNose(c, a);
  drawMouth(c, a);
  drawMarks(c, a, f);
}

/** Meia largura da boca e o desenho de cada lábio, por expressão. */
const MOUTH_WIDTH: Record<Appearance["mouth"], number> = {
  neutra: 4,
  firme: 5,
  sorriso: 5,
  "sorriso-de-lado": 4,
  aberta: 5,
  beicinho: 3,
};

function drawMouth(c: Canvas, a: Appearance) {
  const painted = Boolean(a.lipColor);
  const lip = a.lipColor || mix(a.skin, "#b04a58", 0.3);
  const line = dark(lip, painted ? 0.45 : 0.5);
  const upper = dark(lip, 0.1);
  const lower = light(lip, 0.1);
  const shine = light(lip, 0.38);
  const y = MOUTH_Y;
  const w = MOUTH_WIDTH[a.mouth];
  const full = a.lips === "cheios" ? 1 : 0;
  const showLips = a.lips !== "finos" || painted;
  const row = (fy: number, half: number, skip = 0): [number, number][] => {
    const pts: [number, number][] = [];
    for (let fx = Math.floor(FACE_X - half); fx < Math.ceil(FACE_X + half); fx++)
      if (Math.abs(fx + 0.5 - FACE_X) >= skip) pts.push([fx, fy]);
    return pts;
  };
  const put = (pts: [number, number][], fill: string) => c.fine("boca", pts, fill);

  if (showLips) {
    // lábio de cima com o arco do cupido; o de baixo mais cheio, com brilho
    const upHalf = w - 0.5;
    put(row(y - 1, upHalf), upper);
    if (a.lips !== "finos") put([...row(y - 2, upHalf - 1.2, 0.9)], upper);
    if (full) put(row(y - 3, upHalf - 2.2, 1.6), upper);
    put(row(y + 1, w - 0.5), lower);
    if (a.lips !== "finos") put(row(y + 2, w - 1.5), lower);
    if (full) put(row(y + 3, w - 2.6), lower);
    put([[FACE_X - 2, y + 1 + (a.lips !== "finos" ? 1 : 0)]], shine);
  }
  // sombra embaixo do lábio
  const chinShadow = y + 2 + (a.lips !== "finos" ? 1 : 0) + full;
  put(row(chinShadow, 1.6), dark(a.skin, 0.12));

  switch (a.mouth) {
    case "neutra":
      put(row(y, w), line);
      break;
    case "firme":
      put(row(y, w), dark(line, 0.2));
      break;
    case "sorriso":
      put(row(y, w - 1), line);
      put(
        [
          [FACE_X - w - 1, y - 1],
          [FACE_X + w, y - 1],
          [FACE_X - w, y],
          [FACE_X + w - 1, y],
        ],
        line,
      );
      break;
    case "sorriso-de-lado":
      put(row(y, w), line);
      put(
        [
          [FACE_X + w, y - 1],
          [FACE_X + w + 1, y - 2],
        ],
        line,
      );
      break;
    case "aberta":
      put(
        [
          [FACE_X - w - 1, y - 2],
          [FACE_X + w, y - 2],
          [FACE_X - w, y - 1],
          [FACE_X + w - 1, y - 1],
        ],
        line,
      );
      put(row(y - 1, w - 1), line);
      put(row(y, w - 1), "#f3efe6");
      put(row(y + 1, w - 1.5), "#4a1c26");
      put(row(y + 2, w - 2.5), line);
      break;
    case "beicinho":
      put(row(y, w - 0.5), line);
      put(row(y + 2, w - 1), lower);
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
    c.each((cell, _fx, _fy, px, py) => {
      if (cell?.layer === "rosto" && py >= 24 && (jaw(px, py) || stache(px, py)))
        cell.fill = mix(cell.fill, color, 0.28);
    });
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
      const holes = (px: number, py: number) => c.at(px, py, "olho");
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
  c.each((cell, fx, fy) => {
    if (cell?.layer !== "rosto") return;
    const hairAbove = [1, 2].some((d) => c.cells[fy - d]?.[fx]?.layer === "cabelo");
    if (hairAbove) cell.fill = dark(a.skin, 0.22);
  });

  // mechas
  if (a.hairHighlight) {
    const hair = (x: number, y: number) => c.cells[y]?.[x]?.layer === "cabelo";
    c.each((cell, fx, fy) => {
      if (!cell || cell.layer !== "cabelo" || Math.floor(fx / SCALE) % 6 !== 2) return;
      // só no miolo da mecha, sem pintar o contorno
      if (!hair(fx - 1, fy) || !hair(fx + 1, fy) || !hair(fx, fy - 1)) return;
      cell.fill = mix(cell.fill, a.hairHighlight!, 0.7);
    });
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
    x >= 0 && y >= 0 && x < R && y < R && pixels[y]![x] !== null;
  const near = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= r && filled(x + dx, y + dy)) return true;
    return false;
  };
  return pixels.map((row, y) =>
    row.map((fill, x) => {
      if (fill !== null) return null;
      if (near(x, y, SCALE)) return { fill: glow, opacity: 0.55 };
      if (near(x, y, 2 * SCALE)) return { fill: glow, opacity: 0.22 };
      if (near(x, y, 3 * SCALE)) return { fill: glow, opacity: 0.08 };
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
    size: R,
    background: a.background === "nenhum" ? null : a.backgroundColor,
    rects: [...halo, ...runs(body)],
  };
}
