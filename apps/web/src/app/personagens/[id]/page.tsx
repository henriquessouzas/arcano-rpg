import { validateCharacter } from "@arcano/rules";
import type { Metadata } from "next";
import Link from "next/link";
import { Portrait } from "@/features/appearance/Portrait";
import { notFound } from "next/navigation";
import { getCampaign } from "@/features/campaigns/queries";
import { isGameMaster } from "@/features/campaigns/schema";
import { IssueList } from "@/features/character-wizard/steps";
import { CharacterSheet } from "@/features/characters/CharacterSheet";
import { creationIssues } from "@/features/characters/creation-rules";
import { OwnerActions } from "@/features/characters/OwnerActions";
import { getCharacter } from "@/features/characters/queries";
import { ReviewPanel } from "@/features/characters/ReviewPanel";
import { StatusBadge } from "@/features/characters/StatusBadge";
import { SaveAsTemplate } from "@/features/templates/SaveAsTemplate";
import { CharacterNotes } from "@/features/notes/CharacterNotes";
import { listNotes } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await requireSession(`/personagens/${id}`);
  const found = await getCharacter(supabase, id);
  return { title: found?.character.name ?? "Personagem" };
}

export default async function PersonagemPage({ params }: Props) {
  const { id } = await params;
  const { session, supabase } = await requireSession(`/personagens/${id}`);
  const found = await getCharacter(supabase, id);
  if (!found) notFound();

  const { character, ruleset, limits } = found;
  const owner = character.ownerId === session.userId;
  const campaign = character.campaignId
    ? await getCampaign(supabase, character.campaignId, session.userId)
    : null;
  const gm = isGameMaster(campaign?.role);
  const issues = [
    ...validateCharacter(ruleset, character.choices),
    ...creationIssues(limits, ruleset, character.choices),
  ];
  const showIssues = (owner || gm) && character.status !== "aprovado";
  const notes = owner
    ? (await listNotes(supabase, session.userId)).filter((n) => n.characterId === id && n.mine)
    : [];

  return (
    <div className="grid gap-6 py-12">
      <header>
        <Link
          href={character.campaignId ? `/campanhas/${character.campaignId}` : "/personagens"}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← {character.campaignName ?? "Meus personagens"}
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <Portrait
            appearance={character.appearance}
            name={character.name}
            className="size-28 sm:size-36"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl sm:text-4xl">{character.name}</h1>
              <StatusBadge status={character.status} livre={!character.campaignId} />
            </div>
            <p className="mt-1 text-sm text-pergaminho/50">
              {owner ? "Seu personagem" : `De ${character.ownerName ?? "um jogador"}`}
              {character.campaignName ? ` · ${character.campaignName}` : " · personagem livre"}
            </p>
            {character.story.concept && (
              <p className="mt-3 max-w-2xl italic text-pergaminho/70">
                “{character.story.concept}”
              </p>
            )}
          </div>
        </div>
      </header>

      {character.reviewNote && (owner || gm) && (
        <p className="max-w-3xl whitespace-pre-line rounded-xl border border-ouro-400/30 bg-ouro-400/5 px-4 py-3 text-sm">
          <span className="font-medium text-ouro-400">Nota do mestre: </span>
          {character.reviewNote}
        </p>
      )}

      {owner && (
        <OwnerActions
          key={character.status}
          id={id}
          status={character.status}
          inCampaign={character.campaignId !== null}
          ready={!issues.some((i) => i.severity === "erro")}
        />
      )}
      {owner && character.status === "pendente" && (
        <p className="text-sm text-pergaminho/60">
          Com o mestre para revisão. Ele aprova a ficha inteira, técnicas incluídas, ou pede ajustes
          com uma nota.
        </p>
      )}

      {gm && character.status === "pendente" && <ReviewPanel id={id} issueCount={issues.length} />}

      {gm && <SaveAsTemplate characterId={id} />}

      {showIssues && <IssueList issues={issues} />}

      <CharacterSheet character={character} ruleset={ruleset} />

      {owner && <CharacterNotes characterId={id} notes={notes} />}
    </div>
  );
}
