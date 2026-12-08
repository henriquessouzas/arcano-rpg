import type { Appearance } from "./model";

/**
 * Retrato em pixel art montado por camadas, em uma grade de 32 x 32.
 *
 * Cada camada é desenhada com letras que apontam para um papel de cor (pele, cabelo,
 * roupa...). A maioria das camadas descreve só a metade esquerda (colunas 0 a 15) e é
 * espelhada; detalhes assimétricos (tapa-olho, cicatriz) usam pontos soltos. Depois de
 * montada, a metade direita ganha sombra, como se a luz viesse da esquerda.
 */

export const PORTRAIT_SIZE = 32;

export interface PortraitRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly fill: string;
  readonly opacity?: number;
}

/** Papéis de cor usados nos desenhos. "." é transparente. */
type Role =
  | "O" // contorno
  | "S" // pele
  | "s" // pele na sombra
  | "L" // pele iluminada
  | "F" // sardas
  | "R" // cicatriz
  | "M" // boca
  | "W" // branco do olho
  | "E" // íris
  | "b" // sobrancelha
  | "H" // cabelo
  | "h" // cabelo na sombra
  | "C" // roupa
  | "c" // roupa na sombra
  | "A" // detalhe (metal, tecido de destaque)
  | "a" // detalhe na sombra
  | "K" // couro escuro
  | "G"; // brilho de energia

type Grid = (Role | null)[][];
type Rows = Readonly<Record<number, string>>;
type Point = readonly [x: number, y: number, role: Role];

const LAST = PORTRAIT_SIZE - 1;

function paintHalf(grid: Grid, rows: Rows): void {
  for (const [key, row] of Object.entries(rows)) {
    const y = Number(key);
    for (let x = 0; x < row.length && x < PORTRAIT_SIZE / 2; x++) {
      const ch = row[x]!;
      if (ch === ".") continue;
      grid[y]![x] = ch as Role;
      grid[y]![LAST - x] = ch as Role;
    }
  }
}

/** Só as linhas a partir de `y`: o capuz esconde o alto da cabeça. */
const from = (y: number, rows: Rows): Rows =>
  Object.fromEntries(Object.entries(rows).filter(([key]) => Number(key) >= y));

/** Primeira linha visível dentro do capuz. */
const HOOD_OPENING = 8;

function paintPoints(grid: Grid, points: readonly Point[]): void {
  for (const [x, y, role] of points) grid[y]![x] = role;
}

// ---------------------------------------------------------------------------
// Camadas. As linhas trazem a coluna 0 a 15; a chave é a linha (y) da grade.

const HEAD: Rows = {
  6: "...........OOOOO",
  7: "..........OSSSSS",
  8: ".........OSSSSSS",
  9: ".........OSSSSSS",
  10: ".........OSSSSSS",
  11: ".........OSSSSSS",
  12: "........OSSSSSSS",
  13: "........OSSSSSSS",
  14: "........OsSSSSSS",
  15: ".........OSSSSSS",
  16: ".........OSSSSSS",
  17: "..........OSSSSS",
  18: "...........OSSSS",
  19: "............OOOO",
  20: ".............Oss",
  21: ".............OSS",
};

const NOSE: readonly Point[] = [
  [16, 14, "s"],
  [15, 15, "s"],
  [16, 15, "s"],
];

const HAIR_BACK: Partial<Record<Appearance["hair"], Rows>> = {
  longo: Object.fromEntries(
    Array.from({ length: 16 }, (_, i) => [i + 7, i < 15 ? "......OHHHHHHHHH" : "......OOOOOOOOOO"]),
  ),
};

const HAIR_TOP: Rows = {
  4: "..........OOOOOO",
  5: ".........OHHHHHH",
  6: "........OHHHHHHH",
  7: "........OHHHHHHH",
  8: "........OHHhHHHH",
  9: "........OHH.....",
};

const HAIR_FRONT: Record<Appearance["hair"], Rows> = {
  curto: { ...HAIR_TOP, 10: ".........OH....." },
  longo: {
    ...HAIR_TOP,
    7: "........HHHHHHHH",
    8: "........HHHhHHHH",
    9: "........HHHH....",
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 10, "........HHH....."])),
  },
  coque: {
    1: "..............OO",
    2: ".............OHH",
    3: ".............OhH",
    ...HAIR_TOP,
  },
  moicano: {
    2: "..............OO",
    3: ".............OHH",
    4: ".............OHH",
    5: "............OHHH",
    6: "............OHHH",
    7: ".............HHH",
    8: ".............hHH",
  },
  careca: {},
};

const BALD_SHINE: readonly Point[] = [
  [12, 8, "L"],
  [13, 8, "L"],
  [12, 9, "L"],
];

