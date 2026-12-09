import {
  DEFAULT_LOOK,
  isSceneKey,
  isTimeOfDay,
  isWeather,
  type AvatarLook,
  type Direction,
  type HairShape,
  type Headwear,
  type SceneKey,
  type TimeOfDay,
  type Weather,
} from "@arcano/lobby";
import { parseDice } from "@arcano/rules";
import { z } from "zod";
import type { Appearance } from "../appearance/model";

// ---------------------------------------------------------------------------
// Estado da sala
// ---------------------------------------------------------------------------

export interface LobbyState {
  readonly scene: SceneKey;
  readonly time: TimeOfDay;
  readonly weather: Weather;
}

export const DEFAULT_LOBBY: LobbyState = { scene: "taverna", time: "entardecer", weather: "limpo" };

/** Lê uma linha do banco (ou nada) como estado válido; valores desconhecidos voltam ao padrão. */
export function lobbyFromRow(
  row: { scene?: unknown; time_of_day?: unknown; weather?: unknown } | null,
): LobbyState {
  if (!row) return DEFAULT_LOBBY;
  return {
    scene: isSceneKey(row.scene) ? row.scene : DEFAULT_LOBBY.scene,
    time: isTimeOfDay(row.time_of_day) ? row.time_of_day : DEFAULT_LOBBY.time,
    weather: isWeather(row.weather) ? row.weather : DEFAULT_LOBBY.weather,
  };
}

// ---------------------------------------------------------------------------
// Avatar a partir da aparência do personagem
// ---------------------------------------------------------------------------

const HAIR: Record<string, HairShape> = {
  careca: "nenhum",
  raspado: "raspado",
  moicano: "moicano",
  "black-power": "volume",
  cacheado: "volume",
  "crespo-curto": "volume",
  ondulado: "volume",
  longo: "longo",
  "longo-ondulado": "longo",
  "meio-preso": "longo",
  dreads: "longo",
  tranca: "tranca",
  trancas: "tranca",
  "maria-chiquinha": "chiquinha",
  "rabo-de-cavalo": "rabo",
  "rabo-alto": "rabo",
  coque: "coque",
  "coques-duplos": "coque",
};

const HEADWEAR: Record<string, Headwear> = {
  capuz: "capuz",
  diadema: "tiara",
  tiara: "tiara",
  coroa: "coroa",
  "coroa-de-flores": "flor",
  flor: "flor",
  laco: "flor",
  bandana: "faixa",
  "chapeu-de-bruxa": "bruxa",
  chapeu: "chapeu",
  elmo: "elmo",
};

const WING_COLORS: Record<string, string> = {
  penas: "#e8e2d6",
  morcego: "#3a2a3e",
};

/** Resume a aparência detalhada (o retrato) no boneco pequeno da sala. */
export function lookFromAppearance(a: Appearance): AvatarLook {
  const long = a.outer === "manto" || a.outer === "sobretudo" || a.outer === "capa-lateral";
  return {
    skin: a.skin,
    hair: a.hairColor,
    hairShape: HAIR[a.hair] ?? "curto",
    bangs: a.bangs === "reta" || a.bangs === "cortina" || a.bangs === "repicada",
    beard:
      a.beard === "cheia" || a.beard === "longa"
        ? "cheia"
        : a.beard === "nenhuma"
          ? "nenhuma"
          : "curta",
    eyes: a.eyeGlow ? a.eyeColor : "#1e1a2a",
    top: a.topColor,
    outer: a.outer === "nenhum" ? null : a.outerColor,
    cape: long,
    dress: a.top === "vestido" || a.top === "kimono" || a.top === "sacerdotal",
    armor: a.top === "armadura" || a.top === "malha" || a.shoulders === "pesadas",
    bust: a.bust === "medio" || a.bust === "grande",
    build: a.body === "esguio" ? "esguio" : a.body === "largo" ? "largo" : "medio",
    extra: a.horns !== "nenhum" ? "chifres" : a.animalEars !== "nenhuma" ? "orelhas" : "nenhum",
    extraColor: a.hornColor,
    pointyEars: a.ears !== "humanas",
    wings: a.wings === "nenhuma" ? null : (WING_COLORS[a.wings] ?? a.glow),
    headwear: HEADWEAR[a.headwear] ?? "nenhum",
    accent: a.accentColor,
  };
}

// ---------------------------------------------------------------------------
// O que chega pelo canal: nunca confie, sempre valide
// ---------------------------------------------------------------------------

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const lookSchema: z.ZodType<AvatarLook> = z.object({
  skin: hex,
  hair: hex,
  hairShape: z.enum([
    "nenhum",
    "raspado",
    "curto",
    "volume",
    "longo",
    "rabo",
    "coque",
    "tranca",
    "chiquinha",
    "moicano",
  ]),
  // campos novos têm padrão, para quem ainda está numa versão antiga da página
  bangs: z.boolean().default(false),
  beard: z.enum(["nenhuma", "curta", "cheia"]).default("nenhuma"),
  eyes: hex,
  top: hex,
  outer: hex.nullable(),
  cape: z.boolean().default(false),
  dress: z.boolean().default(false),
  armor: z.boolean().default(false),
  bust: z.boolean().default(false),
  build: z.enum(["esguio", "medio", "largo"]),
  extra: z.enum(["nenhum", "chifres", "orelhas"]),
  extraColor: hex,
  pointyEars: z.boolean().default(false),
  wings: hex.nullable().default(null),
  headwear: z
    .enum(["nenhum", "capuz", "bruxa", "coroa", "tiara", "elmo", "chapeu", "flor", "faixa"])
    .default("nenhum"),
  accent: hex.default("#d4a94a"),
}) as unknown as z.ZodType<AvatarLook>;

