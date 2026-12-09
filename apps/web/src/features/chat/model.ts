export const MAX_MESSAGE = 2000;

export interface Message {
  readonly id: string;
  readonly authorId: string;
  readonly body: string;
  readonly createdAt: string;
}

/** Normaliza o texto digitado: quebras de linha do Windows, espaços nas pontas. */
export function cleanMessage(raw: string): string | null {
  const body = raw.replace(/\r\n?/g, "\n").trim();
  return body.length === 0 || body.length > MAX_MESSAGE ? null : body;
}

/** Junta mensagens novas às que já estão na tela, sem repetir e em ordem de envio. */
export function mergeMessages(
  current: readonly Message[],
  incoming: readonly Message[],
): Message[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

export interface MessageGroup {
  readonly authorId: string;
  readonly day: string;
  readonly messages: readonly Message[];
}

const GROUP_GAP_MS = 5 * 60 * 1000;

/** Agrupa mensagens seguidas da mesma pessoa (até 5 min entre elas) e marca o dia. */
export function groupMessages(messages: readonly Message[], timeZone?: string): MessageGroup[] {
  const dayOf = (iso: string) =>
    new Date(iso).toLocaleDateString("pt-BR", {
      timeZone,
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const groups: { authorId: string; day: string; messages: Message[] }[] = [];
  for (const m of messages) {
    const last = groups.at(-1);
    const prev = last?.messages.at(-1);
    const day = dayOf(m.createdAt);
    if (
      last &&
      prev &&
      last.authorId === m.authorId &&
      last.day === day &&
      Date.parse(m.createdAt) - Date.parse(prev.createdAt) <= GROUP_GAP_MS
    ) {
      last.messages.push(m);
    } else {
      groups.push({ authorId: m.authorId, day, messages: [m] });
    }
  }
  return groups;
}
