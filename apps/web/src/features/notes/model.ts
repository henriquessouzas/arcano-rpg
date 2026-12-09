import { z } from "zod";

/** Quem lê a anotação. Fora de mesa, só existe "privada". */
export const VISIBILITIES = [
  { key: "privada", label: "Só eu", hint: "Ninguém mais vê." },
  { key: "mestre", label: "Eu e o mestre", hint: "Mestre e co-mestres da mesa leem." },
  { key: "grupo", label: "A mesa toda", hint: "Todos os membros da mesa leem." },
  { key: "especifica", label: "Pessoas escolhidas", hint: "Só quem você marcar abaixo." },
] as const;

export type Visibility = (typeof VISIBILITIES)[number]["key"];

const VISIBILITY_KEYS = VISIBILITIES.map((v) => v.key) as [Visibility, ...Visibility[]];

export const visibilityLabel = (v: Visibility) => VISIBILITIES.find((o) => o.key === v)?.label ?? v;

/** Visibilidades possíveis para uma nota, dependendo de estar numa mesa ou não. */
export const allowedVisibilities = (campaignId: string | null): readonly Visibility[] =>
  campaignId ? VISIBILITY_KEYS : ["privada"];

const uuid = z.string().uuid();
const optionalId = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(uuid.nullable());

export const noteSchema = z
  .object({
    title: z.string().trim().min(1, "Dê um título").max(200, "Título longo demais"),
    body: z.string().max(100_000, "Anotação longa demais: divida em partes"),
    campaignId: optionalId,
    characterId: optionalId,
    visibility: z.enum(VISIBILITY_KEYS),
    pinned: z.boolean(),
    shareWith: z.array(uuid).max(50),
  })
  .transform((n) => {
    // fora de mesa a nota é sempre privada e sem compartilhamento
    const visibility = n.campaignId ? n.visibility : "privada";
    return {
      ...n,
      visibility,
      shareWith: visibility === "especifica" ? [...new Set(n.shareWith)] : [],
    };
  })
  .refine((n) => n.visibility !== "especifica" || n.shareWith.length > 0, {
    message: "Marque pelo menos uma pessoa",
    path: ["shareWith"],
  });

export type NoteInput = z.output<typeof noteSchema>;

/** Lê o formulário do editor de anotação. */
export function parseNoteForm(form: FormData) {
  const text = (key: string) => String(form.get(key) ?? "");
  return noteSchema.safeParse({
    title: text("title"),
    body: text("body").replace(/\r\n?/g, "\n"),
    campaignId: text("campaignId"),
    characterId: text("characterId"),
    visibility: text("visibility") || "privada",
    pinned: form.get("pinned") === "on",
    shareWith: form.getAll("shareWith").map(String),
  });
}

/** Trecho em texto simples do começo da anotação, sem a marcação do Markdown. */
export function excerpt(body: string, max = 160): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~`|]/g, "")
    .replace(/^\s*:?-{3,}:?\s*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export interface NoteFilter {
  readonly q?: string;
  readonly campaignId?: string;
  readonly characterId?: string;
  /** "minhas" (só as que escrevi) ou "compartilhadas" (as dos outros). */
  readonly author?: "minhas" | "compartilhadas";
}

export interface FilterableNote {
  readonly title: string;
  readonly body: string;
  readonly campaignId: string | null;
  readonly characterId: string | null;
  readonly mine: boolean;
  readonly pinned: boolean;
  readonly updatedAt: string;
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filtra e ordena: fixadas primeiro, depois as editadas mais recentemente. */
export function filterNotes<N extends FilterableNote>(notes: readonly N[], f: NoteFilter): N[] {
  const terms = fold(f.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return notes
    .filter((n) => {
      if (
        f.campaignId === "fora"
          ? n.campaignId !== null
          : f.campaignId && n.campaignId !== f.campaignId
      )
        return false;
      if (f.characterId && n.characterId !== f.characterId) return false;
      if (f.author === "minhas" && !n.mine) return false;
      if (f.author === "compartilhadas" && n.mine) return false;
      if (terms.length === 0) return true;
      const hay = fold(`${n.title}\n${n.body}`);
      return terms.every((t) => hay.includes(t));
    })
    .sort(
      (a, b) =>
        Number(b.pinned && b.mine) - Number(a.pinned && a.mine) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );
}
