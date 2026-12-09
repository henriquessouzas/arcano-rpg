"use client";

import { useActionState } from "react";
import { buttonGhost, FormMessage, idle, SubmitButton } from "@/components/form";
import { saveCharacterAsTemplate } from "./actions";

/** Para o mestre: guardar esta ficha como ponto de partida para os jogadores da mesa. */
export function SaveAsTemplate({ characterId }: { characterId: string }) {
  const [state, action] = useActionState(() => saveCharacterAsTemplate(characterId), idle);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <SubmitButton pendingText="Salvando…" className={buttonGhost}>
        Salvar como modelo da mesa
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
