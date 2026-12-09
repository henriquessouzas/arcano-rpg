import { z } from "zod";

/**
 * Aparência do personagem: escolhas de estilo, cores e uma descrição livre.
 * O retrato é desenhado a partir disto (veja `render.ts`); nada aqui é imagem enviada.
 *
 * Nenhuma opção é "de homem" ou "de mulher": qualquer personagem usa qualquer peça.
 */

export interface Option<K extends string> {
  readonly key: K;
  readonly label: string;
}

const options = <const K extends string>(list: readonly Option<K>[]) => list;

// ---------------------------------------------------------------------------
// Corpo

export const BODY_TYPES = options([
  { key: "esguio", label: "Esguio" },
  { key: "medio", label: "Médio" },
  { key: "atletico", label: "Atlético" },
  { key: "largo", label: "Largo" },
]);

export const BUSTS = options([
  { key: "nenhum", label: "Reto" },
  { key: "pequeno", label: "Pequeno" },
  { key: "medio", label: "Médio" },
  { key: "grande", label: "Grande" },
]);

export const FACE_SHAPES = options([
  { key: "oval", label: "Oval" },
  { key: "redondo", label: "Redondo" },
  { key: "coracao", label: "Coração" },
  { key: "fino", label: "Fino" },
  { key: "quadrado", label: "Quadrado" },
  { key: "longo", label: "Longo" },
]);

export const EARS = options([
  { key: "humanas", label: "Humanas" },
  { key: "pontudas", label: "Pontudas" },
  { key: "longas", label: "Élficas" },
]);

export const HORNS = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "curtos", label: "Curtos" },
  { key: "carneiro", label: "Carneiro" },
  { key: "demonio", label: "Demônio" },
  { key: "galhada", label: "Galhada" },
]);

export const ANIMAL_EARS = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "gato", label: "Gato" },
  { key: "lobo", label: "Lobo" },
  { key: "coelho", label: "Coelho" },
]);

export const WINGS = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "penas", label: "Penas" },
  { key: "morcego", label: "Morcego" },
  { key: "energia", label: "Energia" },
]);

// ---------------------------------------------------------------------------
// Rosto

export const EYE_STYLES = options([
  { key: "amendoados", label: "Amendoados" },
  { key: "redondos", label: "Redondos" },
  { key: "grandes", label: "Grandes" },
  { key: "felinos", label: "Felinos" },
  { key: "sonolentos", label: "Sonolentos" },
  { key: "severos", label: "Severos" },
]);

export const LASHES = options([
  { key: "nenhum", label: "Discretos" },
  { key: "longos", label: "Longos" },
  { key: "volumosos", label: "Volumosos" },
]);

export const BROWS = options([
  { key: "finas", label: "Finas" },
  { key: "arqueadas", label: "Arqueadas" },
  { key: "retas", label: "Retas" },
  { key: "grossas", label: "Grossas" },
  { key: "bravas", label: "Bravas" },
]);

export const NOSES = options([
  { key: "pequeno", label: "Pequeno" },
  { key: "reto", label: "Reto" },
  { key: "arrebitado", label: "Arrebitado" },
  { key: "largo", label: "Largo" },
]);

export const MOUTH_STYLES = options([
  { key: "neutra", label: "Neutra" },
  { key: "sorriso", label: "Sorriso" },
  { key: "sorriso-de-lado", label: "De lado" },
  { key: "firme", label: "Firme" },
  { key: "aberta", label: "Rindo" },
  { key: "beicinho", label: "Beicinho" },
]);

export const LIPS = options([
  { key: "finos", label: "Finos" },
  { key: "medios", label: "Médios" },
  { key: "cheios", label: "Cheios" },
]);

export const MARKS = options([
  { key: "sardas", label: "Sardas" },
  { key: "pinta", label: "Pinta" },
  { key: "cicatriz", label: "Cicatriz" },
  { key: "cicatriz-olho", label: "Cicatriz no olho" },
  { key: "marcas-de-energia", label: "Marcas de energia" },
  { key: "tatuagem", label: "Tatuagem" },
  { key: "escamas", label: "Escamas" },
  { key: "olheiras", label: "Olheiras" },
]);

export const EYELINERS = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "fino", label: "Fino" },
  { key: "gatinho", label: "Gatinho" },
]);

// ---------------------------------------------------------------------------
// Cabelo

