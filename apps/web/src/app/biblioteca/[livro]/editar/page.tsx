import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookForm, ImportForm } from "@/features/library/EditorForms";
import { getBook, isLibraryEditor } from "@/features/library/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Editar livro" };

type Props = { params: Promise<{ livro: string }> };

export default async function EditarLivroPage({ params }: Props) {
  const { livro } = await params;
  const { session, supabase } = await requireSession(`/biblioteca/${livro}/editar`);
  const [found, editor] = await Promise.all([
    getBook(supabase, livro),
    isLibraryEditor(supabase, session.userId),
  ]);
  if (!found || !editor) notFound();
  const { book } = found;

  return (
    <div className="grid max-w-3xl gap-8 py-12">
      <header>
        <Link href={`/biblioteca/${book.slug}`} className="text-sm text-white/50 hover:text-white">
          ← {book.title}
        </Link>
        <h1 className="mt-2 font-display text-3xl">Editar livro</h1>
      </header>
      <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-6">
        <h2 className="font-display text-xl">Importar capítulos</h2>
        <div className="mt-4">
          <ImportForm bookSlug={book.slug} />
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-breu-900/70 p-6">
        <h2 className="font-display text-xl">Título e resumo</h2>
        <div className="mt-4">
          <BookForm bookSlug={book.slug} title={book.title} summary={book.summary} />
        </div>
      </section>
    </div>
  );
}
