import type { Metadata } from "next";
import Link from "next/link";
import { inputClass } from "@/components/styles";
import { AudienceBadge } from "@/features/library/BookNav";
import { listBooks, searchLibrary } from "@/features/library/queries";
import { snippetParts } from "@/features/library/text";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Biblioteca" };

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export default async function BibliotecaPage({ searchParams }: Props) {
  const { supabase } = await requireSession("/biblioteca");
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  const [books, hits] = await Promise.all([listBooks(supabase), searchLibrary(supabase, q)]);

  return (
    <div className="py-12">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl">Biblioteca</h1>
        <p className="mt-2 max-w-2xl text-white/70">
          As regras, o livro do mestre e a história do mundo, sempre na versão mais recente.
        </p>
      </header>

      <form role="search" action="/biblioteca" className="mt-8 flex max-w-xl gap-2">
        <label className="flex-1">
          <span className="sr-only">Buscar na biblioteca</span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={200}
            placeholder="Buscar: síntese, recarga, Exaustão…"
            className={`${inputClass} mt-0`}
          />
        </label>
        <button
          type="submit"
          className="press rounded-full bg-arcano-500 px-5 text-sm hover:bg-arcano-400"
        >
          Buscar
        </button>
      </form>

      {q && (
        <section aria-labelledby="resultados" className="mt-8">
          <h2 id="resultados" className="text-sm uppercase tracking-wider text-white/40">
            {hits.length === 0
              ? `Nada encontrado para "${q}"`
              : `${hits.length} resultado${hits.length === 1 ? "" : "s"} para "${q}"`}
          </h2>
          <ul className="mt-3 grid gap-3">
            {hits.map((hit) => (
              <li key={hit.pageId}>
                <Link
                  href={`/biblioteca/${hit.bookSlug}/${hit.pageSlug}`}
                  className="lift block rounded-2xl border border-white/10 bg-breu-900/70 p-4 hover:border-white/25"
                >
                  <span className="text-xs text-white/40">{hit.bookTitle}</span>
                  <span className="block font-display text-lg">{hit.pageTitle}</span>
                  <span className="mt-1 block text-sm text-white/70">
                    {snippetParts(hit.snippet).map((part, i) =>
                      part.hit ? (
                        <mark key={i} className="rounded bg-ouro-400/20 px-0.5 text-ouro-400">
                          {part.text}
                        </mark>
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((book) => (
          <li key={book.id}>
            <Link
              href={`/biblioteca/${book.slug}`}
              className="lift flex h-full flex-col rounded-2xl border border-white/10 bg-breu-900/70 p-5 hover:border-white/25"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="font-display text-xl">{book.title}</span>
                <AudienceBadge audience={book.audience} />
              </span>
              <span className="mt-2 text-sm text-white/60">{book.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