/** Olhos: linha 11 sobrancelha, 12 e 13 olho. A íris fica do lado do nariz. */
const EYES: Record<Appearance["eyes"], Rows> = {
  redondos: { 11: "............bb", 12: "............WE", 13: "............WE" },
  severos: { 12: "............bb", 13: "............WE" },
  sonolentos: { 11: "............bb", 13: "............EE" },
  brilhantes: { 11: "............bb", 12: "............GG", 13: "............GG" },
};

const MOUTHS: Record<Appearance["mouth"], Rows> = {
  neutra: { 17: "...............M" },
  sorriso: { 16: "..............M.", 17: "...............M" },
  firme: { 17: "..............MM" },
};

const BEARDS: Record<Appearance["beard"], Rows> = {
  nenhuma: {},
  bigode: { 16: ".............HHH" },
  cavanhaque: { 18: "..............HH", 19: "..............HH" },
  cheia: {
    14: ".........HH.....",
    15: ".........HH.....",
    16: ".........HHHHHHH",
    17: "..........HHHHHH",
    18: "...........HHHHH",
    19: "............HHHH",
    20: ".............HHH",
  },
};

const MARK_POINTS: Record<Appearance["marks"], readonly Point[]> = {
  nenhuma: [],
  cicatriz: [
    [11, 14, "R"],
    [12, 15, "R"],
    [12, 16, "R"],
    [13, 17, "R"],
  ],
  sardas: [
    [11, 15, "F"],
    [13, 15, "F"],
    [12, 16, "F"],
    [18, 15, "F"],
    [20, 15, "F"],
    [19, 16, "F"],
  ],
  "marcas-de-energia": [],
};

const ENERGY_MARKS: Rows = { 14: "..........G.....", 15: "..........GG...." };

const ARMS = "...OCCCCOCCCCCCA";

const OUTFITS: Record<Appearance["outfit"], Rows> = {
  tunica: {
    22: ".......OOOOOOCCS",
    23: ".....OOCCCCCCCCS",
    24: "....OCCCCCCCCCCA",
    25: "...OCCCCCCCCCCCA",
    26: "...OCCCCCCCCCCCA",
    27: ARMS,
    28: ARMS,
    29: ARMS,
    30: ARMS,
    31: ARMS,
  },
  manto: {
    21: "...........OCC..",
    22: "......OOOOOCCCcA",
    23: "....OOCCCCCCCCcA",
    24: "...OCCCCCCCCCCcA",
    25: "..OCCCCCCCCCCCcA",
    26: "..OCCCCCCCCCCCcA",
    27: "..OCCCCCCCCCCCcA",
    28: "..OCCCCCOCCCCCcA",
    29: "..OCCCCCOCCCCCcA",
    30: "..OCCCCCOCCCCCcA",
    31: "..OCCCCCOCCCCCcA",
  },
  casaco: {
    21: "............OCO.",
    22: ".......OOOOOOCCO",
    23: ".....OOCCCCCCCCO",
    24: "....OCCCCCCCCCCO",
    25: "...OCCCCCCCCCCAO",
    26: "...OCCCCCCCCCCCO",
    27: "...OCCCCOCCCCCAO",
    28: "...OCCCCOCCCCCCO",
    29: "...OCCCCOCCCCCAO",
    30: "...OCCCCOCCCCCCO",
    31: "...OCCCCOCCCCCCO",
  },
  armadura: {
    21: "............OAAA",
    22: ".......OOOOOOAAA",
    23: ".....OAAAAAAOCCC",
    24: "....OAAAAAAAOCCC",
    25: "...OAAAAAAAaOCCA",
    26: "...OaaaaaaaaOCCA",
    27: "...OCCCCOCAAAAAA",
    28: "...OCCCCOCAAAAAA",
    29: "...OCCCCOCaAAAAA",
    30: "...OCCCCOCAAAAAA",
    31: "...OCCCCOCAAAAAA",
  },
};

const ACCESSORY_ROWS: Partial<Record<Appearance["accessory"], Rows>> = {
  capuz: {
    3: "...........OOOOO",
    4: ".........OOCCCCC",
    5: "........OCCCCCCC",
    6: ".......OCCCCCCCC",
    7: ".......OCCCccccc",
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 8, "......OCCc......"])),
    18: ".......OCCc.....",
    19: "........OCCc....",
    20: "........OCCCc...",
    21: ".......OCCCCCc..",
  },
  diadema: { 9: "..........AAAAAG" },
  cachecol: {
    19: "...........AAAAA",
    20: "..........AAAAAA",
    21: "..........AAAAAA",
    22: "...........aAAAA",
  },
};