export const HAIR_STYLES = options([
  { key: "careca", label: "Careca" },
  { key: "raspado", label: "Raspado" },
  { key: "curto", label: "Curto" },
  { key: "undercut", label: "Undercut" },
  { key: "topete", label: "Topete" },
  { key: "moicano", label: "Moicano" },
  { key: "pixie", label: "Pixie" },
  { key: "crespo-curto", label: "Crespo curto" },
  { key: "chanel", label: "Chanel" },
  { key: "ondulado", label: "Ondulado" },
  { key: "cacheado", label: "Cacheado" },
  { key: "black-power", label: "Black power" },
  { key: "longo", label: "Longo liso" },
  { key: "longo-ondulado", label: "Longo ondulado" },
  { key: "meio-preso", label: "Meio preso" },
  { key: "rabo-de-cavalo", label: "Rabo de cavalo" },
  { key: "rabo-alto", label: "Rabo alto" },
  { key: "maria-chiquinha", label: "Maria-chiquinha" },
  { key: "coque", label: "Coque alto" },
  { key: "coques-duplos", label: "Dois coques" },
  { key: "tranca", label: "Trança lateral" },
  { key: "trancas", label: "Duas tranças" },
  { key: "dreads", label: "Dreads" },
]);

export const BANGS = options([
  { key: "nenhuma", label: "Sem franja" },
  { key: "reta", label: "Reta" },
  { key: "lateral", label: "Lateral" },
  { key: "cortina", label: "Cortina" },
  { key: "repicada", label: "Repicada" },
]);

export const BEARD_STYLES = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "por-fazer", label: "Por fazer" },
  { key: "bigode", label: "Bigode" },
  { key: "cavanhaque", label: "Cavanhaque" },
  { key: "curta", label: "Curta" },
  { key: "cheia", label: "Cheia" },
  { key: "longa", label: "Longa" },
]);

// ---------------------------------------------------------------------------
// Roupas e acessórios

export const TOPS = options([
  { key: "tunica", label: "Túnica" },
  { key: "camisa", label: "Camisa" },
  { key: "gola-alta", label: "Gola alta" },
  { key: "decote-v", label: "Decote V" },
  { key: "ombro-a-ombro", label: "Ombro a ombro" },
  { key: "regata", label: "Regata" },
  { key: "corset", label: "Corset" },
  { key: "vestido", label: "Vestido" },
  { key: "kimono", label: "Kimono" },
  { key: "sacerdotal", label: "Sacerdotal" },
  { key: "colete", label: "Colete de couro" },
  { key: "malha", label: "Cota de malha" },
  { key: "armadura", label: "Armadura" },
]);

export const OUTERS = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "manto", label: "Manto" },
  { key: "casaco", label: "Casaco" },
  { key: "sobretudo", label: "Sobretudo" },
  { key: "jaqueta", label: "Jaqueta" },
  { key: "capa-lateral", label: "Capa de um ombro" },
  { key: "estola", label: "Estola" },
]);

export const SHOULDERS = options([
  { key: "nenhuma", label: "Nenhuma" },
  { key: "leves", label: "Ombreiras" },
  { key: "pesadas", label: "Ombreiras pesadas" },
  { key: "pelo", label: "Gola de pelo" },
]);

export const HEADWEAR = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "capuz", label: "Capuz" },
  { key: "diadema", label: "Diadema" },
  { key: "tiara", label: "Tiara" },
  { key: "coroa", label: "Coroa" },
  { key: "coroa-de-flores", label: "Coroa de flores" },
  { key: "flor", label: "Flor no cabelo" },
  { key: "laco", label: "Laço" },
  { key: "bandana", label: "Bandana" },
  { key: "chapeu-de-bruxa", label: "Chapéu de bruxa" },
  { key: "chapeu", label: "Chapéu de aba" },
  { key: "elmo", label: "Elmo aberto" },
]);

export const FACE_ACCESSORIES = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "tapa-olho", label: "Tapa-olho" },
  { key: "oculos", label: "Óculos" },
  { key: "monoculo", label: "Monóculo" },
  { key: "mascara", label: "Máscara" },
  { key: "veu", label: "Véu" },
]);

export const NECKWEAR = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "colar", label: "Colar" },
  { key: "gargantilha", label: "Gargantilha" },
  { key: "amuleto", label: "Amuleto" },
  { key: "cachecol", label: "Cachecol" },
]);

