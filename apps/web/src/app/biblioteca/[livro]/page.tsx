import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonGhost, buttonPrimary } from "@/components/styles";
import { AudienceBadge } from "@/features/library/BookNav";
import { ChapterTools } from "@/features/library/EditorForms";
import { getBook, isLibraryEditor } from "@/features/library/queries";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ livro: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { livro } = await params;
  const { supabase } = await requireSession(`/biblioteca/${livro}`);
  return { title: (await getBook(supabase, livro))?.book.title ?? "Biblioteca" };
}

export default async function LivroPage({ params }: Props) {
  const { livro } = await params;
  const { session, supabase } = await requireSession(`/biblioteca/${livro}`);
  const [found, editor] = await Promise.all([
    getBook(supabase, livro),
    isLibraryEditor(supabase, session.userId),
  ]);
  if (!found) notFound();
  const { book, chapters } = found;

  return (
    <div className="py-12">
      <nav className="text-sm text-white/50">
        <Link href="/biblioteca" className="hover:text-white">
          Biblioteca
        </Link>
      </nav>
      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl sm:text-4xl">{book.title}</h1>
            <AudienceBadge audience={book.audience} />
          </div>
          {book.summary && <p className="mt-2 max-w-2xl text-white/70">{book.summary}</p>}
        </div>
        {editor && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/biblioteca/${book.slug}/editar/novo`} className={buttonPrimary}>
              Novo capítulo
            </Link>
            <Link href={`/biblioteca/${book.slug}/editar`} className={buttonGhost}>
              Importar e editar livro
            </Link>
          </div>
        )}
      </header>

      {chapters.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-white/15 p-8 text-center text-white/60">
          {editor
            ? "Livro vazio. Escreva o primeiro capítulo ou importe um arquivo Markdown."
            : "Este livro ainda não tem capítulos."}
        </p>
      ) : (
        <ol className="mt-8 grid gap-2">
          {chapters.map((c, i) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-breu-900/70 px-4 py-3"
            >
              <Link
                href={`/biblioteca/${book.slug}/${c.slug}`}
                className="flex min-w-0 flex-1 items-baseline gap-3 hover:text-arcano-300"
              >
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-white/40">
                  {i + 1}
                </span>
                <span className="truncate font-display text-lg">{c.title}</span>
                <AudienceBadge audience={c.audience} />
              </Link>
              {editor && (
                <ChapterTools
                  bookSlug={book.slug}
                  pageId={c.id}
                  title={c.title}
                  first={i === 0}
                  last={i === chapters.length - 1}
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
