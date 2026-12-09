import { skyOf, type TimeOfDay, type Weather } from "./atmosphere";
import { lightsOf } from "./map";
import { MAP_H, MAP_W, TILE, type Scene } from "./scenes";
import { shade, SPRITE_H, SPRITE_W, type Frame } from "./sprite";

/**
 * Desenho da sala num canvas 2D, em pixels lógicos (448 × 256). Escale com CSS e
 * image-rendering: pixelated.
 */

export const WIDTH = MAP_W * TILE;
export const HEIGHT = MAP_H * TILE;

type Ctx = CanvasRenderingContext2D;

/** Ruído determinístico por posição: o mesmo tile sempre sai igual. */
function hash(x: number, y: number, s = 0): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** O tile é de chão alternativo (tapete, caminho, grade)? */
function isAlt(scene: Scene, tx: number, ty: number): boolean {
  const ch = scene.rows[ty]?.[tx];
  if (ch === ":") return true;
  // móvel em cima do tapete: o tapete continua por baixo dele
  if (ch === undefined || !"ThKP".includes(ch) || ty <= 1) return false;
  let rug = 0;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    if (scene.rows[ty + dy]?.[tx + dx] === ":") rug++;
  return rug >= 2;
}

/** Paredes e o que fica encostado nelas: fazem sombra no chão logo abaixo. */
function isWallish(scene: Scene, tx: number, ty: number): boolean {
  const ch = scene.rows[ty]?.[tx];
  if (ch === undefined) return false;
  if (ch === "#" || ch === "=" || ch === "D") return true;
  return ty <= 1 && !scene.outdoor;
}

/** Variação de tom por peça (tábua, pedra, placa): quebra a repetição sem ruído. */
function tone(base: string, outline: string, v: number): string {
  if (v < 0.25) return shade(base, outline, 0.1);
  if (v > 0.8) return shade(base, "#ffffff", 0.06);
  return base;
}

function drawRug(ctx: Ctx, scene: Scene, tx: number, ty: number) {
  const p = scene.palette;
  const x = tx * TILE;
  const y = ty * TILE;
  const base = p.floorAlt;
  const border = shade(base, p.outline, 0.38);
  const trim = shade(base, "#ffffff", 0.22);
  const motif = shade(base, p.outline, 0.18);
  px(ctx, x, y, TILE, TILE, base);
  const up = !isAlt(scene, tx, ty - 1);
  const down = !isAlt(scene, tx, ty + 1);
  const left = !isAlt(scene, tx - 1, ty);
  const right = !isAlt(scene, tx + 1, ty);
  // losango no meio de cada tile, alternando com pontos: trama de tapete
  if ((tx + ty) % 2 === 0) {
    px(ctx, x + 7, y + 5, 2, 1, motif);
    px(ctx, x + 6, y + 6, 4, 4, motif);
    px(ctx, x + 7, y + 10, 2, 1, motif);
    px(ctx, x + 7, y + 7, 2, 2, trim);
  } else {
    px(ctx, x + 3, y + 3, 1, 1, motif);
    px(ctx, x + 12, y + 12, 1, 1, motif);
    px(ctx, x + 12, y + 3, 1, 1, motif);
    px(ctx, x + 3, y + 12, 1, 1, motif);
  }
  // borda dupla: faixa escura e um fio claro por dentro
  if (up) {
    px(ctx, x, y, TILE, 3, border);
    px(ctx, x, y + 3, TILE, 1, trim);
  }
  if (down) {
    px(ctx, x, y + 13, TILE, 3, border);
    px(ctx, x, y + 12, TILE, 1, trim);
  }
  if (left) {
    px(ctx, x, y, 3, TILE, border);
    px(ctx, x + 3, y + (up ? 3 : 0), 1, TILE - (up ? 3 : 0) - (down ? 3 : 0), trim);
  }
  if (right) {
    px(ctx, x + 13, y, 3, TILE, border);
    px(ctx, x + 12, y + (up ? 3 : 0), 1, TILE - (up ? 3 : 0) - (down ? 3 : 0), trim);
  }
}

