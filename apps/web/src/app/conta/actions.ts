"use server";

import type { ActionState } from "@/components/form";
import { revalidatePath } from "next/cache";
import { createSupabase } from "@/lib/supabase/server";

/** Cria ou atualiza o perfil do usuário logado. A RLS garante que só o próprio perfil muda. */
export async function saveProfile(_prev: ActionState, form: FormData): Promise<ActionState> {
  const displayName = String(form.get("display_name") ?? "").trim();
  if (displayName.length < 1 || displayName.length > 60) {
    return { status: "error", message: "O nome precisa ter de 1 a 60 caracteres." };
  }

  const supabase = await createSupabase();
  const userId = supabase ? (await supabase.auth.getClaims()).data?.claims.sub : undefined;
  if (!supabase || !userId)
    return { status: "error", message: "Sua sessão expirou. Entre de novo." };

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, display_name: displayName }, { onConflict: "id" });
  if (error) return { status: "error", message: "Não foi possível salvar. Tente de novo." };

  revalidatePath("/", "layout");
  return { status: "ok", message: "Perfil salvo." };
}
