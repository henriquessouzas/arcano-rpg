import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChapterEditor } from "@/features/library/ChapterEditor";
import { getBook, isLibraryEditor } from "@/features/library/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Novo capítulo" };

type Props = { params: Promise<{ livro: string }> };

export default async function NovoCapituloPage({ params }: Props) {
  const { livro } = await params;
  const { session, supabase } = await requireSession(`/biblioteca/${livro}/editar/novo`);
  const [found, editor] = await Promise.all([
    getBook(supabase, livro),
    isLibraryEditor(supabase, session.userId),
  ]);
  if (!found || !editor) notFound();
  const { book } = found;

  return (
    <div className="py-10">
      <Link
        href={`/biblioteca/${book.slug}`}
        className="text-sm text-pergaminho/50 hover:text-pergaminho"
      >
        ← {book.title}
      </Link>
      <h1 className="mt-2 mb-6 font-display text-3xl">Novo capítulo</h1>
      <ChapterEditor
        bookSlug={book.slug}
        bookTitle={book.title}
        pageId={null}
        initial={{ title: "", slug: "", body: "", audience: book.audience, position: 0 }}
      />
    </div>
  );
}