function drawFloor(ctx: Ctx, scene: Scene, tx: number, ty: number, alt: boolean) {
  const p = scene.palette;
  const x = tx * TILE;
  const y = ty * TILE;
  if (alt) {
    if (scene.floorStyle === "concreto") {
      // grade de metal
      const base = p.floorAlt;
      px(ctx, x, y, TILE, TILE, base);
      const dark = shade(base, p.outline, 0.35);
      for (let i = 0; i < TILE; i += 4) px(ctx, x + i, y, 1, TILE, dark);
      for (let j = 0; j < TILE; j += 4) px(ctx, x, y + j, TILE, 1, dark);
      return;
    }
    if (!scene.outdoor) return drawRug(ctx, scene, tx, ty);
    // caminho de terra ou pedra batida
    const base = p.floorAlt;
    px(ctx, x, y, TILE, TILE, tone(base, p.outline, hash(tx, ty, 31)));
    const dark = shade(base, p.outline, 0.25);
    const light = shade(base, "#ffffff", 0.15);
    for (let i = 0; i < 3; i++) {
      const sx = x + 1 + Math.floor(hash(tx, ty, i + 9) * 12);
      const sy = y + 1 + Math.floor(hash(ty, tx, i) * 12);
      px(ctx, sx, sy, 2, 2, dark);
      px(ctx, sx, sy, 1, 1, light);
    }
    return;
  }
  const base = p.floor;
  const dark = shade(base, p.outline, 0.28);
  const light = shade(base, "#ffffff", 0.1);
  switch (scene.floorStyle) {
    case "tabuas": {
      // tábuas de 4 px de altura e comprimentos variados, com emendas desencontradas
      for (let j = 0; j < 4; j++) {
        const r = ty * 4 + j;
        const shift = (r * 11) % 28;
        for (let i = 0; i < TILE; i++) {
          const gx = x + i + shift;
          const board = Math.floor(gx / 28);
          px(ctx, x + i, y + j * 4, 1, 3, tone(base, p.outline, hash(board, r, 5)));
          if (gx % 28 === 0) px(ctx, x + i, y + j * 4, 1, 3, dark);
        }
        px(ctx, x, y + j * 4 + 3, TILE, 1, dark);
        px(ctx, x, y + j * 4, TILE, 1, shade(base, "#ffffff", 0.05));
      }
      if (hash(tx, ty, 2) > 0.86) px(ctx, x + 9, y + 5, 1, 1, dark); // nó da madeira
      break;
    }
    case "pedra": {
      // lajotas de 8 × 8 com rejunte e luz no canto de cima
      for (const [ox, oy] of [
        [0, 0],
        [8, 0],
        [0, 8],
        [8, 8],
      ] as const) {
        const v = hash(tx * 2 + ox / 8, ty * 2 + oy / 8, 11);
        const c = tone(base, p.outline, v);
        px(ctx, x + ox, y + oy, 8, 8, dark);
        px(ctx, x + ox, y + oy, 7, 7, c);
        px(ctx, x + ox, y + oy, 7, 1, shade(c, "#ffffff", 0.12));
        px(ctx, x + ox, y + oy, 1, 7, shade(c, "#ffffff", 0.06));
      }
      break;
    }
    case "grama": {
      px(ctx, x, y, TILE, TILE, base);
      for (let i = 0; i < 3; i++) {
        const gx = x + 1 + Math.floor(hash(tx, ty, i) * 13);
        const gy = y + 2 + Math.floor(hash(ty, tx, i + 3) * 12);
        px(ctx, gx, gy, 1, 2, dark);
        px(ctx, gx + 2, gy, 1, 2, dark);
        px(ctx, gx + 1, gy - 1, 1, 2, light);
      }
      if (hash(tx, ty, 7) > 0.9) {
        px(ctx, x + 7, y + 7, 2, 2, scene.palette.accent);
        px(ctx, x + 7, y + 7, 1, 1, "#ffffff");
      }
      break;
    }
    case "concreto": {
      px(ctx, x, y, TILE, TILE, tone(base, p.outline, hash(tx, ty, 13)));
      px(ctx, x, y, TILE, 1, light);
      px(ctx, x, y, 1, TILE, light);
      px(ctx, x + 15, y, 1, TILE, dark);
      px(ctx, x, y + 15, TILE, 1, dark);
      if (hash(tx, ty) > 0.8) {
        px(ctx, x + 4, y + 9, 3, 1, dark);
        px(ctx, x + 7, y + 10, 3, 1, dark);
      }
      break;
    }
    case "neve": {
      px(ctx, x, y, TILE, TILE, base);
      const v = hash(tx, ty, 4);
      if (v > 0.5) px(ctx, x + 3, y + 10, 6, 1, shade(base, p.outline, 0.12)); // marca de vento
      if (v > 0.85) px(ctx, x + 11, y + 4, 1, 1, "#ffffff");
      break;
    }
  }
}