export const EARRINGS = options([
  { key: "nenhum", label: "Nenhum" },
  { key: "pequenos", label: "Pequenos" },
  { key: "argolas", label: "Argolas" },
  { key: "pingentes", label: "Pingentes" },
]);

export const BACKGROUNDS = options([
  { key: "aura", label: "Aura" },
  { key: "liso", label: "Liso" },
  { key: "nenhum", label: "Transparente" },
]);

// ---------------------------------------------------------------------------
// Cores

export interface Swatch {
  readonly hex: string;
  readonly label: string;
}

export const SKIN_TONES: readonly Swatch[] = [
  { hex: "#fbe3d3", label: "Porcelana" },
  { hex: "#f6d7c3", label: "Muito clara" },
  { hex: "#eac0a0", label: "Clara" },
  { hex: "#d9a47f", label: "Areia" },
  { hex: "#c08660", label: "Oliva" },
  { hex: "#9c6544", label: "Canela" },
  { hex: "#7a4a32", label: "Castanha" },
  { hex: "#5a3424", label: "Ébano" },
  { hex: "#c9b8d8", label: "Lívida" },
  { hex: "#8fb3c9", label: "Azulada" },
  { hex: "#9cc08a", label: "Esverdeada" },
  { hex: "#b04a3e", label: "Rubra" },
];

export const HAIR_COLORS: readonly Swatch[] = [
  { hex: "#1f1a24", label: "Preto" },
  { hex: "#4a2f22", label: "Castanho escuro" },
  { hex: "#7a4a2a", label: "Castanho" },
  { hex: "#a8693a", label: "Caramelo" },
  { hex: "#b4492a", label: "Ruivo" },
  { hex: "#d9b45a", label: "Loiro" },
  { hex: "#f0dfa8", label: "Loiro claro" },
  { hex: "#e8e0c8", label: "Platinado" },
  { hex: "#9a98a0", label: "Grisalho" },
  { hex: "#f2f0f5", label: "Branco" },
  { hex: "#e88ab8", label: "Rosa" },
  { hex: "#c0303a", label: "Vermelho" },
  { hex: "#3d5ad1", label: "Azul" },
  { hex: "#7b4bd6", label: "Violeta" },
  { hex: "#3f8f5a", label: "Verde" },
];

export const EYE_COLORS: readonly Swatch[] = [
  { hex: "#5a3a22", label: "Castanho" },
  { hex: "#2a1c14", label: "Quase preto" },
  { hex: "#b07a2a", label: "Mel" },
  { hex: "#3f8f4a", label: "Verde" },
  { hex: "#3d7ad1", label: "Azul" },
  { hex: "#8a94a0", label: "Cinza" },
  { hex: "#8a5ad6", label: "Violeta" },
  { hex: "#e0a030", label: "Âmbar" },
  { hex: "#c0303a", label: "Vermelho" },
  { hex: "#e8e4f0", label: "Branco" },
];

export const LIP_COLORS: readonly Swatch[] = [
  { hex: "#c46a6a", label: "Rosado" },
  { hex: "#e07a8a", label: "Rosa" },
  { hex: "#b0202e", label: "Vermelho" },
  { hex: "#6a1a2a", label: "Vinho" },
  { hex: "#a0604a", label: "Nude" },
  { hex: "#5a2a6a", label: "Ameixa" },
  { hex: "#1f1a24", label: "Preto" },
];

export const EYESHADOW_COLORS: readonly Swatch[] = [
  { hex: "#6a3a5a", label: "Ameixa" },
  { hex: "#a05a3a", label: "Cobre" },
  { hex: "#3a2a4a", label: "Esfumado" },
  { hex: "#c0a050", label: "Dourado" },
  { hex: "#3a6aa0", label: "Azul" },
  { hex: "#4a8a5a", label: "Verde" },
  { hex: "#c04a6a", label: "Rosa" },
];

export const HORN_COLORS: readonly Swatch[] = [
  { hex: "#e8dcc0", label: "Osso" },
  { hex: "#8a6a4a", label: "Chifre" },
  { hex: "#2a2230", label: "Ébano" },
  { hex: "#a03030", label: "Rubro" },
  { hex: "#c8ccd4", label: "Prata" },
];

