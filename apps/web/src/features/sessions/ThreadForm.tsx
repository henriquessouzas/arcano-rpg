"use client";

import { useActionState, useEffect, useRef } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { saveThread } from "./actions";
import { THREAD_STATUSES, type ThreadStatus } from "./model";

export interface ThreadDraft {
  readonly title: string;
  readonly details: string;
  readonly status: ThreadStatus;
  readonly characterId: string | null;
  readonly sessionId: string | null;
}

export const EMPTY_THREAD: ThreadDraft = {
  title: "",
  details: "",
  status: "aberto",
  characterId: null,
  sessionId: null,
};

/** Um gancho: o que ficou pendente na história, de quem é e em que sessão puxar. */
export function ThreadForm({
  campaignId,
  threadId,
  initial,
  characters,
  sessions,
}: {
  campaignId: string;
  threadId: string | null;
  initial: ThreadDraft;
  characters: readonly { id: string; name: string }[];
  sessions: readonly { id: string; label: string }[];
}) {
  const [state, action] = useActionState(saveThread.bind(null, campaignId, threadId), idle);
  const formRef = useRef<HTMLFormElement>(null);
  // gancho novo criado: limpa o formulário para o próximo
  useEffect(() => {
    if (state.status === "ok" && !threadId) formRef.current?.reset();
  }, [state, threadId]);
  return (
    <form ref={formRef} action={action} className="grid gap-3">
      <Field label="Título" name="title" error={state.fields?.title}>
        <input
          name="title"
          required
          maxLength={160}
          defaultValue={initial.title}
          placeholder="Ex.: Quem mandou a carta selada?"
          className={inputClass}
        />
      </Field>
      <Field label="Detalhes" name="details" error={state.fields?.details}>
        <textarea
          name="details"
          rows={3}
          maxLength={5000}
          defaultValue={initial.details}
          placeholder="O que se sabe, o que está por trás, como pode voltar."
          className={inputClass}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Situação" name="status">
          <select name="status" defaultValue={initial.status} className={inputClass}>
            {THREAD_STATUSES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Personagem" name="characterId" error={state.fields?.characterId}>
          <select
            name="characterId"
            defaultValue={initial.characterId ?? ""}
            className={inputClass}
          >
            <option value="">Ninguém em especial</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Puxar na sessão" name="sessionId" error={state.fields?.sessionId}>
          <select name="sessionId" defaultValue={initial.sessionId ?? ""} className={inputClass}>
            <option value="">Ainda não sei</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingText="Salvando…">
          {threadId ? "Salvar gancho" : "Criar gancho"}
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
