"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { campaignFormSchema, fieldErrors, formFields } from "./schema";

/**
 * Cria a campanha e leva o mestre ao painel dela.
 * O id é gerado aqui: com `insert ... returning`, a RLS de leitura recusaria a linha,
 * porque o dono só vira membro no gatilho que roda depois do insert.
 */
export async function createCampaign(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { session, supabase } = await requireSession("/campanhas/nova");
  const parsed = campaignFormSchema.safeParse(formFields(form, ["name", "description"]));
  if (!parsed.success) {
    return { status: "error", message: "Confira os campos.", fields: fieldErrors(parsed.error) };
  }

  const id = crypto.randomUUID();
  const { error } = await supabase.from("campaigns").insert({
    id,
    owner_id: session.userId,
    name: parsed.data.name,
    description: parsed.data.description,
  });
  if (error)
    return { status: "error", message: "Não foi possível criar a campanha. Tente de novo." };

  redirect(`/campanhas/${id}`);
}