export const OUTFIT_COLORS: readonly Swatch[] = [
  { hex: "#3a3f6b", label: "Índigo" },
  { hex: "#6b2f3a", label: "Vinho" },
  { hex: "#a8323e", label: "Carmim" },
  { hex: "#2f5a3f", label: "Musgo" },
  { hex: "#5a4a3a", label: "Couro" },
  { hex: "#2a2a32", label: "Carvão" },
  { hex: "#c9c2b0", label: "Linho" },
  { hex: "#f0ece4", label: "Branco" },
  { hex: "#3a5f7a", label: "Aço azulado" },
  { hex: "#7a5a2a", label: "Ocre" },
  { hex: "#5a3a7a", label: "Púrpura" },
  { hex: "#c86a8a", label: "Rosa antigo" },
];

export const ACCENT_COLORS: readonly Swatch[] = [
  { hex: "#e0b84a", label: "Ouro" },
  { hex: "#c8ccd4", label: "Prata" },
  { hex: "#b07a3a", label: "Bronze" },
  { hex: "#c06a4a", label: "Cobre" },
  { hex: "#3a3346", label: "Obsidiana" },
  { hex: "#5ac8c8", label: "Turquesa" },
  { hex: "#c0303a", label: "Rubi" },
];

export const BACKGROUND_COLORS: readonly Swatch[] = [
  { hex: "#141021", label: "Breu" },
  { hex: "#1d1733", label: "Noite" },
  { hex: "#2a1f1a", label: "Taverna" },
  { hex: "#10202a", label: "Abismo" },
  { hex: "#2a1020", label: "Sangue" },
  { hex: "#1a2a1a", label: "Floresta" },
];

/** Brilho padrão, usado quando o personagem ainda não tem afinidade. */
export const DEFAULT_GLOW = "#9a48ec";

// ---------------------------------------------------------------------------
// Esquema

const keys = <K extends string>(list: readonly Option<K>[]) =>
  list.map((o) => o.key) as [K, ...K[]];

const HEX = /^#[0-9a-f]{6}$/i;

const hex = (fallback: string) =>
  z
    .string()
    .regex(HEX)
    .transform((v) => v.toLowerCase())
    .catch(fallback)
    .default(fallback);

/** Cor opcional: "" quer dizer "sem" (sem batom, sem mechas...). */
const optionalHex = z
  .string()
  .transform((v) => (HEX.test(v) ? v.toLowerCase() : ""))
  .catch("")
  .default("");

const choice = <K extends string>(list: readonly Option<K>[], fallback: K = list[0]!.key) =>
  z.enum(keys(list)).catch(fallback).default(fallback);

const text = (max: number) => z.string().trim().max(max).catch("").default("");

const MARK_KEYS = keys(MARKS);
export type Mark = (typeof MARK_KEYS)[number];

/**
 * Cada campo cai no padrão se vier inválido: uma ficha antiga ou um valor estranho
 * nunca impede a ficha de abrir nem de ser salva.
 */
const baseSchema = z.object({
  // corpo
  skin: hex(SKIN_TONES[3]!.hex),
  body: choice(BODY_TYPES, "medio"),
  bust: choice(BUSTS),
  face: choice(FACE_SHAPES),
  ears: choice(EARS),
  horns: choice(HORNS),
  hornColor: hex(HORN_COLORS[0]!.hex),
  animalEars: choice(ANIMAL_EARS),
  wings: choice(WINGS),
  // rosto
  eyes: choice(EYE_STYLES),
  eyeColor: hex(EYE_COLORS[0]!.hex),
  eyeGlow: z.boolean().catch(false).default(false),
  lashes: choice(LASHES),
  brows: choice(BROWS, "retas"),
  nose: choice(NOSES),
  mouth: choice(MOUTH_STYLES),
  lips: choice(LIPS, "medios"),
  marks: z
    .array(z.string())
    .catch([])
    .default([])
    .transform((list) => [
      ...new Set(list.filter((m): m is Mark => MARK_KEYS.includes(m as Mark))),
    ]),
  // maquiagem
  lipColor: optionalHex,
  eyeshadow: optionalHex,
  eyeliner: choice(EYELINERS),
  blush: z.boolean().catch(false).default(false),
  // cabelo
  hair: choice(HAIR_STYLES, "curto"),
  bangs: choice(BANGS),
  hairColor: hex(HAIR_COLORS[1]!.hex),
  hairHighlight: optionalHex,
  beard: choice(BEARD_STYLES),
  // roupa
  top: choice(TOPS),
  topColor: hex(OUTFIT_COLORS[0]!.hex),
  outer: choice(OUTERS),
  outerColor: hex(OUTFIT_COLORS[4]!.hex),
  shoulders: choice(SHOULDERS),
  accentColor: hex(ACCENT_COLORS[0]!.hex),
  // acessórios
  headwear: choice(HEADWEAR),
  faceAccessory: choice(FACE_ACCESSORIES),
  neckwear: choice(NECKWEAR),
  earrings: choice(EARRINGS),
  // fundo
  background: choice(BACKGROUNDS),
  backgroundColor: hex(BACKGROUND_COLORS[0]!.hex),
  glow: hex(DEFAULT_GLOW),
  // descrição
  age: text(40),
  height: text(40),
  build: text(40),
  features: text(600),
});

