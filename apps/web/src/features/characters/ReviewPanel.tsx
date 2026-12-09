"use client";

import { useActionState } from "react";
import { Field, FormMessage, idle, inputClass } from "@/components/form";
import { reviewCharacter } from "./actions";

/** Revisão do mestre: aprovar ou pedir ajustes, com nota para o jogador. */
export function ReviewPanel({ id, issueCount }: { id: string; issueCount: number }) {
  const [state, action, pending] = useActionState(reviewCharacter.bind(null, id), idle);
  return (
    <form
      action={action}
      className="grid gap-4 rounded-xl border border-arcano-400/30 bg-arcano-500/5 p-5"
    >
      <h2 className="font-display text-xl">Revisão do mestre</h2>
      <p className="-mt-2 text-sm text-pergaminho/60">
        Confira atributos, perícias e as técnicas na ficha abaixo. Aprovar libera a ficha inteira
        para a mesa, técnicas incluídas; “Pedir ajustes” devolve ao jogador com a sua nota.
      </p>
      {issueCount > 0 && (
        <p className="text-sm text-ouro-400">
          O motor de regras aponta {issueCount} aviso(s) abaixo. Você pode aprovar mesmo assim.
        </p>
      )}
      <Field label="Nota para o jogador" name="note" error={state.fields?.note}>
        <textarea
          name="note"
          rows={3}
          maxLength={2000}
          className={inputClass}
          placeholder="Obrigatória ao pedir ajustes."
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          name="decision"
          value="aprovar"
          disabled={pending}
          className="press rounded-full bg-emerald-500/80 px-5 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"
        >
          Aprovar
        </button>
        <button
          type="submit"
          name="decision"
          value="ajustes"
          disabled={pending}
          className="press rounded-md border border-ouro-400/50 px-5 py-2 text-sm text-ouro-400 hover:bg-ouro-400/10 disabled:opacity-50"
        >
          Pedir ajustes
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
