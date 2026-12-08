"use client";

import { useActionState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { createCampaign } from "@/features/campaigns/actions";

export function CampaignForm() {
  const [state, action] = useActionState(createCampaign, idle);
  const error = (name: string) => state.fields?.[name];

  return (
    <form action={action} className="grid gap-4">
      <Field label="Nome da campanha" name="name" error={error("name")}>
        <input
          name="name"
          required
          maxLength={120}
          aria-invalid={!!error("name")}
          aria-describedby={error("name") ? "name-erro" : undefined}
          className={inputClass}
        />
      </Field>
      <Field label="Descrição (opcional)" name="description" error={error("description")}>
        <textarea name="description" rows={4} maxLength={2000} className={inputClass} />
      </Field>
      <SubmitButton pendingText="Criando…">Criar campanha</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