type Raw = Record<string, unknown>;

/**
 * Converte fichas salvas antes da Aparência 2 (traje único, acessório único,
 * marca única) para os campos novos. Campos que já estão no formato novo ficam.
 */
export function upgradeLegacy(value: unknown): Raw {
  if (!value || typeof value !== "object") return {};
  const v = { ...(value as Raw) };
  const has = (k: string) => k in v;

  if (has("outfit") && !has("top")) {
    const outfit = v.outfit;
    v.top = outfit === "armadura" ? "armadura" : "tunica";
    if (outfit === "manto") v.outer = "manto";
    if (outfit === "casaco") v.outer = "casaco";
    if (typeof v.outfitColor === "string") {
      v.topColor = v.outfitColor;
      if (v.outer) v.outerColor = v.outfitColor;
    }
  }
  if (has("accessory")) {
    const acc = v.accessory;
    if (acc === "capuz" || acc === "diadema") v.headwear ??= acc;
    if (acc === "tapa-olho") v.faceAccessory ??= acc;
    if (acc === "cachecol") v.neckwear ??= acc;
  }
  if (typeof v.marks === "string") v.marks = v.marks === "nenhuma" ? [] : [v.marks];
  if (v.eyes === "brilhantes") {
    v.eyes = "amendoados";
    v.eyeGlow = true;
  }
  delete v.outfit;
  delete v.outfitColor;
  delete v.accessory;
  return v;
}

export const appearanceSchema = z.preprocess(upgradeLegacy, baseSchema);

export type Appearance = z.output<typeof baseSchema>;
export type BodyType = Appearance["body"];
export type HairStyle = Appearance["hair"];

export const DEFAULT_APPEARANCE: Appearance = baseSchema.parse({});

/** Lê o que veio do banco ou do formulário; qualquer coisa inválida vira o padrão. */
export function parseAppearance(value: unknown): Appearance {
  const parsed = appearanceSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_APPEARANCE;
}

// ---------------------------------------------------------------------------
// Predefinições

/** Campos que as predefinições e o sorteio nunca mexem. */
const PERSONAL = ["glow", "age", "height", "build", "features"] as const;

export interface Preset {
  readonly key: string;
  readonly label: string;
  readonly look: Partial<Appearance>;
}

