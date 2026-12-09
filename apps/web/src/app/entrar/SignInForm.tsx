"use client";

import { useActionState } from "react";
import {
  buttonPrimary,
  Field,
  FormMessage,
  idle,
  inputClass,
  SubmitButton,
} from "@/components/form";
import { sendMagicLink } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(sendMagicLink, idle);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="E-mail" name="email">
        <input type="email" name="email" required autoComplete="email" className={inputClass} />
      </Field>
      <SubmitButton pendingText="Enviando…" className={`w-full ${buttonPrimary}`}>
        Receber link de acesso
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
