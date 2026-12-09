"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { inviteCodeFrom, MODE_COOKIE, MODE_HOME, parseMode } from "./model";

/** Troca de área e leva para o início dela. */
export async function setMode(formData: FormData): Promise<void> {
  const mode = parseMode(String(formData.get("mode") ?? ""));
  (await cookies()).set(MODE_COOKIE, mode, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  redirect(MODE_HOME[mode]);
}

/** "Entrar numa mesa": aceita o link ou o código do convite e abre a página do convite. */
export async function openInvite(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = inviteCodeFrom(String(formData.get("invite") ?? ""));
  if (!code) {
    return {
      status: "error",
      message: "Cole o link que o mestre mandou (ou só o código do fim dele).",
    };
  }
  redirect(`/convite/${code}`);
}
