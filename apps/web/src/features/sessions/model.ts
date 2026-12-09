import { z } from "zod";

// Sessões da campanha e o planejamento do mestre. Tudo aqui é puro: validação e contas.

export const SESSION_STATUSES = [
  { key: "planejada", label: "Planejada" },
  { key: "jogada", label: "Jogada" },
  { key: "cancelada", label: "Cancelada" },
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number]["key"];

export const SCENE_KINDS = [
  { key: "combate", label: "Combate" },
  { key: "social", label: "Social" },
  { key: "exploracao", label: "Exploração" },
  { key: "investigacao", label: "Investigação" },
  { key: "revelacao", label: "Revelação" },
  { key: "descanso", label: "Descanso" },
  { key: "outro", label: "Outro" },
] as const;
export type SceneKind = (typeof SCENE_KINDS)[number]["key"];

export const THREAD_STATUSES = [
  { key: "aberto", label: "Aberto" },
  { key: "em_andamento", label: "Em andamento" },
  { key: "resolvido", label: "Resolvido" },
] as const;
export type ThreadStatus = (typeof THREAD_STATUSES)[number]["key"];

const keys = <T extends readonly { key: string }[]>(list: T) =>
  list.map((o) => o.key) as [T[number]["key"], ...T[number]["key"][]];

export const labelOf = <T extends readonly { key: string; label: string }[]>(
  list: T,
  key: string,
) => list.find((o) => o.key === key)?.label ?? key;

/** O que dá para pôr na lista de preparo de uma sessão nova, se o mestre quiser. */
export const CHECKLIST_SUGGESTIONS = [
  "Reler o resumo da sessão anterior",
  "Preparar fichas dos inimigos e NPCs",
  "Separar mapas e imagens",
  "Revisar ganchos dos personagens",
  "Escolher a trilha sonora",
] as const;

const id = z.string().trim().min(1).max(64);
const optionalUuid = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().uuid().nullable());

// ---------------------------------------------------------------------------
// Sessão

export const sessionSchema = z.object({
  number: z.coerce
    .number({ message: "Use um número" })
    .int("Use um número inteiro")
    .min(0, "Use 0 ou mais")
    .max(9999, "Número grande demais"),
  title: z.string().trim().min(1, "Dê um título").max(120, "Título longo demais"),
  // o navegador já manda em ISO, no fuso de quem preencheu
  scheduledAt: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().datetime({ offset: true, message: "Data inválida" }).nullable()),
  status: z.enum(keys(SESSION_STATUSES)),
});
export type SessionInput = z.output<typeof sessionSchema>;

export function parseSessionForm(form: FormData) {
  const text = (k: string) => String(form.get(k) ?? "");
  return sessionSchema.safeParse({
    number: text("number"),
    title: text("title"),
    scheduledAt: text("scheduledAt"),
    status: text("status") || "planejada",
  });
}

// ---------------------------------------------------------------------------
// Plano

export const sceneSchema = z.object({
  id,
  title: z.string().trim().min(1, "Toda cena precisa de um título").max(120, "Título longo demais"),
  kind: z.enum(keys(SCENE_KINDS)),
  minutes: z.number().int().min(0).max(600),
  notes: z.string().max(2000, "Notas da cena longas demais"),
  done: z.boolean(),
});
export type Scene = z.output<typeof sceneSchema>;

export const checkItemSchema = z.object({
  id,
  text: z.string().trim().min(1, "Item vazio na lista de preparo").max(200, "Item longo demais"),
  done: z.boolean(),
});
export type CheckItem = z.output<typeof checkItemSchema>;

export const planSchema = z.object({
  goal: z.string().max(2000, "Objetivo longo demais"),
  scenes: z.array(sceneSchema).max(40, "No máximo 40 cenas"),
  checklist: z.array(checkItemSchema).max(60, "No máximo 60 itens de preparo"),
  notes: z.string().max(50_000, "Notas longas demais"),
  recapDraft: z.string().max(20_000, "Resumo longo demais"),
});
export type Plan = z.output<typeof planSchema>;

export const EMPTY_PLAN: Plan = { goal: "", scenes: [], checklist: [], notes: "", recapDraft: "" };

