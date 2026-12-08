import { z } from "zod";

/**
 * Aparência do personagem: escolhas de estilo, cores e uma descrição livre.
 * O retrato é desenhado a partir disto (veja `portrait.ts`); nada aqui é imagem enviada.
 */

interface Option<K extends string> {
  readonly key: K;
  readonly label: string;
}

const options = <const K extends string>(list: readonly Option<K>[]) => list;

export const HAIR_STYLES = options([
  { key: "curto", label: "Curto" },
  { key: "longo", label: "Longo" },
  { key: "coque", label: "Coque" },
  { key: "moicano", label: "Moicano" },
  { key: "careca", label: "Careca" },
]);

export const BEARD_STYLES = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "bigode", label: "Bigode" },
  { key: "cavanhaque", label: "Cavanhaque" },
  { key: "cheia", label: "Cheia" },
]);

export const EYE_STYLES = options([
  { key: "redondos", label: "Redondos" },
  { key: "severos", label: "Severos" },
  { key: "sonolentos", label: "Sonolentos" },
  { key: "brilhantes", label: "Brilhantes" },
]);

export const MOUTH_STYLES = options([
  { key: "neutra", label: "Neutra" },
  { key: "sorriso", label: "Sorriso" },
  { key: "firme", label: "Firme" },
]);

export const MARKS = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "cicatriz", label: "Cicatriz" },
  { key: "sardas", label: "Sardas" },
  { key: "marcas-de-energia", label: "Marcas de energia" },
]);

export const OUTFITS = options([
  { key: "tunica", label: "Túnica" },
  { key: "manto", label: "Manto" },
  { key: "casaco", label: "Casaco" },
  { key: "armadura", label: "Armadura" },
]);

export const ACCESSORIES = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "capuz", label: "Capuz" },
  { key: "diadema", label: "Diadema" },
  { key: "tapa-olho", label: "Tapa-olho" },
  { key: "cachecol", label: "Cachecol" },
]);

export const BACKGROUNDS = options([
  { key: "aura", label: "Aura" },
  { key: "liso", label: "Liso" },
  { key: "nenhum", label: "Transparente" },
]);

export interface Swatch {
  readonly hex: string;
  readonly label: string;
}

export const SKIN_TONES: readonly Swatch[] = [
  { hex: "#f6d7c3", label: "Porcelana" },
  { hex: "#eac0a0", label: "Clara" },
  { hex: "#d9a47f", label: "Areia" },
  { hex: "#c08660", label: "Oliva" },
  { hex: "#9c6544", label: "Canela" },
  { hex: "#7a4a32", label: "Castanha" },
  { hex: "#5a3424", label: "Ébano" },
  { hex: "#c9b8d8", label: "Lívida" },
];

export const HAIR_COLORS: readonly Swatch[] = [
  { hex: "#1f1a24", label: "Preto" },
  { hex: "#4a2f22", label: "Castanho escuro" },
  { hex: "#7a4a2a", label: "Castanho" },
  { hex: "#b4492a", label: "Ruivo" },
  { hex: "#d9b45a", label: "Loiro" },
  { hex: "#e8e0c8", label: "Platinado" },
  { hex: "#9a98a0", label: "Grisalho" },
  { hex: "#3d5ad1", label: "Azul" },
  { hex: "#7b4bd6", label: "Violeta" },
  { hex: "#3f8f5a", label: "Verde" },
];

export const EYE_COLORS: readonly Swatch[] = [
  { hex: "#5a3a22", label: "Castanho" },
  { hex: "#b07a2a", label: "Mel" },
  { hex: "#3f8f4a", label: "Verde" },
  { hex: "#3d7ad1", label: "Azul" },
  { hex: "#8a94a0", label: "Cinza" },
  { hex: "#8a5ad6", label: "Violeta" },
  { hex: "#e0a030", label: "Âmbar" },
  { hex: "#c0303a", label: "Vermelho" },
];

export const OUTFIT_COLORS: readonly Swatch[] = [
  { hex: "#3a3f6b", label: "Índigo" },
  { hex: "#6b2f3a", label: "Vinho" },
  { hex: "#2f5a3f", label: "Musgo" },
  { hex: "#5a4a3a", label: "Couro" },
  { hex: "#2a2a32", label: "Carvão" },
  { hex: "#c9c2b0", label: "Linho" },
  { hex: "#3a5f7a", label: "Aço azulado" },
  { hex: "#7a5a2a", label: "Ocre" },
];

export const ACCENT_COLORS: readonly Swatch[] = [
  { hex: "#e0b84a", label: "Ouro" },
  { hex: "#c8ccd4", label: "Prata" },
  { hex: "#b07a3a", label: "Bronze" },
  { hex: "#c06a4a", label: "Cobre" },
  { hex: "#3a3346", label: "Obsidiana" },
];

