import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CharacterWizard } from "@/features/characters/CharacterWizard";
import { getCharacter } from "@/features/characters/queries";
import { ownerCanEdit } from "@/features/characters/schema";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Editar personagem" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salvo?: string }>;
};

export default async function EditarPersonagemPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const { session, supabase } = await requireSession(`/personagens/${id}/editar`);
  const found = await getCharacter(supabase, id);
  if (!found || found.character.ownerId !== session.userId) notFound();

  const { character, ruleset, limits } = found;
  // Com o mestre (em revisão ou aprovada) a ficha só se lê; a página da ficha explica o porquê.
  if (!ownerCanEdit(character.status)) redirect(`/personagens/${id}`);

  return (
    <div className="py-10">
      <header className="mb-8">
        <Link
          href={`/personagens/${id}`}
          className="text-sm text-pergaminho/50 hover:text-pergaminho"
        >
          ← Ficha de {character.name}
        </Link>
        <h1 className="mt-3 font-display text-3xl sm:text-4xl">Editar {character.name}</h1>
        {character.campaignName && (
          <p className="mt-2 text-pergaminho/70">Mesa: {character.campaignName}</p>
        )}
        {character.status === "ajustes" && character.reviewNote && (
          <p className="mt-4 max-w-2xl whitespace-pre-line rounded-xl border border-ouro-400/30 bg-ouro-400/5 px-4 py-3 text-sm">
            <span className="font-medium text-ouro-400">Ajustes pedidos pelo mestre: </span>
            {character.reviewNote}
          </p>
        )}
      </header>
      <CharacterWizard
        target={{ kind: "edit", characterId: id }}
        ruleset={ruleset}
        limits={limits}
        note={limits.note || undefined}
        savedNotice={salvo === "1"}
        initial={{
          name: character.name,
          story: character.story,
          appearance: character.appearance,
          choices: character.choices,
        }}
      />
    </div>
  );
}