function block(ctx: Ctx, x: number, y: number, w: number, h: number, top: string, outline: string) {
  px(ctx, x, y, w, h, outline);
  px(ctx, x + 1, y + 1, w - 2, h - 2, top);
  px(ctx, x + 1, y + h - 3, w - 2, 2, shade(top, outline, 0.35));
  px(ctx, x + 1, y + 1, w - 2, 1, shade(top, "#ffffff", 0.2));
}

function drawWall(ctx: Ctx, scene: Scene, tx: number, ty: number, skyColor: string) {
  const p = scene.palette;
  const x = tx * TILE;
  const y = ty * TILE;
  const ch = scene.rows[ty]![tx]!;
  const isTop = ty <= 1;
  if (ch === "Y") {
    // horizonte: céu e silhuetas ao longe
    px(ctx, x, y, TILE, TILE, skyColor);
    const h = 4 + Math.floor(hash(tx, 0, 3) * 10) + (ty === 0 ? 0 : 8);
    if (ty === 1 || h > 12) {
      const top = ty === 1 ? TILE - (h - 8) : TILE - h;
      px(
        ctx,
        x,
        y + Math.max(0, top),
        TILE,
        TILE - Math.max(0, top),
        shade(p.wallDark, skyColor, 0.25),
      );
      if (scene.key === "telhado-neon") {
        for (let i = 0; i < 3; i++)
          if (hash(tx, ty, i) > 0.5)
            px(ctx, x + 3 + i * 4, y + Math.max(0, top) + 3, 2, 2, i % 2 ? p.accent : p.accent2);
      }
    }
    return;
  }
  if (ch === "R") {
    px(ctx, x, y, TILE, TILE, p.floor);
    px(ctx, x, y + 4, TILE, 2, p.accent);
    px(ctx, x, y + 10, TILE, 2, shade(p.accent, p.outline, 0.3));
    px(ctx, x + 2, y + 4, 2, 10, p.outline);
    px(ctx, x + 12, y + 4, 2, 10, p.outline);
    return;
  }
  if (ch === "w") {
    px(ctx, x, y, TILE, TILE, shade(p.floor, p.outline, 0.55));
    for (let i = 0; i < TILE; i += 4) px(ctx, x + i, y + 3, 2, 10, p.wood);
    px(ctx, x, y + 4, TILE, 1, p.accent);
    px(ctx, x, y + 11, TILE, 1, p.accent);
    return;
  }
  // parede de cima: duas fileiras de face, com moldura em cima e rodapé embaixo
  if (isTop) {
    drawWallFace(ctx, scene, tx, ty);
    return;
  }
  // paredes laterais e de baixo: vemos o topo delas, com a quina clara voltada para a sala
  px(ctx, x, y, TILE, TILE, p.wallDark);
  const floorAt = (dx: number, dy: number) => {
    const c = scene.rows[ty + dy]?.[tx + dx];
    return c !== undefined && c !== "#" && c !== "Y";
  };
  const edge = shade(p.wallDark, "#ffffff", 0.18);
  if (floorAt(1, 0)) px(ctx, x + 14, y, 2, TILE, edge);
  if (floorAt(-1, 0)) px(ctx, x, y, 2, TILE, edge);
  if (floorAt(0, -1)) {
    // parede de baixo: a face dela aparece para quem está na sala
    px(ctx, x, y, TILE, 6, p.wall);
    px(ctx, x, y, TILE, 1, shade(p.wall, "#ffffff", 0.2));
    px(ctx, x, y + 6, TILE, 1, p.outline);
  }
}

