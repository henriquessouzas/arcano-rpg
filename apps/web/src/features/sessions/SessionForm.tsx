"use client";

import { useActionState, useEffect, useState } from "react";
import {
  Field,
  FormMessage,
  idle,
  inputClass,
  SubmitButton,
  type ActionState,
} from "@/components/form";
import { SESSION_STATUSES, toLocalInput, type SessionStatus } from "./model";

export interface SessionDraft {
  readonly number: number;
  readonly title: string;
  readonly scheduledAt: string | null;
  readonly status: SessionStatus;
}

/**
 * Número, título, data e situação. A data é digitada no fuso de quem preenche e vai para o
 * servidor já em ISO, então todos da mesa veem o mesmo horário.
 */
export function SessionForm({
  action,
  initial,
  submitLabel,
  showStatus = true,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  initial: SessionDraft;
  submitLabel: string;
  showStatus?: boolean;
}) {
  const [state, formAction] = useActionState(action, idle);
  const [local, setLocal] = useState("");
  // o fuso do navegador só existe no cliente
  useEffect(() => setLocal(toLocalInput(initial.scheduledAt)), [initial.scheduledAt]);
  const iso = local ? new Date(local).toISOString() : "";

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
        <Field label="Nº" name="number" error={state.fields?.number}>
          <input
            name="number"
            type="number"
            min={0}
            max={9999}
            required
            defaultValue={initial.number}
            className={inputClass}
          />
        </Field>
        <Field label="Título" name="title" error={state.fields?.title}>
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={initial.title}
            placeholder="Ex.: A torre afundada"
            className={inputClass}
          />
        </Field>
      </div>
      <div className={`grid gap-4 ${showStatus ? "sm:grid-cols-2" : ""}`}>
        <Field label="Data e hora (opcional)" name="scheduledAt" error={state.fields?.scheduledAt}>
          <input
            type="datetime-local"
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            className={inputClass}
          />
          <input type="hidden" name="scheduledAt" value={iso} />
        </Field>
        {showStatus && (
          <Field label="Situação" name="status">
            <select name="status" defaultValue={initial.status} className={inputClass}>
              {SESSION_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingText="Salvando…">{submitLabel}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
