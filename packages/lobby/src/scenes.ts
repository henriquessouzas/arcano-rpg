/**
 * Cenários da sala. Cada um é um mapa de 28 × 16 tiles montado por código (nada de imagens):
 * o desenho de cada tile fica em render.ts, com a paleta do cenário.
 *
 * Legenda dos tiles:
 *   .  chão              :  chão alternativo (tapete, caminho, grade)    h  assento (anda e senta)
 *   #  parede / borda    =  janela          D  porta (decoração)          Y  horizonte / céu
 *   T  mesa              B  balcão / altar  S  estante, tenda, estátua    K  barril, caixa, pedra
 *   L  luminária (luz)   F  fogo (luz)      P  planta, árvore, pilar      N  mural de bilhetes
 *   R  grade / parapeito w  trilho / água
 */

export const MAP_W = 28;
export const MAP_H = 16;
export const TILE = 16;

export type FloorStyle = "tabuas" | "pedra" | "grama" | "concreto" | "neve";

export interface ScenePalette {
  readonly floor: string;
  readonly floorAlt: string;
  readonly wall: string;
  readonly wallDark: string;
  readonly wood: string;
  readonly woodDark: string;
  readonly accent: string;
  readonly accent2: string;
  /** Cor da luz das luminárias e do fogo. */
  readonly light: string;
  readonly outline: string;
}

export interface Scene {
  readonly key: SceneKey;
  readonly label: string;
  readonly description: string;
  /** Ao ar livre: o céu aparece e o clima cai sobre a sala. */
  readonly outdoor: boolean;
  readonly floorStyle: FloorStyle;
  readonly palette: ScenePalette;
  readonly rows: readonly string[];
  /** Tiles onde quem entra aparece. */
  readonly spawns: readonly (readonly [number, number])[];
}

export const SCENE_KEYS = [
  "taverna",
  "telhado-neon",
  "acampamento",
  "saloon",
  "estacao",
  "templo",
  "ruina-gelada",
] as const;
export type SceneKey = (typeof SCENE_KEYS)[number];

export function isSceneKey(value: unknown): value is SceneKey {
  return typeof value === "string" && (SCENE_KEYS as readonly string[]).includes(value);
}

/** Monta um mapa: começa com chão e bordas e vai colocando peças. */
class Builder {
  private grid: string[][];

  constructor(fill = ".", border = "#") {
    this.grid = Array.from({ length: MAP_H }, (_, y) =>
      Array.from({ length: MAP_W }, (_, x) =>
        x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? border : fill,
      ),
    );
  }

  /** Preenche um retângulo. */
  rect(ch: string, x: number, y: number, w = 1, h = 1): this {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const row = this.grid[j];
        if (row && i >= 0 && i < MAP_W) row[i] = ch;
      }
    return this;
  }

  /** Coloca a mesma peça em vários pontos. */
  at(ch: string, points: readonly (readonly [number, number])[]): this {
    for (const [x, y] of points) this.rect(ch, x, y);
    return this;
  }

  /** Mesa com cadeiras dos dois lados. */
  table(x: number, y: number, w = 1): this {
    return this.rect("h", x - 1, y)
      .rect("T", x, y, w)
      .rect("h", x + w, y);
  }

  rows(): string[] {
    return this.grid.map((r) => r.join(""));
  }
}

const span = (y: number, x0: number, x1: number): [number, number][] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);

function taverna(): string[] {
  return new Builder()
    .rect("#", 1, 1, 26, 1)
    .at("=", [
      [2, 1],
      [3, 1],
      [5, 1],
      [6, 1],
      [22, 1],
      [23, 1],
      [25, 1],
    ])
    .rect("S", 9, 1, 5, 1)
    .rect("N", 15, 1, 2, 1)
    .rect("F", 18, 1, 2, 1)
    .rect(":", 10, 5, 12, 9)
    .at("K", [
      [1, 2],
      [2, 2],
      [3, 2],
    ])
    .rect("B", 1, 4, 8, 1)
    .rect("h", 2, 5, 6, 1)
    .table(12, 7)
    .table(18, 7)
    .table(12, 11)
    .table(18, 11)
    .table(24, 9)
    .at("L", [
      [26, 2],
      [1, 13],
      [26, 13],
      [9, 2],
    ])
    .at("P", [
      [26, 6],
      [1, 9],
    ])
    .rect("D", 13, 15, 2, 1)
    .rows();
}

function telhadoNeon(): string[] {
  return new Builder(".", "R")
    .rect("Y", 0, 0, MAP_W, 2)
    .rect("R", 0, 2, 1, MAP_H - 2)
    .rect("R", MAP_W - 1, 2, 1, MAP_H - 2)
    .rect(":", 3, 9, 22, 1)
    .rect(":", 13, 3, 2, 12)
    .rect("K", 2, 3, 2, 2)
    .rect("K", 24, 12, 2, 2)
    .rect("S", 21, 3, 3, 2)
    .at("P", [
      [5, 3],
      [25, 3],
    ])
    .at("L", [
      [1, 6],
      [26, 6],
      [8, 3],
      [19, 3],
      [1, 13],
    ])
    .rect("h", 4, 6, 3, 1)
    .rect("h", 19, 6, 3, 1)
    .rect("h", 6, 12, 4, 1)
    .rect("T", 16, 12, 2, 1)
    .at("h", [
      [15, 12],
      [18, 12],
    ])
    .rect("N", 10, 3, 2, 1)
    .rows();
}