/** Face das paredes do fundo, com textura conforme o tipo de chão do cenário. */
function drawWallFace(ctx: Ctx, scene: Scene, tx: number, ty: number) {
  const p = scene.palette;
  const x = tx * TILE;
  const y = ty * TILE;
  const base = p.wall;
  const seam = shade(base, p.outline, 0.3);
  px(ctx, x, y, TILE, TILE, base);
  switch (scene.floorStyle) {
    case "tabuas":
      // tábuas em pé
      for (let i = 0; i < TILE; i += 4) {
        px(ctx, x + i, y, 4, TILE, tone(base, p.outline, hash(tx * 4 + i, 0, 23)));
        px(ctx, x + i, y, 1, TILE, seam);
      }
      break;
    case "pedra":
    case "neve":
      // blocos de pedra desencontrados
      for (let j = 0; j < TILE; j += 4) {
        const off = ((ty * 4 + j) / 4) % 2 ? 4 : 0;
        for (let i = -off; i < TILE; i += 8) {
          const v = hash(tx * 2 + Math.floor((i + off) / 8), ty * 4 + j, 29);
          px(ctx, x + Math.max(0, i), y + j, Math.min(8, 8 + i), 4, tone(base, p.outline, v));
          px(ctx, x + Math.max(0, i), y + j + 3, Math.min(8, 8 + i), 1, seam);
          if (i >= 0) px(ctx, x + i, y + j, 1, 3, seam);
        }
      }
      break;
    default:
      // placas
      px(ctx, x + 15, y, 1, TILE, seam);
      px(ctx, x, y + 7, TILE, 1, seam);
      px(ctx, x, y + 8, TILE, 1, shade(base, "#ffffff", 0.12));
  }
  if (ty === 0) {
    // moldura do teto
    px(ctx, x, y, TILE, 3, p.wallDark);
    px(ctx, x, y + 3, TILE, 1, shade(p.wallDark, "#ffffff", 0.15));
  } else {
    // rodapé
    px(ctx, x, y + 12, TILE, 4, p.wallDark);
    px(ctx, x, y + 12, TILE, 1, shade(p.wallDark, "#ffffff", 0.2));
  }
}

