import { centerOf, findPath, isSeat, isWalkable, tileAt, tileOf, type Point } from "./map";
import { TILE, type Scene } from "./scenes";

export type Direction = "baixo" | "cima" | "esquerda" | "direita";

/** Estado de um avatar na sala. Posição em pixels, nos pés. */
export interface Walker {
  readonly x: number;
  readonly y: number;
  readonly dir: Direction;
  readonly moving: boolean;
  readonly sitting: boolean;
  /** Tiles que ainda faltam no caminho do clique. */
  readonly path: readonly Point[];
}

export const SPEED = 64; // px por segundo
/** Meia largura e altura da "sola" usada na colisão com o mapa. */
const FOOT_W = 4;
const FOOT_H = 2;

export function walkerAt(tile: Point, dir: Direction = "baixo"): Walker {
  const [x, y] = centerOf(tile[0], tile[1]);
  return { x, y, dir, moving: false, sitting: false, path: [] };
}

export interface Input {
  readonly dx: number; // -1, 0, 1
  readonly dy: number;
}

function blocked(scene: Scene, x: number, y: number): boolean {
  const corners: Point[] = [
    [x - FOOT_W, y - FOOT_H],
    [x + FOOT_W - 1, y - FOOT_H],
    [x - FOOT_W, y + FOOT_H - 1],
    [x + FOOT_W - 1, y + FOOT_H - 1],
  ];
  return corners.some(([cx, cy]) => {
    const [tx, ty] = tileOf(cx, cy);
    return !isWalkable(scene, tx, ty);
  });
}

function directionOf(dx: number, dy: number, fallback: Direction): Direction {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "direita" : "esquerda";
  if (dy !== 0) return dy > 0 ? "baixo" : "cima";
  return fallback;
}

/** Sentado, vira para a mesa ao lado; sem mesa, olha para quem está vendo a sala. */
function seatFacing(scene: Scene, tx: number, ty: number): Direction {
  const table = (x: number, y: number) => ["T", "F", "B"].includes(tileAt(scene, x, y));
  if (table(tx + 1, ty)) return "direita";
  if (table(tx - 1, ty)) return "esquerda";
  if (table(tx, ty - 1)) return "cima";
  return "baixo";
}

/** Senta quando para em cima de um assento, já encaixado no centro dele. */
function settle(scene: Scene, w: Walker): Walker {
  const [tx, ty] = tileOf(w.x, w.y);
  if (!isSeat(scene, tx, ty)) return { ...w, moving: false, sitting: false };
  const [cx, cy] = centerOf(tx, ty);
  return { ...w, x: cx, y: cy, dir: seatFacing(scene, tx, ty), moving: false, sitting: true };
}

/**
 * Avança um passo. Teclado tem prioridade e cancela o caminho do clique; cada eixo colide
 * separado, para o avatar deslizar encostado nas paredes.
 */
export function step(scene: Scene, w: Walker, input: Input, dt: number): Walker {
  const dist = SPEED * Math.min(dt, 0.1);
  if (input.dx !== 0 || input.dy !== 0) {
    const len = Math.hypot(input.dx, input.dy);
    const mx = (input.dx / len) * dist;
    const my = (input.dy / len) * dist;
    let { x, y } = w;
    if (!blocked(scene, x + mx, y)) x += mx;
    if (!blocked(scene, x, y + my)) y += my;
    return {
      x,
      y,
      dir: directionOf(input.dx, input.dy, w.dir),
      moving: true,
      sitting: false,
      path: [],
    };
  }

  const next = w.path[0];
  if (!next) return w.moving ? settle(scene, w) : w;

  const [tx, ty] = centerOf(next[0], next[1]);
  const dx = tx - w.x;
  const dy = ty - w.y;
  const left = Math.hypot(dx, dy);
  if (left <= dist) {
    const rest = w.path.slice(1);
    const arrived: Walker = { ...w, x: tx, y: ty, dir: directionOf(dx, dy, w.dir), path: rest };
    return rest.length === 0 ? settle(scene, arrived) : { ...arrived, moving: true };
  }
  return {
    ...w,
    x: w.x + (dx / left) * dist,
    y: w.y + (dy / left) * dist,
    dir: directionOf(dx, dy, w.dir),
    moving: true,
    sitting: false,
  };
}

/** Começa a andar até o tile clicado. */
export function walkTo(scene: Scene, w: Walker, target: Point): Walker {
  const path = findPath(scene, tileOf(w.x, w.y), target);
  if (path.length === 0) return w;
  return { ...w, path, sitting: false };
}

/** Aproxima a posição mostrada de um avatar remoto da última posição recebida. */
export function follow(
  shown: { x: number; y: number },
  target: { x: number; y: number },
  dt: number,
): { x: number; y: number } {
  const dx = target.x - shown.x;
  const dy = target.y - shown.y;
  // longe demais (entrou agora, trocou de cenário): pula direto
  if (Math.hypot(dx, dy) > TILE * 4) return { x: target.x, y: target.y };
  const k = 1 - Math.exp(-dt * 12);
  return { x: shown.x + dx * k, y: shown.y + dy * k };
}
