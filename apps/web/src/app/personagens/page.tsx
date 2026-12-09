import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary } from "@/components/styles";
import { Portrait } from "@/features/appearance/Portrait";
import { listMyCharacters } from "@/features/characters/queries";
import { StatusBadge } from "@/features/characters/StatusBadge";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Meus personagens" };

export default async function PersonagensPage() {
  const { session, supabase } = await requireSession("/personagens");
  const characters = await listMyCharacters(supabase, session.userId);

  return (
    <div className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Meus personagens</h1>
          <p className="mt-2 text-pergaminho/70">
            Os das suas mesas e os livres. Para criar numa mesa, abra a mesa.
          </p>
        </div>
        <Link href="/personagens/novo" className={buttonPrimary}>
          Novo personagem livre
        </Link>
      </header>

      {characters.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-pergaminho/15 p-8 text-center text-pergaminho/60">
          Nenhum personagem ainda.
        </p>
      ) : (
        <ul className="stagger mt-8 grid gap-3 sm:grid-cols-2">
          {characters.map((c) => (
            <li key={c.id}>
              <Link
                href={`/personagens/${c.id}`}
                className="lift flex gap-4 card rounded-xl p-4 hover:border-pergaminho/25"
              >
                <Portrait appearance={c.appearance} name={c.name} className="size-16" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate font-display text-lg">{c.name}</span>
                    <StatusBadge status={c.status} livre={!c.campaignId} />
                  </div>
                  <p className="mt-1 text-sm text-pergaminho/50">
                    {c.campaignName ?? "Personagem livre"}
                  </p>
                  {c.story.concept && (
                    <p className="mt-2 line-clamp-2 text-sm text-pergaminho/70">
                      {c.story.concept}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
