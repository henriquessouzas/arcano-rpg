"use client";

import { useActionState } from "react";
import { FormMessage, idle, SubmitButton } from "@/components/form";
import { buttonGhost } from "@/components/styles";
import { publishRecap } from "./actions";

/** Publica o rascunho salvo do resumo para a mesa, ou recolhe o que já foi publicado. */
export function RecapControls({
  campaignId,
  sessionId,
  published,
}: {
  campaignId: string;
  sessionId: string;
  published: boolean;
}) {
  const [state, action] = useActionState(
    () => publishRecap(campaignId, sessionId, !published),
    idle,
  );
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <SubmitButton pendingText="Enviando…" className={published ? buttonGhost : undefined}>
        {published ? "Recolher resumo" : "Publicar resumo para a mesa"}
      </SubmitButton>
      {published && <span className="text-sm text-emerald-300">Publicado</span>}
      <FormMessage state={state} />
    </form>
  );
}
