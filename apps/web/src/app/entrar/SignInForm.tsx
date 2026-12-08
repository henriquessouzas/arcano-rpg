"use client";

import { useActionState } from "react";
import { sendMagicLink, type SignInState } from "./actions";

const initial: SignInState = { status: "idle" };

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(sendMagicLink, initial);

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-sm text-white/70">E-mail</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="mt-1 w-full rounded-lg border border-white/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="press rounded-full bg-arcano-500 px-5 py-2 font-medium hover:bg-arcano-400 disabled:opacity-50"
      >
        {pending ? "Enviando…" : "Receber link de acesso"}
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
