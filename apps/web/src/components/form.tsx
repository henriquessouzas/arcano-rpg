"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export const inputClass =
  "mt-1 w-full rounded-lg border border-white/15 bg-breu-950 px-3 py-2 outline-none focus:border-arcano-400";

export const buttonPrimary =
  "press rounded-full bg-arcano-500 px-5 py-2 text-sm font-medium hover:bg-arcano-400 disabled:opacity-50";

export const buttonGhost =
  "press rounded-full border border-white/15 px-5 py-2 text-sm hover:border-white/30 disabled:opacity-50";

/** Rótulo, campo e o erro daquele campo, ligado por aria-describedby. */
export function Field({
  label,
  name,
  error,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm text-white/70">{label}</span>
      {children}
      {error && (
        <span id={`${name}-erro`} className="mt-1 block text-sm text-sangue-400">
          {error}
        </span>
      )}
    </label>
  );
}

/** Botão de envio que se desativa enquanto a Server Action roda. */
export function SubmitButton({
  children,
  pendingText,
  className = buttonPrimary,
}: {
  children: ReactNode;
  pendingText: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`justify-self-start ${className}`}>
      {pending ? pendingText : children}
    </button>
  );
}

export interface ActionState {
  readonly status: "idle" | "ok" | "error";
  readonly message?: string;
  readonly fields?: Readonly<Record<string, string>>;
}

export const idle: ActionState = { status: "idle" };

/** Mensagem do resultado de uma ação: alerta para erro, status para sucesso. */
export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) return null;
  const error = state.status === "error";
  return (
    <p
      role={error ? "alert" : "status"}
      className={error ? "text-sm text-sangue-400" : "text-sm text-emerald-300"}
    >
      {state.message}
    </p>
  );
}
