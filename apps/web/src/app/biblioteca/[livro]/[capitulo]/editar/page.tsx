import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChapterEditor } from "@/features/library/ChapterEditor";
import { getBook, getChapter, isLibraryEditor } from "@/features/library/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Editar capítulo" };

type Props = { params: Promise<{ livro: string; capitulo: string }> };

export default async function EditarCapituloPage({ params }: Props) {
  const { livro, capitulo } = await params;
  const { session, supabase } = await requireSession(`/biblioteca/${livro}/${capitulo}/editar`);
  const [found, editor] = await Promise.all([
    getBook(supabase, livro),
    isLibraryEditor(supabase, session.userId),
  ]);
  if (!found || !editor) notFound();
  const chapter = await getChapter(supabase, found.book.id, capitulo);
  if (!chapter) notFound();
  const { book } = found;

  return (
    <div className="py-10">
      <Link
        href={`/biblioteca/${book.slug}/${chapter.slug}`}
        className="text-sm text-pergaminho/50 hover:text-pergaminho"
      >
        ← {chapter.title}
      </Link>
      <h1 className="mt-2 mb-6 font-display text-3xl">Editar capítulo</h1>
      <ChapterEditor
        bookSlug={book.slug}
        bookTitle={book.title}
        pageId={chapter.id}
        initial={{
          title: chapter.title,
          slug: chapter.slug,
          body: chapter.body,
          audience: chapter.audience,
          position: chapter.position,
        }}
      />
    </div>
  );
}
