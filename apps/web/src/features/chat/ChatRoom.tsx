"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { deleteMessage, sendMessage } from "./actions";
import { groupMessages, MAX_MESSAGE, mergeMessages, type Message } from "./model";

type Status = "conectando" | "ao-vivo" | "offline";

interface Row {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
}

const toMessage = (r: Row): Message => ({
  id: r.id,
  authorId: r.author_id,
  body: r.body,
  createdAt: r.created_at,
});

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * Conversa da mesa. Mensagens novas chegam pelo Realtime do Supabase (que respeita a RLS);
 * sem conexão ao vivo, as próprias mensagens continuam aparecendo ao enviar.
 */
export function ChatRoom({
  campaignId,
  userId,
  gm,
  canWrite,
  initial,
  names,
}: {
  campaignId: string;
  userId: string;
  gm: boolean;
  canWrite: boolean;
  initial: readonly Message[];
  names: Readonly<Record<string, string>>;
}) {
  const [messages, setMessages] = useState<Message[]>(() => mergeMessages([], initial));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("conectando");
  const [pending, startTransition] = useTransition();
  // mensagens que chegaram depois de a página abrir: só elas animam a entrada
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const listRef = useRef<HTMLOListElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    const supabase = browserSupabase();
    if (!supabase) {
      setStatus("offline");
      return;
    }
    let cancelled = false;
    const channel = supabase.channel(`conversa:${campaignId}`);
    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "campaign_messages",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (payload) => {
          const m = toMessage(payload.new as Row);
          setFresh((s) => new Set(s).add(m.id));
          setMessages((cur) => mergeMessages(cur, [m]));
        },
      )
      // apagadas chegam só com o id; tira da tela se estiver aqui
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "campaign_messages" },
        (payload) => {
          const id = (payload.old as Partial<Row>).id;
          if (id) setMessages((cur) => cur.filter((m) => m.id !== id));
        },
      );

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      channel.subscribe((s) => {
        if (cancelled) return;
        if (s === "SUBSCRIBED") setStatus("ao-vivo");
        else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") setStatus("offline");
      });
    })();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [campaignId]);

  // desce para a última mensagem quando chega algo novo, se a pessoa já estava no fim
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function send() {
    const text = draft;
    if (!text.trim() || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await sendMessage(campaignId, text);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      stickToBottom.current = true;
      setDraft("");
      setFresh((s) => new Set(s).add(result.message.id));
      setMessages((cur) => mergeMessages(cur, [result.message]));
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      if (await deleteMessage(campaignId, id)) {
        setMessages((cur) => cur.filter((m) => m.id !== id));
      }
    });
  }

  const groups = groupMessages(messages);
  const nameOf = (id: string) => (id === userId ? "Você" : (names[id] ?? "Alguém"));

  return (
    <section className="flex h-[70vh] min-h-96 flex-col card rounded-xl">
      <header className="flex items-center justify-between border-b border-pergaminho/10 px-5 py-3">
        <h2 className="font-display text-lg">Conversa da mesa</h2>
        <span className="flex items-center gap-2 text-xs text-pergaminho/50" aria-live="polite">
          <span
            aria-hidden
            className={`size-2 rounded-full ${
              status === "ao-vivo"
                ? "bg-emerald-400"
                : status === "conectando"
                  ? "bg-amber-300"
                  : "bg-pergaminho/30"
            }`}
          />
          {status === "ao-vivo"
            ? "Ao vivo"
            : status === "conectando"
              ? "Conectando…"
              : "Sem atualização ao vivo: recarregue para ver novas"}
        </span>
      </header>

      <ol
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 overflow-y-auto px-5 py-4"
        aria-label="Mensagens"
      >
        {groups.length === 0 && (
          <li className="py-10 text-center text-sm text-pergaminho/50">
            Nenhuma mensagem ainda. Combine a próxima sessão, tire dúvidas ou só diga oi.
          </li>
        )}
        {groups.map((g, i) => {
          const mine = g.authorId === userId;
          const newDay = groups[i - 1]?.day !== g.day;
          return (
            <li key={g.messages[0]!.id} className="mt-3 first:mt-0">
              {newDay && (
                <p className="my-4 text-center text-xs uppercase tracking-wider text-pergaminho/30">
                  {g.day}
                </p>
              )}
              <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p className="mb-1 text-xs text-pergaminho/50">
                  <span className={mine ? "text-arcano-300" : "text-pergaminho/70"}>
                    {nameOf(g.authorId)}
                  </span>{" "}
                  · {time(g.messages[0]!.createdAt)}
                </p>
                {g.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`group mt-1 flex max-w-[85%] items-center gap-2 ${
                      mine ? "flex-row-reverse" : ""
                    } ${fresh.has(m.id) ? "message-in" : ""}`}
                  >
                    <p
                      className={`whitespace-pre-wrap break-words rounded-xl px-4 py-2 text-sm ${
                        mine ? "bg-arcano-500/25" : "bg-pergaminho/5"
                      }`}
                      title={time(m.createdAt)}
                    >
                      {m.body}
                    </p>
                    {(mine || gm) && (
                      <button
                        type="button"
                        onClick={() => remove(m.id)}
                        disabled={pending}
                        className="shrink-0 rounded-full px-2 text-xs text-pergaminho/30 opacity-0 hover:text-sangue-400 focus:opacity-100 group-hover:opacity-100"
                        aria-label="Apagar mensagem"
                      >
                        apagar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      {canWrite ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="border-t border-pergaminho/10 p-3"
        >
          <div className="flex items-end gap-2">
            <label className="flex-1">
              <span className="sr-only">Mensagem</span>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
                maxLength={MAX_MESSAGE}
                placeholder="Mensagem para a mesa (Enter envia, Shift+Enter quebra linha)"
                className="w-full resize-none rounded-xl border border-pergaminho/15 bg-breu-950 px-3 py-2 text-sm outline-none focus:border-arcano-400"
              />
            </label>
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              className="press rounded-md bg-arcano-500 text-breu-950 px-5 py-2 text-sm font-medium hover:bg-arcano-400 disabled:opacity-50"
            >
              Enviar
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-sangue-400">
              {error}
            </p>
          )}
        </form>
      ) : (
        <p className="border-t border-pergaminho/10 p-4 text-center text-sm text-pergaminho/50">
          Observadores só leem a conversa.
        </p>
      )}
    </section>
  );
}
