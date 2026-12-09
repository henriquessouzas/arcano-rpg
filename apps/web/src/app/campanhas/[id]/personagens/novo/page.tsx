import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { CharacterWizard } from "@/features/characters/CharacterWizard";
import { rulesFor } from "@/features/characters/queries";
import { listTemplates } from "@/features/templates/queries";
import { TemplatePicker } from "@/features/templates/TemplatePicker";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Novo personagem" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ modelo?: string | string[] }>;
};

export default async function NovoPersonagemDaMesaPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { modelo } = await searchParams;
  const { session, supabase } = await requireSession(`/campanhas/${id}/personagens/novo`);
  const campaign = await getCampaign(supabase, id, session.userId);
  if (!campaign) notFound();

  if (campaign.role === "observador") {
    return (
      <div className="py-12">
        <h1 className="font-display text-3xl">Observadores não criam personagens</h1>
        <p className="mt-2 text-pergaminho/70">Peça ao mestre o papel de jogador nesta mesa.</p>
        <Link href={`/campanhas/${id}`} className="mt-6 inline-block text-arcano-300">
          ← Voltar para {campaign.name}
        </Link>
      </div>
    );
  }

  const { ruleset, limits } = await rulesFor(supabase, id);
  const basePath = `/campanhas/${id}/personagens/novo`;
  const templates = await listTemplates(supabase, id, ruleset.ranks[0]?.key ?? "");
  const template = templates.find((t) => t.id === modelo) ?? null;
  return (
    <div className="py-10">
      <header className="mb-8">
        <Link
          href={`/campanhas/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {campaign.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl sm:text-4xl">Novo personagem</h1>
        <p className="mt-2 text-pergaminho/70">
          Com as regras desta mesa ({ruleset.name}).{" "}
          {limits.mode === "livre" ? "O mestre deu liberdade total." : ""}
        </p>
      </header>
      <TemplatePicker
        basePath={basePath}
        templates={templates}
        selected={template?.id ?? null}
        gm={isGameMaster(campaign.role)}
      />
      <CharacterWizard
        key={template?.id ?? "em-branco"}
        initial={template?.draft}
        target={{ kind: "create", campaignId: id }}
        ruleset={ruleset}
        limits={limits}
        note={limits.note || undefined}
      />
    </div>
  );
}
