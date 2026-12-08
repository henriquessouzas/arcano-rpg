"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "./actions";

const initial: ProfileState = { status: "idle" };

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, action, pending] = useActionState(saveProfile, initial);
  return (
    <form action={action} className="grid gap-3">
      <label className="block">
        <span className="text-sm text-white/70">Nome exibido para a mesa</span>
        <input
          name="display_name"
          defaultValue={displayName}
          required
          maxLength={60}
          className="mt-1 w-full rounded-lg border border-white/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="press justify-self-start rounded-full bg-arcano-500 px-5 py-2 text-sm font-medium hover:bg-arcano-400 disabled:opacity-50"
      >
        {pending ? "Salvando…" : "Salvar"}
      </button>
      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error" ? "text-sm text-sangue-400" : "text-sm text-emerald-300"
          }
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
