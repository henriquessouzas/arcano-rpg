import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Toda leitura passa pela RLS: o banco decide quais livros e capítulos o usuário vê.

export type Audience = "todos" | "mestres";

export interface Book {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly audience: Audience;
  readonly position: number;
}

export interface ChapterSummary {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly audience: Audience;
  readonly position: number;
  readonly updatedAt: string;
}

export interface Chapter extends ChapterSummary {
  readonly bookId: string;
  readonly body: string;
}

export interface SearchHit {
  readonly pageId: string;
  readonly bookSlug: string;
  readonly bookTitle: string;
  readonly pageSlug: string;
  readonly pageTitle: string;
  readonly snippet: string;
}

const fail = (what: string, message: string) => new Error(`Falha ao carregar ${what}: ${message}`);

interface BookRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  audience: Audience;
  position: number;
}
const toBook = (r: BookRow): Book => ({ ...r });

interface PageRow {
  id: string;
  book_id: string;
  slug: string;
  title: string;
  audience: Audience;
  position: number;
  updated_at: string;
  body?: string;
}
const toSummary = (r: PageRow): ChapterSummary => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  audience: r.audience,
  position: r.position,
  updatedAt: r.updated_at,
});

const PAGE_COLUMNS = "id, book_id, slug, title, audience, position, updated_at";

export async function listBooks(supabase: SupabaseClient): Promise<Book[]> {
  const { data, error } = await supabase
    .from("library_books")
    .select("id, slug, title, summary, audience, position")
    .order("position")
    .returns<BookRow[]>();
  if (error) throw fail("os livros", error.message);
  return data.map(toBook);
}

/** Livro e a lista de capítulos (sem o texto), ou null se não existe ou não pode ser lido. */
export async function getBook(
  supabase: SupabaseClient,
  slug: string,
): Promise<{ book: Book; chapters: ChapterSummary[] } | null> {
  const { data: book, error } = await supabase
    .from("library_books")
    .select("id, slug, title, summary, audience, position")
    .eq("slug", slug)
    .maybeSingle<BookRow>();
  if (error) throw fail("o livro", error.message);
  if (!book) return null;
  const { data: pages, error: pagesError } = await supabase
    .from("library_pages")
    .select(PAGE_COLUMNS)
    .eq("book_id", book.id)
    .order("position")
    .order("title")
    .returns<PageRow[]>();
  if (pagesError) throw fail("os capítulos", pagesError.message);
  return { book: toBook(book), chapters: pages.map(toSummary) };
}

export async function getChapter(
  supabase: SupabaseClient,
  bookId: string,
  slug: string,
): Promise<Chapter | null> {
  const { data, error } = await supabase
    .from("library_pages")
    .select(`${PAGE_COLUMNS}, body`)
    .eq("book_id", bookId)
    .eq("slug", slug)
    .maybeSingle<PageRow>();
  if (error) throw fail("o capítulo", error.message);
  return data ? { ...toSummary(data), bookId: data.book_id, body: data.body ?? "" } : null;
}

/** O usuário pode escrever na biblioteca? A RLS só mostra a própria linha de editor. */
export async function isLibraryEditor(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("library_editors")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

interface SearchRow {
  page_id: string;
  book_slug: string;
  book_title: string;
  page_slug: string;
  page_title: string;
  snippet: string;
}

export async function searchLibrary(supabase: SupabaseClient, q: string): Promise<SearchHit[]> {
  const query = q.trim().slice(0, 200);
  if (!query) return [];
  const { data, error } = await supabase.rpc("search_library", { q: query });
  if (error) throw fail("a busca", error.message);
  return ((data ?? []) as SearchRow[]).map((r) => ({
    pageId: r.page_id,
    bookSlug: r.book_slug,
    bookTitle: r.book_title,
    pageSlug: r.page_slug,
    pageTitle: r.page_title,
    snippet: r.snippet,
  }));
}