const DIRS = ["baixo", "cima", "esquerda", "direita"] as const satisfies readonly Direction[];
const coord = z.number().finite().min(0).max(1000);

/** Quem está na sala (Presence). */
export interface Visitor {
  readonly userId: string;
  readonly name: string;
  readonly character: string | null;
  readonly gm: boolean;
  readonly look: AvatarLook;
}

const visitorSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1).max(60),
  character: z.string().max(80).nullable(),
  gm: z.boolean(),
  look: lookSchema,
});

export function parseVisitor(raw: unknown): Visitor | null {
  const r = visitorSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Posição de alguém (Broadcast, várias vezes por segundo). */
export interface Position {
  readonly userId: string;
  readonly x: number;
  readonly y: number;
  readonly dir: Direction;
  readonly moving: boolean;
  readonly sitting: boolean;
}

const positionSchema = z.object({
  userId: z.string().uuid(),
  x: coord,
  y: coord,
  dir: z.enum(DIRS),
  moving: z.boolean(),
  sitting: z.boolean(),
});

export function parsePosition(raw: unknown): Position | null {
  const r = positionSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export const EMOTES = [
  { key: "oi", label: "Acenar", glyph: "👋" },
  { key: "coracao", label: "Coração", glyph: "❤️" },
  { key: "risada", label: "Risada", glyph: "😂" },
  { key: "surpresa", label: "Surpresa", glyph: "❗" },
  { key: "duvida", label: "Dúvida", glyph: "❓" },
  { key: "musica", label: "Música", glyph: "🎵" },
  { key: "sono", label: "Sono", glyph: "💤" },
  { key: "brinde", label: "Brinde", glyph: "🍻" },
] as const;
export type EmoteKey = (typeof EMOTES)[number]["key"];

export function parseEmote(raw: unknown): { userId: string; emote: EmoteKey } | null {
  const r = z
    .object({
      userId: z.string().uuid(),
      emote: z.enum(EMOTES.map((e) => e.key) as [EmoteKey, ...EmoteKey[]]),
    })
    .safeParse(raw);
  return r.success ? r.data : null;
}

export const glyphOf = (key: EmoteKey) => EMOTES.find((e) => e.key === key)?.glyph ?? "";

// ---------------------------------------------------------------------------
// Mural e dados
// ---------------------------------------------------------------------------

export const NOTE_COLORS = [
  { key: "amarelo", label: "Amarelo", bg: "#fde68a" },
  { key: "rosa", label: "Rosa", bg: "#fbcfe8" },
  { key: "azul", label: "Azul", bg: "#bfdbfe" },
  { key: "verde", label: "Verde", bg: "#bbf7d0" },
  { key: "lilas", label: "Lilás", bg: "#ddd6fe" },
] as const;
export type NoteColor = (typeof NOTE_COLORS)[number]["key"];
export const MAX_NOTE = 280;
export const MAX_NOTES = 40;

export interface LobbyNote {
  readonly id: string;
  readonly authorId: string;
  readonly body: string;
  readonly color: NoteColor;
  readonly createdAt: string;
}

export const noteSchema = z.object({
  body: z
    .string()
    .transform((s) => s.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().min(1, "Escreva o bilhete.").max(MAX_NOTE, `Até ${MAX_NOTE} caracteres.`)),
  color: z.enum(NOTE_COLORS.map((c) => c.key) as [NoteColor, ...NoteColor[]]).catch("amarelo"),
});

export const noteBg = (color: string) =>
  NOTE_COLORS.find((c) => c.key === color)?.bg ?? NOTE_COLORS[0].bg;

export interface LobbyRoll {
  readonly id: string;
  readonly authorId: string;
  readonly expression: string;
  readonly dice: readonly { sides: number; value: number }[];
  readonly total: number;
  readonly createdAt: string;
}

export const QUICK_DICE = ["1d4", "1d6", "1d8", "1d10", "1d12", "1d20", "1d100"] as const;
export const MAX_DICE_IN_TRAY = 40;

/** Confere uma expressão antes de rolar: formato válido e no máximo 40 dados. */
export function checkExpression(
  raw: string,
): { ok: true; source: string } | { ok: false; error: string } {
  const source = raw.replace(/\s+/g, "").toLowerCase();
  if (!source) return { ok: false, error: "Escreva os dados, como 1d20+3." };
  if (source.length > 60) return { ok: false, error: "Expressão longa demais." };
  try {
    const expr = parseDice(source);
    if (expr.dice.length === 0)
      return { ok: false, error: "Inclua pelo menos um dado, como 1d20." };
    const count = expr.dice.reduce((n, d) => n + d.count, 0);
    if (count > MAX_DICE_IN_TRAY)
      return { ok: false, error: `No máximo ${MAX_DICE_IN_TRAY} dados.` };
    return { ok: true, source };
  } catch {
    return { ok: false, error: "Não entendi. Use algo como 2d6+1 ou 1d20." };
  }
}

/** Junta itens novos aos da tela, sem repetir, mais recentes primeiro, até `limit`. */
export function mergeRecent<T extends { id: string; createdAt: string }>(
  current: readonly T[],
  incoming: readonly T[],
  limit: number,
): T[] {
  const byId = new Map(current.map((x) => [x.id, x]));
  for (const x of incoming) byId.set(x.id, x);
  return [...byId.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, limit);
}

/** Avatar padrão para quem ainda não tem personagem na mesa. */
export const PLAIN_LOOK = DEFAULT_LOOK;
