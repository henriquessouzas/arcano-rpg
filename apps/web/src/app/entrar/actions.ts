"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/next-path";
import { createSupabase } from "@/lib/supabase/server";

export interface SignInState {
  readonly status: "idle" | "sent" | "error";
  readonly message?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Envia um link mágico: sem senha para guardar, o e-mail é a prova de identidade. */
export async function sendMagicLink(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  if (!EMAIL.test(email)) return { status: "error", message: "Digite um e-mail válido." };

  const supabase = await createSupabase();
  if (!supabase)
    return { status: "error", message: "O login ainda não foi configurado neste ambiente." };

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const next = safeNextPath(form.get("next"));

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error)
    return {
      status: "error",
      message: "Não foi possível enviar o link. Tente de novo em instantes.",
    };
  return { status: "sent", message: `Enviamos um link para ${email}. Abra no mesmo navegador.` };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabase();
  await supabase?.auth.signOut();
  redirect("/");
}
