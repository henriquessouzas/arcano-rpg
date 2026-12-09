import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonGhost } from "@/components/styles";
import { AudienceBadge, BookNav } from "@/features/library/BookNav";
import { Markdown } from "@/features/library/Markdown";
import { getBook, getChapter, isLibraryEditor } from "@/features/library/queries";
import { headingsOf } from "@/features/library/text";
import { requireSession } from "@/lib/supabase/session";

type Props = { params: Promise<{ livro: string; capitulo: string }> };

async function load(livro: string, capitulo: string) {
  const { session, supabase } = await requireSession(`/biblioteca/${livro}/${capitulo}`);
  const found = await getBook(supabase, livro);
  if (!found) return null;
  const [chapter, editor] = await Promise.all([
    getChapter(supabase, found.book.id, capitulo),
    isLibraryEditor(supabase, session.userId),
  ]);
  return chapter ? { ...found, chapter, editor } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { livro, capitulo } = await params;
  const data = await load(livro, capitulo);
  return { title: data ? `${data.chapter.title} · ${data.book.title}` : "Biblioteca" };
}

export default async function CapituloPage({ params }: Props) {
  const { livro, capitulo } = await params;
  const data = await load(livro, capitulo);
  if (!data) notFound();
  const { book, chapters, chapter, editor } = data;
  const at = chapters.findIndex((c) => c.id === chapter.id);
  const prev = chapters[at - 1];
  const next = chapters[at + 1];
  const sections = headingsOf(chapter.body);
  const updated = new Date(chapter.updatedAt).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="grid gap-8 py-10 lg:grid-cols-[14rem_1fr] xl:grid-cols-[14rem_1fr_13rem]">
      <aside className="hidden lg:block">
        <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto pr-2">
          <BookNav book={book} chapters={chapters} current={chapter.slug} />
        </div>
      </aside>

      <article className="min-w-0">
        <nav className="text-sm text-pergaminho/50">
          <Link href="/biblioteca" className="hover:text-pergaminho">
            Biblioteca
          </Link>
          {" / "}
          <Link href={`/biblioteca/${book.slug}`} className="hover:text-pergaminho">
            {book.title}
          </Link>
        </nav>
        <header className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl">{chapter.title}</h1>
            <p className="mt-2 flex items-center gap-2 text-xs text-pergaminho/40">
              Atualizado em {updated}
              <AudienceBadge audience={chapter.audience} />
            </p>
          </div>
          {editor && (
            <Link href={`/biblioteca/${book.slug}/${chapter.slug}/editar`} className={buttonGhost}>
              Editar
            </Link>
          )}
        </header>

        {sections.length > 2 && (
          <details className="mt-6 rounded-xl border border-pergaminho/10 p-3 text-sm xl:hidden">
            <summary className="cursor-pointer text-pergaminho/70">Nesta página</summary>
            <SectionList sections={sections} />
          </details>
        )}

        {chapter.body.trim() ? (
          <Markdown source={chapter.body} />
        ) : (
          <p className="mt-6 text-pergaminho/50">Capítulo ainda sem texto.</p>
        )}

        <nav
          aria-label="Capítulos vizinhos"
          className="mt-12 grid gap-3 border-t border-pergaminho/10 pt-6 sm:grid-cols-2"
        >
          {prev ? (
            <Link
              href={`/biblioteca/${book.slug}/${prev.slug}`}
              className="rounded-xl border border-pergaminho/10 p-3 hover:border-pergaminho/25"
            >
              <span className="block text-xs text-pergaminho/40">← Anterior</span>
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={`/biblioteca/${book.slug}/${next.slug}`}
              className="rounded-xl border border-pergaminho/10 p-3 text-right hover:border-pergaminho/25"
            >
              <span className="block text-xs text-pergaminho/40">Próximo →</span>
              {next.title}
            </Link>
          )}
        </nav>
      </article>

      {sections.length > 0 && (
        <aside className="hidden xl:block">
          <div className="sticky top-6 text-sm">
            <p className="text-xs uppercase tracking-wider text-pergaminho/40">Nesta página</p>
            <SectionList sections={sections} />
          </div>
        </aside>
      )}
    </div>
  );
}

function SectionList({ sections }: { sections: ReturnType<typeof headingsOf> }) {
  return (
    <ul className="mt-2 grid gap-1">
      {sections.map((s) => (
        <li key={s.id} className={s.depth === 3 ? "pl-3" : ""}>
          <a href={`#${s.id}`} className="text-pergaminho/60 hover:text-pergaminho">
            {s.text}
          </a>
        </li>
      ))}
    </ul>
  );
}
