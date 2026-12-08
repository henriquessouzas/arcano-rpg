"use client";

import { useActionState } from "react";
import { FormMessage, idle, SubmitButton } from "@/components/form";
import { acceptInvite } from "@/features/campaigns/actions";

export function AcceptForm({ code }: { code: string }) {
  const [state, action] = useActionState(acceptInvite.bind(null, code), idle);
  return (
    <form action={action} className="mt-8 grid justify-items-center gap-3">
      <SubmitButton pendingText="Entrando…">Entrar na campanha</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
