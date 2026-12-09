import { MAP_H, MAP_W, TILE, type Scene } from "./scenes";

export type Point = readonly [number, number];

const WALKABLE = new Set([".", ":", "h"]);
const LIGHTS = new Set(["L", "F"]);

export function tileAt(scene: Scene, x: number, y: number): string {
  return scene.rows[y]?.[x] ?? "#";
}

export function isWalkable(scene: Scene, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && WALKABLE.has(tileAt(scene, x, y));
}

export function isSeat(scene: Scene, x: number, y: number): boolean {
  return tileAt(scene, x, y) === "h";
}

/** Tiles que acendem à noite. */
export function lightsOf(scene: Scene): Point[] {
  const out: Point[] = [];
  scene.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (LIGHTS.has(ch)) out.push([x, y]);
    }),
  );
  return out;
}

/** Onde fica o mural (o primeiro tile N). */
export function boardOf(scene: Scene): Point | null {
  for (let y = 0; y < scene.rows.length; y++) {
    const x = scene.rows[y]!.indexOf("N");
    if (x >= 0) return [x, y];
  }
  return null;
}

/** Tile em que está um ponto em pixels. */
export const tileOf = (px: number, py: number): Point => [
  Math.floor(px / TILE),
  Math.floor(py / TILE),
];

/** Centro de um tile, em pixels. */
export const centerOf = (tx: number, ty: number): Point => [
  tx * TILE + TILE / 2,
  ty * TILE + TILE / 2,
];

const key = (x: number, y: number) => y * MAP_W + x;

/**
 * Caminho mais curto entre dois tiles (busca em largura, 4 direções). Se o destino não é
 * andável, vai até o tile andável vizinho mais próximo dele. Devolve os tiles depois da origem;
 * vazio se já está lá ou não há caminho.
 */
export function findPath(scene: Scene, from: Point, to: Point): Point[] {
  let goal = to;
  if (!isWalkable(scene, goal[0], goal[1])) {
    const near = nearestWalkable(scene, goal, from);
    if (!near) return [];
    goal = near;
  }
  if (from[0] === goal[0] && from[1] === goal[1]) return [];
  if (!isWalkable(scene, from[0], from[1])) return [];

  const prev = new Map<number, number>();
  const start = key(from[0], from[1]);
  const end = key(goal[0], goal[1]);
  prev.set(start, -1);
  const queue: number[] = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    if (cur === end) break;
    const cx = cur % MAP_W;
    const cy = Math.floor(cur / MAP_W);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isWalkable(scene, nx, ny)) continue;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      queue.push(k);
    }
  }
  if (!prev.has(end)) return [];
  const path: Point[] = [];
  for (let k = end; k !== start; k = prev.get(k)!) path.push([k % MAP_W, Math.floor(k / MAP_W)]);
  return path.reverse();
}

/** Tile andável mais perto de `target` (desempate: mais perto de `from`). */
export function nearestWalkable(scene: Scene, target: Point, from: Point): Point | null {
  let best: Point | null = null;
  let bestScore = Infinity;
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (!isWalkable(scene, x, y)) continue;
      const d = Math.abs(x - target[0]) + Math.abs(y - target[1]);
      const score = d * 1000 + Math.abs(x - from[0]) + Math.abs(y - from[1]);
      if (score < bestScore) {
        bestScore = score;
        best = [x, y];
      }
    }
  return best;
}

/** Escolhe um tile de entrada livre (ou o primeiro, se todos estão ocupados). */
export function spawnPoint(scene: Scene, taken: readonly Point[] = [], seed = 0): Point {
  const free = scene.spawns.filter((s) => !taken.some((t) => t[0] === s[0] && t[1] === s[1]));
  const list = free.length > 0 ? free : scene.spawns;
  return list[Math.abs(Math.floor(seed)) % list.length] ?? [Math.floor(MAP_W / 2), MAP_H - 2];
}
