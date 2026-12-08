"use client";

import { useActionState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { saveProfile } from "./actions";

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, action] = useActionState(saveProfile, idle);
  return (
    <form action={action} className="grid gap-3">
      <Field label="Nome exibido para a mesa" name="display_name">
        <input
          name="display_name"
          defaultValue={displayName}
          required
          maxLength={60}
          className={inputClass}
        />
      </Field>
      <SubmitButton pendingText="Salvando…">Salvar</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
