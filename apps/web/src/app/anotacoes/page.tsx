import type { Metadata } from "next";
import Link from "next/link";
import { buttonPrimary, inputClass } from "@/components/styles";
import { listMyCampaigns } from "@/features/campaigns/queries";
import { filterNotes, type NoteFilter } from "@/features/notes/model";
import { NoteCard } from "@/features/notes/NoteCard";
import { listNotes } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Anotações" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function AnotacoesPage({ searchParams }: Props) {
  const params = await searchParams;
  const { session, supabase } = await requireSession("/anotacoes");
  const [notes, campaigns] = await Promise.all([
    listNotes(supabase, session.userId),
    listMyCampaigns(supabase, session.userId),
  ]);

  const author = one(params.de);
  const filter: NoteFilter = {
    q: one(params.q),
    campaignId: one(params.mesa),
    characterId: one(params.personagem),
    author: author === "minhas" || author === "compartilhadas" ? author : undefined,
  };
  const shown = filterNotes(notes, filter);
  const filtering = Boolean(filter.q || filter.campaignId || filter.characterId || filter.author);
  const newHref =
    filter.campaignId && filter.campaignId !== "fora"
      ? `/anotacoes/nova?mesa=${filter.campaignId}`
      : "/anotacoes/nova";

  return (
    <div className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Anotações</h1>
          <p className="mt-2 text-pergaminho/70">
            Suas anotações e as que a mesa compartilhou com você.
          </p>
        </div>
        <Link href={newHref} className={buttonPrimary}>
          Nova anotação
        </Link>
      </header>

      <form className="mt-8 grid gap-3 sm:grid-cols-[1fr_14rem_12rem_auto]" role="search">
        <label>
          <span className="sr-only">Buscar</span>
          <input
            name="q"
            type="search"
            defaultValue={filter.q}
            placeholder="Buscar no título e no texto"
            className={`${inputClass} mt-0`}
          />
        </label>
        <label>
          <span className="sr-only">Mesa</span>
          <select
            name="mesa"
            defaultValue={filter.campaignId ?? ""}
            className={`${inputClass} mt-0`}
          >
            <option value="">Todas as mesas</option>
            <option value="fora">Pessoais (fora de mesa)</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Autoria</span>
          <select name="de" defaultValue={filter.author ?? ""} className={`${inputClass} mt-0`}>
            <option value="">Todas</option>
            <option value="minhas">Escritas por mim</option>
            <option value="compartilhadas">Compartilhadas comigo</option>
          </select>
        </label>
        <button
          type="submit"
          className="press rounded-md border border-pergaminho/15 px-5 py-2 text-sm hover:border-pergaminho/30"
        >
          Filtrar
        </button>
      </form>

      {shown.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-pergaminho/15 p-8 text-center text-pergaminho/60">
          {filtering ? (
            <>
              Nada encontrado.{" "}
              <Link href="/anotacoes" className="text-arcano-300 hover:text-pergaminho">
                Limpar filtros
              </Link>
            </>
          ) : (
            "Nenhuma anotação ainda. Use para pistas, nomes, planos e o que seu personagem sabe."
          )}
        </p>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((n) => (
            <li key={n.id}>
              <NoteCard note={n} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
