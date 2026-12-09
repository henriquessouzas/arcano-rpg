"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { buttonGhost, FormMessage, idle, SubmitButton } from "@/components/form";
import { deleteCharacter, submitCharacter, withdrawCharacter } from "./actions";
import { ownerCanEdit, type CharacterStatus } from "./schema";

/** O que o dono pode fazer com a ficha em cada estado. */
export function OwnerActions({
  id,
  status,
  inCampaign,
  ready,
}: {
  id: string;
  status: CharacterStatus;
  inCampaign: boolean;
  ready: boolean;
}) {
  const [state, submit] = useActionState(submitCharacter.bind(null, id), idle);
  const editable = ownerCanEdit(status);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {editable && (
        <Link href={`/personagens/${id}/editar`} className={buttonGhost}>
          Editar
        </Link>
      )}
      {editable && inCampaign && (
        <form action={submit} className="flex items-center gap-3">
          <SubmitButton pendingText="Enviando…">
            {status === "ajustes" ? "Reenviar ao mestre" : "Enviar ao mestre"}
          </SubmitButton>
          {ready && state.status === "idle" && (
            <span className="text-sm text-pergaminho/50">
              O mestre revisa a ficha e as técnicas juntas.
            </span>
          )}
          {!ready && state.status === "idle" && (
            <span className="text-sm text-pergaminho/50">Há pendências nas regras.</span>
          )}
          <FormMessage state={state} />
        </form>
      )}
      {status === "pendente" && (
        <form action={withdrawCharacter.bind(null, id)}>
          <button type="submit" className={buttonGhost}>
            Retirar envio para editar
          </button>
        </form>
      )}
      <form action={deleteCharacter.bind(null, id)} className="ml-auto">
        <ConfirmButton confirmText="Apagar de vez">Apagar personagem</ConfirmButton>
      </form>
    </div>
  );
}