function drawObject(ctx: Ctx, scene: Scene, ch: string, tx: number, ty: number, skyColor: string) {
  const p = scene.palette;
  const o = p.outline;
  const x = tx * TILE;
  const y = ty * TILE;
  switch (ch) {
    case "=": {
      drawWall(ctx, scene, tx, ty, skyColor);
      px(ctx, x + 2, y + 2, 12, 10, o);
      px(ctx, x + 3, y + 3, 10, 8, skyColor);
      px(ctx, x + 3, y + 7, 10, 4, shade(skyColor, "#ffffff", 0.15));
      px(ctx, x + 7, y + 3, 2, 8, p.wood);
      px(ctx, x + 3, y + 6, 10, 1, p.wood);
      return;
    }
    case "D": {
      px(ctx, x, y, TILE, TILE, p.wallDark);
      px(ctx, x + 1, y, 14, TILE, p.woodDark);
      px(ctx, x + 1, y, 14, 2, p.wood);
      return;
    }
    case "T": {
      // mesas vizinhas viram uma mesa só
      const l = scene.rows[ty]?.[tx - 1] === "T";
      const r = scene.rows[ty]?.[tx + 1] === "T";
      const x0 = x + (l ? 0 : 1);
      const w = TILE - (l ? 0 : 1) - (r ? 0 : 1);
      px(ctx, x0, y + 2, w, 12, o);
      px(ctx, x0 + (l ? 0 : 1), y + 3, w - (l ? 0 : 1) - (r ? 0 : 1), 7, p.wood);
      px(
        ctx,
        x0 + (l ? 0 : 1),
        y + 3,
        w - (l ? 0 : 1) - (r ? 0 : 1),
        1,
        shade(p.wood, "#ffffff", 0.25),
      );
      px(ctx, x0 + (l ? 0 : 1), y + 10, w - (l ? 0 : 1) - (r ? 0 : 1), 3, p.woodDark);
      if (!l) px(ctx, x + 2, y + 13, 2, 3, o);
      if (!r) px(ctx, x + 12, y + 13, 2, 3, o);
      // o que está em cima: caneca, vela ou livro
      const v = hash(tx, ty, 41);
      if (v > 0.66) {
        px(ctx, x + 6, y + 4, 4, 4, o);
        px(ctx, x + 7, y + 5, 2, 2, p.accent);
        px(ctx, x + 10, y + 5, 1, 2, o);
      } else if (v > 0.33) {
        px(ctx, x + 7, y + 3, 2, 4, "#efe6cf");
        px(ctx, x + 7, y + 2, 2, 1, "#ffcf5a");
      } else if (v > 0.15) {
        px(ctx, x + 4, y + 5, 7, 3, o);
        px(ctx, x + 5, y + 5, 5, 2, p.accent2);
      }
      return;
    }
    case "h": {
      const outdoor = scene.outdoor;
      if (outdoor && scene.floorStyle === "grama") {
        // tronco cortado
        px(ctx, x + 2, y + 6, 12, 9, o);
        px(ctx, x + 3, y + 7, 10, 7, p.wood);
        px(ctx, x + 3, y + 7, 10, 3, shade(p.wood, "#ffffff", 0.3));
        px(ctx, x + 6, y + 8, 4, 1, shade(p.wood, p.outline, 0.3));
        return;
      }
      if (scene.key === "templo") {
        block(ctx, x + 2, y + 5, 12, 9, p.floorAlt, o);
        return;
      }
      // banco com encosto do lado oposto à mesa
      block(ctx, x + 3, y + 6, 10, 7, p.wood, o);
      px(ctx, x + 4, y + 13, 1, 3, o);
      px(ctx, x + 11, y + 13, 1, 3, o);
      const t = (dx: number, dy: number) => "TB".includes(scene.rows[ty + dy]?.[tx + dx] ?? "-");
      if (t(1, 0)) (px(ctx, x + 2, y + 1, 3, 12, o), px(ctx, x + 3, y + 2, 1, 10, p.woodDark));
      else if (t(-1, 0))
        (px(ctx, x + 11, y + 1, 3, 12, o), px(ctx, x + 12, y + 2, 1, 10, p.woodDark));
      else if (t(0, 1)) (px(ctx, x + 3, y + 1, 10, 4, o), px(ctx, x + 4, y + 2, 8, 2, p.woodDark));
      return;
    }
    case "B": {
      const l = scene.rows[ty]?.[tx - 1] === "B";
      const r = scene.rows[ty]?.[tx + 1] === "B";
      px(ctx, x, y, TILE, 15, o);
      px(ctx, x + (l ? 0 : 1), y + 1, TILE - (l ? 0 : 1) - (r ? 0 : 1), 13, p.woodDark);
      px(ctx, x + (l ? 0 : 1), y + 1, TILE - (l ? 0 : 1) - (r ? 0 : 1), 5, p.wood);
      px(
        ctx,
        x + (l ? 0 : 1),
        y + 1,
        TILE - (l ? 0 : 1) - (r ? 0 : 1),
        1,
        shade(p.wood, "#ffffff", 0.3),
      );
      px(ctx, x + 3, y + 8, 10, 1, shade(p.woodDark, p.outline, 0.3)); // painel
      return;
    }
    case "S": {
      if (scene.key === "acampamento") {
        // tenda: tiles vizinhos formam uma tenda só, com telhado em cima e porta na frente
        const isS = (dx: number, dy: number) => scene.rows[ty + dy]?.[tx + dx] === "S";
        const cloth = p.accent;
        const shadeCloth = shade(cloth, o, 0.3);
        const l = !isS(-1, 0);
        const r = !isS(1, 0);
        if (!isS(0, -1)) {
          // telhado: listras de lona e as pontas inclinadas
          px(ctx, x, y + 4, TILE, 12, o);
          px(ctx, x + (l ? 1 : 0), y + 5, TILE - (l ? 1 : 0) - (r ? 1 : 0), 11, cloth);
          for (let i = 2; i < TILE; i += 5) px(ctx, x + i, y + 5, 1, 11, shadeCloth);
          px(ctx, x, y + 4, TILE, 1, shade(cloth, "#ffffff", 0.3));
          return;
        }
        // frente: parede de lona; a porta fica no tile do meio
        px(ctx, x, y, TILE, 13, o);
        px(ctx, x + (l ? 1 : 0), y, TILE - (l ? 1 : 0) - (r ? 1 : 0), 12, shadeCloth);
        if (!l && !r) {
          px(ctx, x + 5, y + 3, 6, 9, o);
          px(ctx, x + 6, y + 4, 4, 8, "#2a1a14");
        }
        return;
      }
      if (scene.key === "ruina-gelada" || scene.key === "templo") {
        block(ctx, x + 2, y + 1, 12, 15, p.wall, o);
        px(ctx, x + 5, y + 4, 6, 4, shade(p.wall, "#ffffff", 0.3));
        if (scene.key === "templo") px(ctx, x + 6, y + 9, 4, 2, p.accent);
        return;
      }
      // estante / máquina / caixa d'água
      block(ctx, x, y + 1, TILE, 15, p.woodDark, o);
      for (let j = 0; j < 3; j++) {
        px(ctx, x + 1, y + 5 + j * 4, 14, 1, o);
        for (let i = 0; i < 4; i++)
          if (hash(tx, ty, i + j * 4) > 0.3)
            px(
              ctx,
              x + 2 + i * 3,
              y + 2 + j * 4,
              2,
              3,
              [p.accent, p.accent2, p.wood][(i + j) % 3]!,
            );
      }
      return;
    }
    case "K": {
      if (scene.floorStyle === "neve" || scene.floorStyle === "grama") {
        // pedra
        px(ctx, x + 2, y + 5, 12, 10, o);
        px(ctx, x + 3, y + 6, 10, 8, p.wall);
        px(ctx, x + 4, y + 6, 5, 3, shade(p.wall, "#ffffff", 0.3));
        if (scene.floorStyle === "neve") px(ctx, x + 3, y + 5, 10, 2, "#ffffff");
        return;
      }
      if (scene.floorStyle === "concreto") {
        block(ctx, x + 1, y + 3, 14, 12, p.wood, o);
        for (let i = 0; i < 3; i++) px(ctx, x + 3, y + 6 + i * 3, 10, 1, p.woodDark);
        return;
      }
      // barril
      block(ctx, x + 2, y + 2, 12, 13, p.wood, o);
      px(ctx, x + 2, y + 5, 12, 1, o);
      px(ctx, x + 2, y + 11, 12, 1, o);
      return;
    }
    case "P": {
      if (scene.key === "templo" || scene.key === "estacao" || scene.key === "ruina-gelada") {
        // coluna
        px(ctx, x + 3, y, 10, TILE, o);
        px(ctx, x + 4, y, 8, TILE, p.wall);
        px(ctx, x + 4, y, 2, TILE, shade(p.wall, "#ffffff", 0.25));
        px(ctx, x + 2, y + 13, 12, 3, p.wallDark);
        if (scene.key === "ruina-gelada") px(ctx, x + 3, y, 10, 3, "#ffffff");
        return;
      }
      if (scene.floorStyle === "grama") {
        // árvore
        px(ctx, x + 6, y + 9, 4, 7, p.woodDark);
        px(ctx, x + 1, y, 14, 12, o);
        px(ctx, x + 2, y + 1, 12, 10, p.wall);
        px(ctx, x + 3, y + 2, 6, 4, shade(p.wall, "#ffffff", 0.2));
        return;
      }
      // vaso com planta / antena
      px(ctx, x + 5, y + 10, 6, 6, o);
      px(ctx, x + 6, y + 11, 4, 4, p.accent2);
      px(ctx, x + 3, y + 2, 10, 9, o);
      px(ctx, x + 4, y + 3, 8, 7, "#3f7a3a");
      px(ctx, x + 5, y + 4, 3, 2, "#5fa050");
      return;
    }
    case "N": {
      if (scene.rows[ty]?.[tx - 1] !== "N") {
        drawWallBehind(ctx, scene, tx, ty, skyColor);
      }
      block(ctx, x + 1, y + 2, 14, 11, p.woodDark, o);
      px(ctx, x + 2, y + 3, 12, 9, shade(p.wood, "#ffffff", 0.15));
      const colors = ["#ffe680", "#ff9ec4", "#9ed4ff", "#b0f0a0"];
      for (let i = 0; i < 3; i++)
        px(ctx, x + 3 + i * 4, y + 4 + (i % 2) * 3, 3, 3, colors[(tx + i) % colors.length]!);
      if (!scene.outdoor || ty <= 1) return;
      px(ctx, x + 7, y + 13, 2, 3, p.woodDark);
      return;
    }
    case "L": {
      if (ty <= 1) drawWall(ctx, scene, tx, ty, skyColor);
      px(ctx, x + 7, y + 6, 2, 9, o);
      px(ctx, x + 5, y + 14, 6, 2, o);
      px(ctx, x + 5, y + 1, 6, 6, o);
      px(ctx, x + 6, y + 2, 4, 4, p.light);
      return;
    }
    case "F": {
      if (ty <= 1) {
        drawWall(ctx, scene, tx, ty, skyColor);
        px(ctx, x + 1, y + 3, 14, 13, o);
        px(ctx, x + 2, y + 4, 12, 11, "#1a1010");
      } else if (scene.key === "templo") {
        block(ctx, x + 3, y + 8, 10, 8, p.wall, o);
      } else {
        px(ctx, x + 2, y + 11, 12, 3, p.woodDark);
        px(ctx, x + 1, y + 12, 14, 1, p.wood);
      }
      return;
    }
    default:
      return;
  }
}

