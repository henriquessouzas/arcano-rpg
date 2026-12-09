import type { Metadata } from "next";
import { requireSession } from "@/lib/supabase/session";
import { CampaignForm } from "./CampaignForm";

export const metadata: Metadata = { title: "Nova campanha" };

export default async function NovaCampanhaPage() {
  await requireSession("/campanhas/nova");
  return (
    <section className="mx-auto max-w-lg py-12">
      <h1 className="font-display text-3xl">Nova campanha</h1>
      <p className="mt-2 text-pergaminho/70">
        Você entra como mestre. Depois, convide os jogadores pelo painel da campanha.
      </p>
      <div className="mt-8">
        <CampaignForm />
      </div>
    </section>
  );
}