/** O editor manda o plano inteiro como JSON num campo só. */
export function parsePlanJson(raw: string) {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return planSchema.safeParse(null);
  }
  return planSchema.safeParse(value);
}

/** Lê o plano salvo no banco; o que vier estragado vira plano vazio, sem quebrar a página. */
export function planFromRow(
  row: {
    goal?: unknown;
    scenes?: unknown;
    checklist?: unknown;
    notes?: unknown;
    recap_draft?: unknown;
  } | null,
): Plan {
  if (!row) return EMPTY_PLAN;
  const parsed = planSchema.safeParse({
    goal: row.goal ?? "",
    scenes: row.scenes ?? [],
    checklist: row.checklist ?? [],
    notes: row.notes ?? "",
    recapDraft: row.recap_draft ?? "",
  });
  return parsed.success ? parsed.data : EMPTY_PLAN;
}

// ---------------------------------------------------------------------------
// Ganchos

export const threadSchema = z.object({
  title: z.string().trim().min(1, "Dê um título").max(160, "Título longo demais"),
  details: z.string().max(5000, "Detalhes longos demais"),
  status: z.enum(keys(THREAD_STATUSES)),
  characterId: optionalUuid,
  sessionId: optionalUuid,
});
export type ThreadInput = z.output<typeof threadSchema>;

export function parseThreadForm(form: FormData) {
  const text = (k: string) => String(form.get(k) ?? "");
  return threadSchema.safeParse({
    title: text("title"),
    details: text("details").replace(/\r\n?/g, "\n"),
    status: text("status") || "aberto",
    characterId: text("characterId"),
    sessionId: text("sessionId"),
  });
}

// ---------------------------------------------------------------------------
// Contas

/** Número sugerido para a próxima sessão: um a mais que a maior já criada. */
export const nextSessionNumber = (numbers: readonly number[]) =>
  numbers.length ? Math.max(...numbers) + 1 : 1;

interface Dated {
  readonly status: SessionStatus;
  readonly scheduledAt: string | null;
  readonly number: number;
}

/**
 * A próxima sessão: a planejada com a data mais próxima a partir de agora; sem nenhuma
 * marcada, a planejada de menor número. Sessões com data passada e ainda "planejada"
 * contam como atrasadas e não entram.
 */
export function upcomingSession<T extends Dated>(sessions: readonly T[], now: number): T | null {
  const planned = sessions.filter((s) => s.status === "planejada");
  const dated = planned
    .filter((s) => s.scheduledAt && Date.parse(s.scheduledAt) >= now)
    .sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!));
  if (dated[0]) return dated[0];
  const undated = planned.filter((s) => !s.scheduledAt).sort((a, b) => a.number - b.number);
  return undated[0] ?? null;
}

/** Sessões ainda marcadas como planejadas cuja data já passou. */
export const overdueSessions = <T extends Dated>(sessions: readonly T[], now: number) =>
  sessions.filter(
    (s) => s.status === "planejada" && s.scheduledAt !== null && Date.parse(s.scheduledAt) < now,
  );

/** Minutos somados das cenas. */
export const plannedMinutes = (scenes: readonly Pick<Scene, "minutes">[]) =>
  scenes.reduce((sum, s) => sum + s.minutes, 0);

/** "45 min", "2 h", "1 h 30 min". */
export function formatMinutes(total: number): string {
  if (total <= 0) return "0 min";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Quantos itens estão feitos. */
export const progress = (items: readonly { done: boolean }[]) => ({
  done: items.filter((i) => i.done).length,
  total: items.length,
});

/** Move o item `index` uma posição para cima (-1) ou para baixo (+1); fora dos limites, não muda. */
export function move<T>(list: readonly T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const copy = [...list];
  const item = copy[index] as T;
  copy[index] = copy[to] as T;
  copy[to] = item;
  return copy;
}

/** Fuso usado para mostrar datas no servidor (a mesa é brasileira). */
export const TABLE_TIME_ZONE = "America/Sao_Paulo";

/** "sáb., 20 de dez., 19:00" — ou "Sem data". */
export function formatSessionDate(iso: string | null, timeZone = TABLE_TIME_ZONE): string {
  if (!iso) return "Sem data";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Valor de um <input type="datetime-local"> para a data, no fuso do navegador. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