function drawWallBehind(ctx: Ctx, scene: Scene, tx: number, ty: number, skyColor: string) {
  if (ty <= 1) drawWall(ctx, scene, tx, ty, skyColor);
}

const SHADOWED = "ThBSKP";

/** Camada parada da cena (chão, paredes e móveis). Refaça quando mudar cenário ou hora. */
export function drawScene(ctx: Ctx, scene: Scene, time: TimeOfDay, weather: Weather): void {
  const sky = skyOf(time, weather, scene.outdoor);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  const each = (fn: (ch: string, tx: number, ty: number) => void) => {
    for (let ty = 0; ty < MAP_H; ty++)
      for (let tx = 0; tx < MAP_W; tx++) fn(scene.rows[ty]![tx]!, tx, ty);
  };
  // 1. chão e paredes
  each((ch, tx, ty) => {
    if (ch === "#" || ch === "Y" || ch === "R" || ch === "w") {
      drawWall(ctx, scene, tx, ty, ty === 0 ? sky.sky : sky.skyLow);
    } else if (ty <= 1 && !scene.outdoor) drawWall(ctx, scene, tx, ty, sky.skyLow);
    else drawFloor(ctx, scene, tx, ty, isAlt(scene, tx, ty));
  });
  // 2. sombra das paredes no chão
  ctx.fillStyle = scene.palette.outline;
  each((ch, tx, ty) => {
    if (ch === "#" || ch === "Y" || isWallish(scene, tx, ty)) return;
    const x = tx * TILE;
    const y = ty * TILE;
    if (isWallish(scene, tx, ty - 1))
      [0.32, 0.2, 0.1].forEach((a, i) => {
        ctx.globalAlpha = a;
        ctx.fillRect(x, y + i, TILE, 1);
      });
    if (isWallish(scene, tx - 1, ty))
      [0.22, 0.1].forEach((a, i) => {
        ctx.globalAlpha = a;
        ctx.fillRect(x + i, y, 1, TILE);
      });
    if (isWallish(scene, tx + 1, ty))
      [0.22, 0.1].forEach((a, i) => {
        ctx.globalAlpha = a;
        ctx.fillRect(x + 15 - i, y, 1, TILE);
      });
  });
  // 3. sombra dos móveis, um pouco para baixo e para a direita
  ctx.globalAlpha = 0.24;
  each((ch, tx, ty) => {
    if (ty <= 1 || !SHADOWED.includes(ch)) return;
    const x = tx * TILE;
    const y = ty * TILE;
    ctx.fillRect(x + 2, y + 13, 14, 3);
  });
  ctx.globalAlpha = 1;
  // 4. móveis e objetos
  each((ch, tx, ty) => drawObject(ctx, scene, ch, tx, ty, sky.skyLow));
}

