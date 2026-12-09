import { describe, expect, it } from "vitest";
import { skyOf } from "./atmosphere";
import { boardOf, findPath, isWalkable, lightsOf, spawnPoint, tileOf } from "./map";
import { follow, step, walkerAt, walkTo } from "./motion";
import { MAP_H, MAP_W, SCENE_KEYS, SCENES, TILE } from "./scenes";
import { DEFAULT_LOOK, drawAvatar, poseAt, SPRITE_H, SPRITE_W } from "./sprite";

describe("cenários", () => {
  for (const key of SCENE_KEYS) {
    const scene = SCENES[key];
    it(`${key}: tamanho, mural e luzes`, () => {
      expect(scene.rows).toHaveLength(MAP_H);
      for (const row of scene.rows) expect(row).toHaveLength(MAP_W);
      expect(boardOf(scene)).not.toBeNull();
      expect(lightsOf(scene).length).toBeGreaterThan(0);
    });

    it(`${key}: toda a área andável é alcançável da entrada`, () => {
      const start = scene.spawns[0]!;
      for (const s of scene.spawns) expect(isWalkable(scene, s[0], s[1])).toBe(true);
      for (let y = 0; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) {
          if (!isWalkable(scene, x, y) || (x === start[0] && y === start[1])) continue;
          expect(findPath(scene, start, [x, y]).length, `${key} ${x},${y}`).toBeGreaterThan(0);
        }
    });
  }
});

describe("caminho e movimento", () => {
  const scene = SCENES.taverna;

  it("clicar numa mesa leva até o lado dela", () => {
    const from = scene.spawns[0]!;
    const path = findPath(scene, from, [12, 7]);
    const last = path.at(-1)!;
    expect(isWalkable(scene, last[0], last[1])).toBe(true);
    expect(Math.abs(last[0] - 12) + Math.abs(last[1] - 7)).toBe(1);
  });

  it("não atravessa parede pelo teclado", () => {
    let w = walkerAt([1, 2]);
    for (let i = 0; i < 60; i++) w = step(scene, w, { dx: 0, dy: -1 }, 0.05);
    expect(tileOf(w.x, w.y)[1]).toBeGreaterThanOrEqual(2);
  });

  it("anda o caminho do clique e senta no assento", () => {
    let w = walkTo(scene, walkerAt(scene.spawns[0]!), [11, 7]);
    for (let i = 0; i < 400 && (w.moving || w.path.length > 0); i++)
      w = step(scene, w, { dx: 0, dy: 0 }, 0.05);
    expect(tileOf(w.x, w.y)).toEqual([11, 7]);
    expect(w.sitting).toBe(true);
  });

  it("entrada escolhe um tile livre", () => {
    const taken = [scene.spawns[0]!];
    const p = spawnPoint(scene, taken, 0);
    expect(p).not.toEqual(scene.spawns[0]);
  });

  it("avatar remoto desliza até a posição e pula quando longe", () => {
    expect(follow({ x: 0, y: 0 }, { x: 8, y: 0 }, 0.05).x).toBeGreaterThan(0);
    expect(follow({ x: 0, y: 0 }, { x: TILE * 10, y: 0 }, 0.05).x).toBe(TILE * 10);
  });
});

describe("avatares e céu", () => {
  it("quadros com o tamanho certo e esquerda espelhando direita", () => {
    const right = drawAvatar(DEFAULT_LOOK, "direita", "parado");
    const left = drawAvatar(DEFAULT_LOOK, "esquerda", "parado");
    expect(right).toHaveLength(SPRITE_H);
    expect(right[0]).toHaveLength(SPRITE_W);
    expect(left[10]).toEqual([...right[10]!].reverse());
  });

  it("passos alternam só andando", () => {
    expect(poseAt(false, false, 1)).toBe("parado");
    expect(poseAt(false, true, 1)).toBe("sentado");
    const poses = new Set([0, 0.15, 0.3, 0.45].map((t) => poseAt(true, false, t)));
    expect(poses.has("passo1") && poses.has("passo2")).toBe(true);
  });

  it("noite escurece mais ao ar livre que dentro", () => {
    expect(skyOf("noite", "limpo", true).tintAlpha).toBeGreaterThan(
      skyOf("noite", "limpo", false).tintAlpha,
    );
    expect(skyOf("dia", "limpo", true).tintAlpha).toBe(0);
  });
});