/** Pontos de partida: aplicam um visual completo, e a pessoa ajusta a partir dali. */
export const PRESETS: readonly Preset[] = [
  {
    key: "feiticeira",
    label: "Feiticeira",
    look: {
      body: "esguio",
      bust: "medio",
      face: "coracao",
      eyes: "amendoados",
      lashes: "longos",
      brows: "arqueadas",
      lips: "cheios",
      lipColor: "#6a1a2a",
      eyeliner: "gatinho",
      eyeshadow: "#6a3a5a",
      hair: "longo-ondulado",
      bangs: "cortina",
      hairColor: "#1f1a24",
      top: "vestido",
      topColor: "#5a3a7a",
      outer: "manto",
      outerColor: "#2a2a32",
      headwear: "chapeu-de-bruxa",
      neckwear: "amuleto",
      earrings: "pingentes",
      eyeGlow: true,
    },
  },
  {
    key: "guerreira",
    label: "Guerreira",
    look: {
      body: "atletico",
      bust: "medio",
      face: "oval",
      eyes: "severos",
      lashes: "longos",
      brows: "retas",
      lips: "medios",
      hair: "tranca",
      bangs: "lateral",
      hairColor: "#b4492a",
      top: "armadura",
      topColor: "#3a5f7a",
      outer: "capa-lateral",
      outerColor: "#a8323e",
      shoulders: "pesadas",
      accentColor: "#c8ccd4",
      marks: ["cicatriz"],
      headwear: "nenhum",
    },
  },
  {
    key: "cacadora",
    label: "Caçadora",
    look: {
      body: "esguio",
      bust: "pequeno",
      face: "fino",
      eyes: "felinos",
      lashes: "longos",
      brows: "finas",
      lips: "medios",
      eyeliner: "fino",
      hair: "rabo-alto",
      bangs: "repicada",
      hairColor: "#e8e0c8",
      top: "colete",
      topColor: "#5a4a3a",
      outer: "jaqueta",
      outerColor: "#2f5a3f",
      ears: "longas",
      earrings: "pequenos",
      headwear: "nenhum",
    },
  },
  {
    key: "sacerdotisa",
    label: "Sacerdotisa",
    look: {
      body: "medio",
      bust: "medio",
      face: "redondo",
      eyes: "grandes",
      lashes: "volumosos",
      brows: "arqueadas",
      lips: "cheios",
      lipColor: "#c46a6a",
      blush: true,
      hair: "longo",
      bangs: "reta",
      hairColor: "#f0dfa8",
      top: "sacerdotal",
      topColor: "#f0ece4",
      outer: "estola",
      outerColor: "#e0b84a",
      headwear: "tiara",
      neckwear: "colar",
    },
  },
  {
    key: "nobre",
    label: "Nobre",
    look: {
      body: "esguio",
      bust: "grande",
      face: "oval",
      eyes: "amendoados",
      lashes: "volumosos",
      brows: "arqueadas",
      lips: "cheios",
      lipColor: "#b0202e",
      eyeshadow: "#c0a050",
      hair: "coque",
      bangs: "cortina",
      hairColor: "#4a2f22",
      top: "ombro-a-ombro",
      topColor: "#a8323e",
      neckwear: "gargantilha",
      earrings: "pingentes",
      headwear: "diadema",
    },
  },
  {
    key: "ladina",
    label: "Ladina",
    look: {
      body: "esguio",
      bust: "pequeno",
      face: "coracao",
      eyes: "felinos",
      lashes: "longos",
      brows: "bravas",
      lips: "medios",
      eyeliner: "gatinho",
      hair: "chanel",
      bangs: "reta",
      hairColor: "#1f1a24",
      top: "corset",
      topColor: "#2a2a32",
      outer: "sobretudo",
      outerColor: "#6b2f3a",
      faceAccessory: "mascara",
      earrings: "argolas",
    },
  },
  {
    key: "guerreiro",
    label: "Guerreiro",
    look: {
      body: "largo",
      bust: "nenhum",
      face: "quadrado",
      eyes: "severos",
      brows: "grossas",
      lips: "finos",
      hair: "undercut",
      hairColor: "#4a2f22",
      beard: "cheia",
      top: "malha",
      topColor: "#5a5a64",
      outer: "manto",
      outerColor: "#6b2f3a",
      shoulders: "pelo",
      marks: ["cicatriz-olho"],
    },
  },
  {
    key: "mago",
    label: "Mago",
    look: {
      body: "esguio",
      bust: "nenhum",
      face: "longo",
      eyes: "sonolentos",
      brows: "grossas",
      lips: "finos",
      hair: "longo",
      hairColor: "#e8e0c8",
      beard: "longa",
      top: "sacerdotal",
      topColor: "#3a3f6b",
      outer: "manto",
      outerColor: "#3a3f6b",
      headwear: "capuz",
      neckwear: "amuleto",
      eyeGlow: true,
    },
  },
  {
    key: "ladino",
    label: "Ladino",
    look: {
      body: "medio",
      bust: "nenhum",
      face: "fino",
      eyes: "amendoados",
      brows: "bravas",
      lips: "finos",
      hair: "curto",
      bangs: "lateral",
      hairColor: "#1f1a24",
      beard: "por-fazer",
      top: "camisa",
      topColor: "#c9c2b0",
      outer: "casaco",
      outerColor: "#2a2a32",
      headwear: "bandana",
      earrings: "argolas",
    },
  },
  {
    key: "demonio",
    label: "Tiefling",
    look: {
      skin: "#b04a3e",
      body: "medio",
      face: "fino",
      eyes: "felinos",
      eyeColor: "#e0a030",
      eyeGlow: true,
      horns: "demonio",
      hornColor: "#2a2230",
      ears: "pontudas",
      hair: "longo",
      hairColor: "#1f1a24",
      top: "decote-v",
      topColor: "#2a2a32",
      wings: "morcego",
    },
  },
];