/** Fogo tremulando (desenhado a cada quadro por cima da camada parada). */
export function drawFlames(ctx: Ctx, scene: Scene, t: number): void {
  for (const [tx, ty] of lightsOf(scene)) {
    if (scene.rows[ty]![tx] !== "F") continue;
    const x = tx * TILE;
    const y = ty * TILE + (ty <= 1 ? 4 : scene.key === "templo" ? -2 : 0);
    const f = (i: number) => Math.sin(t * 9 + i * 1.7 + tx) * 1.5;
    const colors = ["#ff5a1f", "#ff9a2f", "#ffd86a", "#fff4c0"];
    for (let i = 0; i < 4; i++) {
      const w = 10 - i * 2;
      const h = 10 - i * 2 + Math.round(f(i));
      px(ctx, x + 8 - w / 2 + Math.round(f(i + 2) / 2), y + 12 - h, w, h, colors[i]!);
    }
  }
}

/** Véu da hora do dia e o brilho das luzes. */
export function drawLighting(ctx: Ctx, scene: Scene, time: TimeOfDay, weather: Weather, t: number) {
  const sky = skyOf(time, weather, scene.outdoor);
  if (sky.tintAlpha > 0) {
    ctx.globalAlpha = sky.tintAlpha;
    px(ctx, 0, 0, WIDTH, HEIGHT, sky.tint);
    ctx.globalAlpha = 1;
  }
  // bordas um pouco mais escuras: dá profundidade e puxa o olho para o centro
  const v = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT / 2,
    HEIGHT * 0.45,
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH * 0.62,
  );
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${scene.outdoor ? 0.22 : 0.34})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (sky.glow <= 0) return;
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  for (const [tx, ty] of lightsOf(scene)) {
    const fire = scene.rows[ty]![tx] === "F";
    // fogueira de vários tiles acende uma luz só, a partir do canto de cima à esquerda
    if (fire && (scene.rows[ty]![tx - 1] === "F" || scene.rows[ty - 1]?.[tx] === "F")) continue;
    const wide = fire && scene.rows[ty]![tx + 1] === "F" ? 8 : 0;
    const cx = tx * TILE + 8 + wide;
    const cy = ty * TILE + (ty <= 1 ? 10 : 4) + wide;
    const flick = fire ? 1 + Math.sin(t * 7 + tx) * 0.08 : 1;
    const r = TILE * 3.2 * flick;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, withAlpha(scene.palette.light, 0.3 * sky.glow));
    g.addColorStop(1, withAlpha(scene.palette.light, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = prev;
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

/** Chuva, neve, neblina e relâmpago. Só ao ar livre; dentro, nada cai. */
export function drawWeather(ctx: Ctx, scene: Scene, weather: Weather, t: number): void {
  if (!scene.outdoor || weather === "limpo") return;
  if (weather === "neblina") {
    for (let i = 0; i < 4; i++) {
      const y = ((i * 70 + t * 6) % (HEIGHT + 40)) - 20;
      ctx.globalAlpha = 0.18;
      px(ctx, 0, y, WIDTH, 18, "#d8dde6");
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (weather === "neve") {
    for (let i = 0; i < 70; i++) {
      const sx = hash(i, 1) * WIDTH;
      const sp = 14 + hash(i, 2) * 16;
      const y = (hash(i, 3) * HEIGHT + t * sp) % HEIGHT;
      const x = (sx + Math.sin(t + i) * 6 + WIDTH) % WIDTH;
      px(
        ctx,
        Math.round(x),
        Math.round(y),
        hash(i, 4) > 0.7 ? 2 : 1,
        hash(i, 4) > 0.7 ? 2 : 1,
        "#ffffff",
      );
    }
    return;
  }
  // chuva e tempestade
  const n = weather === "tempestade" ? 120 : 70;
  ctx.fillStyle = "rgba(170,200,255,0.55)";
  for (let i = 0; i < n; i++) {
    const sp = 180 + hash(i, 5) * 80;
    const x = (hash(i, 6) * (WIDTH + 40) - t * 30) % (WIDTH + 40);
    const y = (hash(i, 7) * HEIGHT + t * sp) % HEIGHT;
    const xx = Math.round(x < 0 ? x + WIDTH + 40 : x);
    ctx.fillRect(xx, Math.round(y), 1, 4);
  }
  if (weather === "tempestade") {
    const cycle = t % 7;
    if (cycle < 0.08 || (cycle > 0.16 && cycle < 0.22)) {
      ctx.globalAlpha = 0.5;
      px(ctx, 0, 0, WIDTH, HEIGHT, "#e8f0ff");
      ctx.globalAlpha = 1;
    }
  }
}

/** Converte um quadro de sprite em imagem (faça uma vez por avatar e guarde). */
export function frameToCanvas(frame: Frame, make: (w: number, h: number) => HTMLCanvasElement) {
  const canvas = make(SPRITE_W, SPRITE_H);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  frame.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c) px(ctx, x, y, 1, 1, c);
    }),
  );
  return canvas;
}

/** Sombra oval sob os pés. */
export function drawShadow(ctx: Ctx, x: number, y: number): void {
  ctx.globalAlpha = 0.28;
  px(ctx, Math.round(x) - 5, Math.round(y) - 1, 10, 3, "#000000");
  px(ctx, Math.round(x) - 6, Math.round(y), 12, 1, "#000000");
  ctx.globalAlpha = 1;
}