const ACCESSORY_POINTS: Partial<Record<Appearance["accessory"], readonly Point[]>> = {
  "tapa-olho": [
    ...Array.from({ length: 12 }, (_, i) => [10 + i, 10, "K"] as const),
    ...[17, 18, 19, 20].flatMap((x) => [[x, 11, "K"] as const, [x, 12, "K"] as const]),
    [18, 13, "K"],
    [19, 13, "K"],
  ],
  cachecol: [
    [17, 23, "A"],
    [18, 23, "a"],
    [17, 24, "A"],
    [18, 24, "a"],
    [17, 25, "a"],
  ],
};

/** A partir desta coluna o volume fica na sombra. */
const SHADE_FROM = 20;
const SHADED: Partial<Record<Role, Role>> = { S: "s", H: "h", C: "c", A: "a" };

/** Monta a grade de papéis, na ordem de trás para a frente. */
export function portraitGrid(a: Appearance): Grid {
  const grid: Grid = Array.from({ length: PORTRAIT_SIZE }, () =>
    Array<Role | null>(PORTRAIT_SIZE).fill(null),
  );
  const back = HAIR_BACK[a.hair];
  if (back && a.accessory !== "capuz") paintHalf(grid, back);
  paintHalf(grid, HEAD);
  paintPoints(grid, NOSE);
  paintHalf(grid, OUTFITS[a.outfit]);
  paintPoints(grid, MARK_POINTS[a.marks]);
  if (a.marks === "marcas-de-energia") paintHalf(grid, ENERGY_MARKS);
  paintHalf(grid, EYES[a.eyes]);
  paintHalf(grid, BEARDS[a.beard]);
  paintHalf(grid, MOUTHS[a.mouth]);
  const hooded = a.accessory === "capuz";
  paintHalf(grid, hooded ? from(HOOD_OPENING, HAIR_FRONT[a.hair]) : HAIR_FRONT[a.hair]);
  if (a.hair === "careca" && !hooded) paintPoints(grid, BALD_SHINE);
  const rows = ACCESSORY_ROWS[a.accessory];
  if (rows) paintHalf(grid, rows);
  paintPoints(grid, ACCESSORY_POINTS[a.accessory] ?? []);

  for (const row of grid) {
    for (let x = SHADE_FROM; x < PORTRAIT_SIZE; x++) {
      const role = row[x];
      if (role && SHADED[role]) row[x] = SHADED[role]!;
    }
  }
  return grid;
}

// ---------------------------------------------------------------------------
// Cores

const INK = "#140f1e";
const LIGHT = "#ffffff";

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

/** Escurece em direção ao contorno (valor negativo) ou clareia (positivo). */
const shade = (hex: string, amount: number) =>
  amount < 0 ? mix(hex, INK, -amount) : mix(hex, LIGHT, amount);

function palette(a: Appearance): Record<Role, string> {
  return {
    O: INK,
    S: a.skin,
    s: shade(a.skin, -0.25),
    L: shade(a.skin, 0.3),
    F: shade(a.skin, -0.35),
    R: mix(a.skin, "#a0414a", 0.55),
    M: mix(a.skin, "#5a1f2a", 0.6),
    W: "#f2efe6",
    E: a.eyeColor,
    b: shade(a.hairColor, -0.35),
    H: a.hairColor,
    h: shade(a.hairColor, -0.3),
    C: a.outfitColor,
    c: shade(a.outfitColor, -0.3),
    A: a.accentColor,
    a: shade(a.accentColor, -0.3),
    K: "#221b2b",
    G: a.glow,
  };
}

// ---------------------------------------------------------------------------
// Saída

interface Cell {
  readonly fill: string;
  readonly opacity?: number;
}

/** Halo de duas camadas em volta da silhueta, na cor do brilho. */
function aura(grid: Grid, glow: string): (Cell | null)[][] {
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < PORTRAIT_SIZE && y < PORTRAIT_SIZE && grid[y]![x] !== null;
  const near = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= r && filled(x + dx, y + dy)) return true;
    return false;
  };
  return grid.map((row, y) =>
    row.map((role, x) => {
      if (role !== null) return null;
      if (near(x, y, 1)) return { fill: glow, opacity: 0.55 };
      if (near(x, y, 2)) return { fill: glow, opacity: 0.22 };
      return null;
    }),
  );
}

/** Junta pixels vizinhos de mesma cor na linha, para o SVG ficar pequeno. */
function runs(cells: readonly (readonly (Cell | null)[])[]): PortraitRect[] {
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
  const grid = portraitGrid(a);
  const colors = palette(a);
  const body = grid.map((row) =>
    row.map((role): Cell | null => (role ? { fill: colors[role] } : null)),
  );
  const halo = a.background === "aura" ? runs(aura(grid, a.glow)) : [];
  return {
    size: PORTRAIT_SIZE,
    background: a.background === "nenhum" ? null : a.backgroundColor,
    rects: [...halo, ...runs(body)],
  };
}