function acampamento(): string[] {
  return new Builder(".", "P")
    .rect("Y", 0, 0, MAP_W, 1)
    .rect("P", 0, 1, MAP_W, 1)
    .at("P", [
      [1, 2],
      [2, 2],
      [25, 2],
      [26, 2],
      [1, 3],
      [26, 3],
      [1, 12],
      [26, 13],
    ])
    .rect(":", 13, 2, 2, 13)
    .rect(":", 3, 8, 22, 1)
    .rect("S", 4, 3, 3, 2)
    .rect("S", 20, 3, 3, 2)
    .rect("S", 4, 11, 3, 2)
    .rect("F", 13, 7, 2, 2)
    .at("h", [
      [11, 7],
      [11, 8],
      [16, 7],
      [16, 8],
      [13, 6],
      [14, 6],
      [13, 10],
      [14, 10],
    ])
    .at("K", [
      [8, 3],
      [9, 3],
      [21, 12],
      [22, 12],
      [24, 6],
    ])
    .at("L", [
      [7, 6],
      [20, 10],
    ])
    .rect("N", 17, 3, 1, 1)
    .rows();
}

function saloon(): string[] {
  return new Builder()
    .rect("#", 1, 1, 26, 1)
    .at("=", [
      [2, 1],
      [4, 1],
      [23, 1],
      [25, 1],
    ])
    .rect(":", 8, 2, 12, 3)
    .rect("S", 10, 2, 3, 1)
    .rect("h", 11, 3, 1, 1)
    .rect("B", 22, 5, 1, 8)
    .rect("K", 24, 5, 3, 1)
    .rect("S", 24, 8, 3, 1)
    .rect("h", 21, 6, 1, 6)
    .table(4, 7)
    .table(9, 7)
    .table(4, 11)
    .table(9, 11)
    .table(15, 9)
    .rect("N", 15, 1, 2, 1)
    .at("L", [
      [7, 1],
      [20, 1],
      [1, 13],
      [26, 13],
    ])
    .at("P", [
      [1, 4],
      [19, 13],
    ])
    .rect("D", 13, 15, 2, 1)
    .rows();
}

function estacao(): string[] {
  return new Builder(".", "#")
    .rect("Y", 0, 0, MAP_W, 2)
    .rect("#", 0, 2, 1, MAP_H - 2)
    .rect("#", MAP_W - 1, 2, 1, MAP_H - 2)
    .rect("w", 1, 12, 26, 2)
    .rect("R", 1, 11, 26, 1)
    .at(":", span(11, 6, 8))
    .at(":", span(11, 19, 21))
    .rect(":", 1, 10, 26, 1)
    .rect("S", 11, 2, 6, 2)
    .at("P", [
      [5, 4],
      [12, 7],
      [16, 7],
      [22, 4],
    ])
    .rect("h", 7, 5, 3, 1)
    .rect("h", 18, 5, 3, 1)
    .rect("h", 2, 8, 3, 1)
    .rect("h", 23, 8, 3, 1)
    .at("L", [
      [3, 3],
      [24, 3],
      [9, 9],
      [18, 9],
    ])
    .at("K", [
      [1, 2],
      [2, 2],
      [26, 7],
    ])
    .rect("N", 14, 4, 1, 1)
    .rect("w", 1, 14, 26, 1)
    .rows();
}

function templo(): string[] {
  return new Builder()
    .rect("#", 1, 1, 26, 1)
    .rect("S", 12, 1, 4, 1)
    .rect("B", 11, 3, 6, 1)
    .rect(":", 13, 4, 2, 11)
    .rect(":", 10, 2, 8, 1)
    .at("P", [
      [6, 4],
      [21, 4],
      [6, 8],
      [21, 8],
      [6, 12],
      [21, 12],
    ])
    .at("F", [
      [9, 3],
      [18, 3],
    ])
    .at("L", [
      [1, 2],
      [26, 2],
      [1, 14],
      [26, 14],
    ])
    .rect("h", 9, 6, 3, 1)
    .rect("h", 16, 6, 3, 1)
    .rect("h", 9, 10, 3, 1)
    .rect("h", 16, 10, 3, 1)
    .at("K", [
      [2, 6],
      [25, 6],
      [2, 10],
      [25, 10],
    ])
    .rect("N", 3, 1, 2, 1)
    .rect("D", 13, 15, 2, 1)
    .rows();
}