export const BACKGROUND_COLORS: readonly Swatch[] = [
  { hex: "#141021", label: "Breu" },
  { hex: "#1d1733", label: "Noite" },
  { hex: "#2a1f1a", label: "Taverna" },
  { hex: "#10202a", label: "Abismo" },
  { hex: "#2a1020", label: "Sangue" },
];

/** Brilho padrão, usado quando o personagem ainda não tem afinidade. */
export const DEFAULT_GLOW = "#9a48ec";

const keys = <K extends string>(list: readonly Option<K>[]) =>
  list.map((o) => o.key) as [K, ...K[]];

const hex = (fallback: string) =>
  z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .transform((v) => v.toLowerCase())
    .catch(fallback);

const choice = <K extends string>(list: readonly Option<K>[]) =>
  z.enum(keys(list)).catch(list[0]!.key);

const text = (max: number) => z.string().trim().max(max).catch("");

/**
 * Cada campo cai no padrão se vier inválido: uma ficha antiga ou um valor estranho
 * nunca impede a ficha de abrir nem de ser salva.
 */
export const appearanceSchema = z.object({
  hair: choice(HAIR_STYLES).default("curto"),
  hairColor: hex(HAIR_COLORS[1]!.hex).default(HAIR_COLORS[1]!.hex),
  beard: choice(BEARD_STYLES).default("nenhuma"),
  eyes: choice(EYE_STYLES).default("redondos"),
  eyeColor: hex(EYE_COLORS[0]!.hex).default(EYE_COLORS[0]!.hex),
  mouth: choice(MOUTH_STYLES).default("neutra"),
  marks: choice(MARKS).default("nenhuma"),
  skin: hex(SKIN_TONES[2]!.hex).default(SKIN_TONES[2]!.hex),
  outfit: choice(OUTFITS).default("tunica"),
  outfitColor: hex(OUTFIT_COLORS[0]!.hex).default(OUTFIT_COLORS[0]!.hex),
  accentColor: hex(ACCENT_COLORS[0]!.hex).default(ACCENT_COLORS[0]!.hex),
  accessory: choice(ACCESSORIES).default("nenhum"),
  background: choice(BACKGROUNDS).default("aura"),
  backgroundColor: hex(BACKGROUND_COLORS[0]!.hex).default(BACKGROUND_COLORS[0]!.hex),
  glow: hex(DEFAULT_GLOW).default(DEFAULT_GLOW),
  age: text(40).default(""),
  height: text(40).default(""),
  build: text(40).default(""),
  features: text(600).default(""),
});

export type Appearance = z.output<typeof appearanceSchema>;
export type HairStyle = Appearance["hair"];
export type BeardStyle = Appearance["beard"];
export type EyeStyle = Appearance["eyes"];
export type MouthStyle = Appearance["mouth"];
export type MarkStyle = Appearance["marks"];
export type Outfit = Appearance["outfit"];
export type Accessory = Appearance["accessory"];
export type Background = Appearance["background"];

export const DEFAULT_APPEARANCE: Appearance = appearanceSchema.parse({});

/** Lê o que veio do banco ou do formulário; qualquer coisa inválida vira o padrão. */
export function parseAppearance(value: unknown): Appearance {
  const parsed = appearanceSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_APPEARANCE;
}

/** Gerador pseudoaleatório pequeno (mulberry32): mesma semente, mesmo sorteio. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sorteia o visual, mantendo a descrição escrita e o brilho (que vem da energia).
 * Barba, marcas e acessório aparecem com menos frequência para o resultado não ficar carregado.
 */
export function randomAppearance(seed: number, keep: Appearance = DEFAULT_APPEARANCE): Appearance {
  const next = random(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;
  const rare = <K extends string>(list: readonly Option<K>[], chance: number): K =>
    next() < chance ? pick(list.slice(1)).key : list[0]!.key;
  return {
    ...keep,
    hair: pick(HAIR_STYLES).key,
    hairColor: pick(HAIR_COLORS).hex,
    beard: rare(BEARD_STYLES, 0.35),
    eyes: pick(EYE_STYLES).key,
    eyeColor: pick(EYE_COLORS).hex,
    mouth: pick(MOUTH_STYLES).key,
    marks: rare(MARKS, 0.4),
    skin: pick(SKIN_TONES).hex,
    outfit: pick(OUTFITS).key,
    outfitColor: pick(OUTFIT_COLORS).hex,
    accentColor: pick(ACCENT_COLORS).hex,
    accessory: rare(ACCESSORIES, 0.45),
  };
}
