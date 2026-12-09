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

function drawFloor(ctx: Ctx, scene: Scene, tx: number, ty: number, alt: boolean) {
  const p = scene.palette;
  const x = tx * TILE;
  const y = ty * TILE;
  const base = alt ? p.floorAlt : p.floor;
  px(ctx, x, y, TILE, TILE, base);
  const dark = shade(base, p.outline, 0.2);
  const light = shade(base, "#ffffff", 0.12);
  if (alt) {
    // tapete, caminho, grade: borda e trama
    if (scene.floorStyle === "concreto") {
      for (let i = 0; i < TILE; i += 4) px(ctx, x + i, y, 1, TILE, dark);
      for (let j = 0; j < TILE; j += 4) px(ctx, x, y + j, TILE, 1, dark);
    } else {
      for (let i = 0; i < 6; i++) {
        const h = hash(tx, ty, i + 9);
        px(
          ctx,
          x + Math.floor(h * 14) + 1,
          y + Math.floor(hash(ty, tx, i) * 14) + 1,
          2,
          1,
          i % 2 ? dark : light,
        );
      }
    }
    return;
  }
  switch (scene.floorStyle) {
    case "tabuas": {
      const off = (ty % 2) * 8;
      for (let j = 0; j < TILE; j += 4) px(ctx, x, y + j + 3, TILE, 1, dark);
      px(ctx, x + ((off + 5) % TILE), y, 1, 4, dark);
      px(ctx, x + ((off + 11) % TILE), y + 4, 1, 4, dark);
      px(ctx, x + ((off + 3) % TILE), y + 8, 1, 4, dark);
      px(ctx, x + ((off + 13) % TILE), y + 12, 1, 4, dark);
      if (hash(tx, ty) > 0.7) px(ctx, x + 6, y + 6, 2, 1, light);
      break;
    }
    case "pedra": {
      px(ctx, x, y + 15, TILE, 1, dark);
      px(ctx, x + 15, y, 1, TILE, dark);
      px(ctx, x + (ty % 2 ? 7 : 0), y + 7, 1, 8, dark);
      px(ctx, x, y + 7, TILE, 1, dark);
      if (hash(tx, ty) > 0.6) px(ctx, x + 3, y + 3, 2, 2, light);
      break;
    }
    case "grama": {
      for (let i = 0; i < 5; i++) {
        const gx = Math.floor(hash(tx, ty, i) * 15);
        const gy = Math.floor(hash(ty, tx, i + 3) * 14);
        px(ctx, x + gx, y + gy, 1, 2, i % 2 ? dark : light);
      }
      if (hash(tx, ty, 7) > 0.85) {
        px(ctx, x + 7, y + 7, 2, 2, scene.palette.accent);
      }
      break;
    }
    case "concreto": {
      px(ctx, x, y, TILE, 1, light);
      px(ctx, x, y, 1, TILE, light);
      if (hash(tx, ty) > 0.65) px(ctx, x + 4, y + 9, 5, 1, dark);
      break;
    }
    case "neve": {
      for (let i = 0; i < 4; i++) {
        const sx = Math.floor(hash(tx, ty, i) * 15);
        const sy = Math.floor(hash(ty, tx, i + 5) * 15);
        px(ctx, x + sx, y + sy, 1, 1, i % 2 ? dark : "#ffffff");
      }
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
  // parede de cima: face com rodapé; bordas laterais e de baixo: faixa escura
  if (isTop) {
    px(ctx, x, y, TILE, TILE, ty === 0 ? p.wallDark : p.wall);
    if (ty === 1) {
      px(ctx, x, y + 13, TILE, 3, p.wallDark);
      if (scene.floorStyle === "pedra")
        px(ctx, x + (tx % 2 ? 0 : 8), y + 5, 8, 1, shade(p.wall, p.outline, 0.2));
      else px(ctx, x + 3, y, 1, 13, shade(p.wall, p.outline, 0.15));
    }
  } else {
    px(ctx, x, y, TILE, TILE, p.wallDark);
    px(ctx, x, y, TILE, 1, shade(p.wallDark, p.outline, 0.4));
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
    case "T":
      block(ctx, x, y + 2, TILE, 11, p.wood, o);
      px(ctx, x + 2, y + 13, 2, 3, p.woodDark);
      px(ctx, x + 12, y + 13, 2, 3, p.woodDark);
      if (hash(tx, ty) > 0.4) {
        px(ctx, x + 6, y + 4, 4, 3, p.accent);
        px(ctx, x + 7, y + 4, 2, 1, shade(p.accent, "#ffffff", 0.5));
      }
      return;
    case "h": {
      const outdoor = scene.outdoor;
      if (outdoor && scene.floorStyle === "grama") {
        // tronco
        block(ctx, x + 2, y + 6, 12, 8, p.wood, o);
        px(ctx, x + 3, y + 7, 3, 3, shade(p.wood, "#ffffff", 0.25));
      } else if (scene.key === "templo") {
        block(ctx, x + 2, y + 5, 12, 9, p.floorAlt, o);
      } else {
        block(ctx, x + 3, y + 6, 10, 7, p.wood, o);
        px(ctx, x + 4, y + 13, 1, 3, p.woodDark);
        px(ctx, x + 11, y + 13, 1, 3, p.woodDark);
      }
      return;
    }
    case "B":
      block(ctx, x, y, TILE, 15, p.woodDark, o);
      px(ctx, x + 1, y + 1, 14, 4, p.wood);
      px(ctx, x + 1, y + 1, 14, 1, shade(p.wood, "#ffffff", 0.25));
      return;
    case "S": {
      if (scene.key === "acampamento") {
        // tenda
        for (let i = 0; i < 8; i++)
          px(ctx, x + 7 - i, y + 2 + i * 1.6, 2 + i * 2, 2, i < 1 ? o : p.accent);
        px(ctx, x + 6, y + 9, 4, 7, shade(p.accent, o, 0.5));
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

/** Camada parada da cena (chão, paredes e móveis). Refaça quando mudar cenário ou hora. */
export function drawScene(ctx: Ctx, scene: Scene, time: TimeOfDay, weather: Weather): void {
  const sky = skyOf(time, weather, scene.outdoor);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++) {
      const ch = scene.rows[ty]![tx]!;
      const under = ch === ":" ? true : false;
      if (ch === "#" || ch === "Y" || ch === "R" || ch === "w") {
        drawWall(ctx, scene, tx, ty, ty === 0 ? sky.sky : sky.skyLow);
        continue;
      }
      if (ty <= 1 && !scene.outdoor) drawWall(ctx, scene, tx, ty, sky.skyLow);
      else drawFloor(ctx, scene, tx, ty, under);
      drawObject(ctx, scene, ch, tx, ty, sky.skyLow);
    }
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
  if (sky.glow <= 0) return;
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  for (const [tx, ty] of lightsOf(scene)) {
    const cx = tx * TILE + 8;
    const cy = ty * TILE + (ty <= 1 ? 10 : 4);
    const flick = scene.rows[ty]![tx] === "F" ? 1 + Math.sin(t * 7 + tx) * 0.08 : 1;
    const r = TILE * 3.2 * flick;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, withAlpha(scene.palette.light, 0.45 * sky.glow));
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