function ruinaGelada(): string[] {
  return new Builder(".", "K")
    .rect("Y", 0, 0, MAP_W, 2)
    .rect("K", 0, 2, 1, MAP_H - 2)
    .rect("K", MAP_W - 1, 2, 1, MAP_H - 2)
    .rect(":", 16, 9, 7, 4)
    .rect(":", 4, 3, 5, 2)
    .at("P", [
      [3, 6],
      [9, 6],
      [3, 11],
      [24, 4],
      [24, 11],
      [12, 2],
    ])
    .rect("S", 13, 3, 2, 2)
    .rect("K", 18, 3, 2, 1)
    .at("K", [
      [6, 13],
      [10, 13],
      [26, 8],
    ])
    .rect("F", 7, 9, 2, 1)
    .at("h", [
      [6, 9],
      [9, 9],
      [7, 8],
      [8, 10],
    ])
    .at("L", [
      [12, 12],
      [21, 6],
    ])
    .rect("N", 15, 6, 1, 1)
    .rows();
}

export const SCENES: Readonly<Record<SceneKey, Scene>> = {
  taverna: {
    key: "taverna",
    label: "Taverna",
    description: "Madeira, lareira acesa e cheiro de ensopado.",
    outdoor: false,
    floorStyle: "tabuas",
    palette: {
      floor: "#7a5233",
      floorAlt: "#7d2f2f",
      wall: "#5b3a2a",
      wallDark: "#3a2419",
      wood: "#9a6a3f",
      woodDark: "#5e3d22",
      accent: "#d9a441",
      accent2: "#b8433b",
      light: "#ffc46b",
      outline: "#1e1310",
    },
    rows: taverna(),
    spawns: span(13, 11, 16),
  },
  "telhado-neon": {
    key: "telhado-neon",
    label: "Telhado neon",
    description: "Laje no alto da cidade, letreiros piscando lá embaixo.",
    outdoor: true,
    floorStyle: "concreto",
    palette: {
      floor: "#3b3d4f",
      floorAlt: "#2b2c3a",
      wall: "#24243a",
      wallDark: "#14141f",
      wood: "#565a73",
      woodDark: "#2f3145",
      accent: "#ff4fd8",
      accent2: "#3ef0ff",
      light: "#ff7be5",
      outline: "#0b0b12",
    },
    rows: telhadoNeon(),
    spawns: span(14, 11, 16),
  },
  acampamento: {
    key: "acampamento",
    label: "Acampamento",
    description: "Clareira na mata, barracas e fogueira no meio.",
    outdoor: true,
    floorStyle: "grama",
    palette: {
      floor: "#4e7a3a",
      floorAlt: "#8a6a43",
      wall: "#2f5a2a",
      wallDark: "#1c3a1a",
      wood: "#8a5a32",
      woodDark: "#553519",
      accent: "#c8b07a",
      accent2: "#b5553a",
      light: "#ffb04f",
      outline: "#14200f",
    },
    rows: acampamento(),
    spawns: span(14, 11, 16),
  },
  saloon: {
    key: "saloon",
    label: "Saloon",
    description: "Portas de vaivém, piano no palco e poeira no balcão.",
    outdoor: false,
    floorStyle: "tabuas",
    palette: {
      floor: "#a0703f",
      floorAlt: "#6e2a2a",
      wall: "#8a5a34",
      wallDark: "#5a3820",
      wood: "#6e4526",
      woodDark: "#3f2714",
      accent: "#e0c070",
      accent2: "#2d5a4a",
      light: "#ffd27a",
      outline: "#221408",
    },
    rows: saloon(),
    spawns: span(14, 11, 16),
  },
  estacao: {
    key: "estacao",
    label: "Estação",
    description: "Plataforma de ferro, bancos e o trilho esperando o trem.",
    outdoor: true,
    floorStyle: "pedra",
    palette: {
      floor: "#6f6a62",
      floorAlt: "#c9a640",
      wall: "#4a4640",
      wallDark: "#2a2724",
      wood: "#7a5434",
      woodDark: "#4a3220",
      accent: "#b0b4b8",
      accent2: "#8a3a2a",
      light: "#ffe2a0",
      outline: "#16130f",
    },
    rows: estacao(),
    spawns: span(9, 11, 16),
  },
  templo: {
    key: "templo",
    label: "Templo",
    description: "Pedra antiga, braseiros e almofadas para meditar.",
    outdoor: false,
    floorStyle: "pedra",
    palette: {
      floor: "#8a8478",
      floorAlt: "#9a2f2f",
      wall: "#6a6458",
      wallDark: "#45403a",
      wood: "#5a3a2a",
      woodDark: "#3a2418",
      accent: "#e0b84a",
      accent2: "#3a6a5a",
      light: "#ffb860",
      outline: "#1a1714",
    },
    rows: templo(),
    spawns: span(14, 11, 16),
  },
  "ruina-gelada": {
    key: "ruina-gelada",
    label: "Ruína gelada",
    description: "Colunas partidas sob a neve e uma fogueira teimosa.",
    outdoor: true,
    floorStyle: "neve",
    palette: {
      floor: "#dfe8f0",
      floorAlt: "#a9cde6",
      wall: "#8a98a8",
      wallDark: "#5a6878",
      wood: "#7a5a44",
      woodDark: "#4a3426",
      accent: "#b7c4d2",
      accent2: "#6a8aa8",
      light: "#ffb45a",
      outline: "#1a2230",
    },
    rows: ruinaGelada(),
    spawns: span(14, 11, 16),
  },
};