export function applyPreset(current: Appearance, preset: Preset): Appearance {
  const keep = Object.fromEntries(PERSONAL.map((k) => [k, current[k]]));
  return parseAppearance({ ...DEFAULT_APPEARANCE, ...preset.look, ...keep });
}

// ---------------------------------------------------------------------------
// Sorteio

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

/** Puxa o sorteio para traços mais femininos, masculinos ou deixa livre. */
export type RandomLean = "feminino" | "masculino" | "livre";

const FEMININE_HAIR: readonly HairStyle[] = [
  "pixie",
  "chanel",
  "ondulado",
  "cacheado",
  "black-power",
  "longo",
  "longo-ondulado",
  "meio-preso",
  "rabo-de-cavalo",
  "rabo-alto",
  "maria-chiquinha",
  "coque",
  "coques-duplos",
  "tranca",
  "trancas",
];
const MASCULINE_HAIR: readonly HairStyle[] = [
  "careca",
  "raspado",
  "curto",
  "undercut",
  "topete",
  "moicano",
  "crespo-curto",
  "ondulado",
  "longo",
  "rabo-de-cavalo",
  "dreads",
];

/**
 * Sorteia o visual, mantendo a descrição escrita e o brilho (que vem da energia).
 * Traços raros (chifres, asas, máscara) aparecem pouco para o resultado não ficar carregado.
 */
export function randomAppearance(
  seed: number,
  keep: Appearance = DEFAULT_APPEARANCE,
  lean: RandomLean = "livre",
): Appearance {
  const next = random(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;
  const key = <K extends string>(list: readonly Option<K>[]) => pick(list).key;
  const rare = <K extends string>(list: readonly Option<K>[], chance: number): K =>
    next() < chance ? pick(list.slice(1)).key : list[0]!.key;
  const maybe = (chance: number, list: readonly Swatch[]) =>
    next() < chance ? pick(list).hex : "";

  const fem = lean === "feminino" ? true : lean === "masculino" ? false : next() < 0.5;
  const marks = MARKS.filter(() => next() < 0.12).map((m) => m.key);

  return parseAppearance({
    ...keep,
    skin: pick(SKIN_TONES.slice(0, 8)).hex,
    body: key(BODY_TYPES),
    bust: fem ? pick(BUSTS.slice(1)).key : "nenhum",
    face: key(FACE_SHAPES),
    ears: rare(EARS, 0.2),
    horns: rare(HORNS, 0.1),
    hornColor: pick(HORN_COLORS).hex,
    animalEars: rare(ANIMAL_EARS, 0.08),
    wings: rare(WINGS, 0.06),
    eyes: key(EYE_STYLES),
    eyeColor: pick(EYE_COLORS).hex,
    eyeGlow: next() < 0.1,
    lashes: fem ? pick(LASHES.slice(1)).key : "nenhum",
    brows: key(BROWS),
    nose: key(NOSES),
    mouth: key(MOUTH_STYLES),
    lips: fem ? pick(LIPS.slice(1)).key : pick(LIPS.slice(0, 2)).key,
    marks,
    lipColor: fem ? maybe(0.6, LIP_COLORS) : "",
    eyeshadow: fem ? maybe(0.35, EYESHADOW_COLORS) : "",
    eyeliner: fem ? rare(EYELINERS, 0.5) : "nenhum",
    blush: fem && next() < 0.3,
    hair: pick(fem ? FEMININE_HAIR : MASCULINE_HAIR),
    bangs: key(BANGS),
    hairColor: pick(HAIR_COLORS).hex,
    hairHighlight: maybe(0.15, HAIR_COLORS),
    beard: fem ? "nenhuma" : rare(BEARD_STYLES, 0.55),
    top: key(TOPS),
    topColor: pick(OUTFIT_COLORS).hex,
    outer: rare(OUTERS, 0.5),
    outerColor: pick(OUTFIT_COLORS).hex,
    shoulders: rare(SHOULDERS, 0.2),
    accentColor: pick(ACCENT_COLORS).hex,
    headwear: rare(HEADWEAR, 0.35),
    faceAccessory: rare(FACE_ACCESSORIES, 0.12),
    neckwear: rare(NECKWEAR, 0.35),
    earrings: rare(EARRINGS, fem ? 0.6 : 0.25),
  });
}
