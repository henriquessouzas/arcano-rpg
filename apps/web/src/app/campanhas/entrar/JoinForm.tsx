"use client";

import { useActionState } from "react";
import { FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { openInvite } from "@/features/mode/actions";

export function JoinForm() {
  const [state, action] = useActionState(openInvite, idle);
  return (
    <form action={action} className="mt-6 grid gap-3">
      <label className="grid gap-1 text-sm">
        Link ou código do convite
        <input
          name="invite"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://…/convite/AbC123"
          className={inputClass}
        />
      </label>
      <SubmitButton pendingText="Abrindo…">Ver convite</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
