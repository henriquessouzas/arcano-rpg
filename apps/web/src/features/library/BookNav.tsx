import Link from "next/link";
import type { Book, ChapterSummary } from "./queries";

export function AudienceBadge({ audience }: { audience: "todos" | "mestres" }) {
  if (audience === "todos") return null;
  return (
    <span className="rounded-full border border-ouro-400/40 bg-ouro-400/10 px-2 py-0.5 text-xs text-ouro-400">
      Só mestres
    </span>
  );
}

/** Capítulos do livro na lateral, com o atual marcado. */
export function BookNav({
  book,
  chapters,
  current,
}: {
  book: Book;
  chapters: readonly ChapterSummary[];
  current?: string;
}) {
  return (
    <nav aria-label={`Capítulos de ${book.title}`} className="text-sm">
      <Link
        href={`/biblioteca/${book.slug}`}
        className="font-display text-lg text-arcano-300 hover:text-pergaminho"
      >
        {book.title}
      </Link>
      <ol className="mt-3 grid gap-0.5">
        {chapters.map((c) => {
          const active = c.slug === current;
          return (
            <li key={c.id}>
              <Link
                href={`/biblioteca/${book.slug}/${c.slug}`}
                aria-current={active ? "page" : undefined}
                className={`block rounded-lg px-3 py-1.5 ${
                  active
                    ? "bg-arcano-500/20 text-pergaminho"
                    : "text-pergaminho/60 hover:bg-pergaminho/5 hover:text-pergaminho"
                }`}
              >
                {c.title}
                {c.audience === "mestres" && (
                  <span className="ml-1 text-ouro-400" title="Só mestres">
                    ✦
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
