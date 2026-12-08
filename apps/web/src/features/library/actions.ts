"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/form";
import { requireSession } from "@/lib/supabase/session";
import { slugify, splitChapters, uniqueSlug } from "./text";

// A RLS só deixa editores escreverem; aqui só validamos o formato e damos mensagens claras.

const chapterSchema = z.object({
  title: z.string().trim().min(1, "Dê um título").max(160, "Título longo demais"),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífens")
    .or(z.literal("")),
  body: z.string().max(400_000, "Capítulo longo demais: divida em partes"),
  audience: z.enum(["todos", "mestres"]),
  position: z.coerce.number().int().min(0).max(100_000),
});

const RESERVED = ["editar"];

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

async function bookBySlug(slug: string) {
  const { session, supabase } = await requireSession(`/biblioteca/${slug}`);
  const { data: book } = await supabase
    .from("library_books")
    .select("id, slug")
    .eq("slug", slug)
    .maybeSingle<{ id: string; slug: string }>();
  return { session, supabase, book };
}

async function takenSlugs(
  supabase: Awaited<ReturnType<typeof bookBySlug>>["supabase"],
  bookId: string,
  except?: string,
) {
  const { data } = await supabase
    .from("library_pages")
    .select("id, slug, position")
    .eq("book_id", bookId)
    .returns<{ id: string; slug: string; position: number }[]>();
  const rows = (data ?? []).filter((r) => r.id !== except);
  return {
    // "editar" é rota de edição do livro, não pode virar endereço de capítulo
    slugs: [...RESERVED, ...rows.map((r) => r.slug)],
    nextPosition: rows.reduce((max, r) => Math.max(max, r.position), 0) + 1,
  };
}

/** Cria ou atualiza um capítulo. Sem `pageId`, cria no fim do livro. */
export async function saveChapter(
  bookSlug: string,
  pageId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { session, supabase, book } = await bookBySlug(bookSlug);
  if (!book) return { status: "error", message: "Livro não encontrado." };

  const parsed = chapterSchema.safeParse({
    title: text(form, "title"),
    slug: text(form, "slug"),
    body: text(form, "body").replace(/\r\n?/g, "\n"),
    audience: text(form, "audience") || "todos",
    position: text(form, "position") || "0",
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { status: "error", message: "Confira os campos.", fields };
  }
  const { title, body, audience } = parsed.data;
  const { slugs, nextPosition } = await takenSlugs(supabase, book.id, pageId ?? undefined);
  const wanted = parsed.data.slug || slugify(title);
  if (parsed.data.slug && slugs.includes(wanted)) {
    return {
      status: "error",
      message: "Confira os campos.",
      fields: {
        slug: RESERVED.includes(wanted)
          ? "Esse endereço é reservado"
          : "Já existe um capítulo com esse endereço",
      },
    };
  }
  const slug = uniqueSlug(wanted, slugs);
  const row = {
    title,
    slug,
    body,
    audience,
    updated_by: session.userId,
    position: pageId ? parsed.data.position : nextPosition,
  };

  const { error } = pageId
    ? await supabase.from("library_pages").update(row).eq("id", pageId).eq("book_id", book.id)
    : await supabase.from("library_pages").insert({ ...row, book_id: book.id });
  if (error) {
    return {
      status: "error",
      message:
        error.code === "42501"
          ? "Só editores da biblioteca podem escrever."
          : "Não foi possível salvar.",
    };
  }
  revalidatePath(`/biblioteca/${book.slug}`, "layout");
  redirect(`/biblioteca/${book.slug}/${slug}`);
}

/** Apaga um capítulo e volta para o livro. */
export async function deleteChapter(bookSlug: string, pageId: string): Promise<void> {
  const { supabase, book } = await bookBySlug(bookSlug);
  if (!book) redirect("/biblioteca");
  await supabase.from("library_pages").delete().eq("id", pageId).eq("book_id", book.id);
  revalidatePath(`/biblioteca/${book.slug}`, "layout");
  redirect(`/biblioteca/${book.slug}`);
}

/** Troca a posição do capítulo com o vizinho de cima (-1) ou de baixo (+1). */
export async function moveChapter(bookSlug: string, pageId: string, delta: -1 | 1): Promise<void> {
  const { supabase, book } = await bookBySlug(bookSlug);
  if (!book) return;
  const { data } = await supabase
    .from("library_pages")
    .select("id, position, title")
    .eq("book_id", book.id)
    .order("position")
    .order("title")
    .returns<{ id: string; position: number }[]>();
  const list = data ?? [];
  const at = list.findIndex((p) => p.id === pageId);
  const other = list[at + delta];
  if (at < 0 || !other) return;
  // Renumera tudo em sequência para posições repetidas não travarem a troca.
  const order = list.map((p) => p.id);
  [order[at], order[at + delta]] = [order[at + delta]!, order[at]!];
  await Promise.all(
    order.map((id, i) =>
      supabase
        .from("library_pages")
        .update({ position: i + 1 })
        .eq("id", id)
        .eq("book_id", book.id),
    ),
  );
  revalidatePath(`/biblioteca/${book.slug}`, "layout");
}

/**
 * Importa um Markdown grande (colado ou de arquivo .md), um capítulo por título `#`,
 * no fim do livro. Endereços repetidos ganham sufixo.
 */
export async function importChapters(
  bookSlug: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { session, supabase, book } = await bookBySlug(bookSlug);
  if (!book) return { status: "error", message: "Livro não encontrado." };

  const file = form.get("file");
  const pasted = text(form, "markdown");
  const source =
    file instanceof File && file.size > 0
      ? file.size > 5_000_000
        ? null
        : await file.text()
      : pasted;
  if (source === null) return { status: "error", message: "Arquivo grande demais (máximo 5 MB)." };
  const chapters = splitChapters(source);
  if (chapters.length === 0)
    return {
      status: "error",
      message: "Nada para importar: cole o texto ou escolha um arquivo .md.",
    };
  if (chapters.length > 200)
    return { status: "error", message: "Mais de 200 capítulos: divida a importação." };
  const tooLong = chapters.find((c) => c.body.length > 400_000);
  if (tooLong)
    return { status: "error", message: `"${tooLong.title}" é longo demais: divida em partes.` };

  const audience = text(form, "audience") === "mestres" ? "mestres" : "todos";
  const { slugs, nextPosition } = await takenSlugs(supabase, book.id);
  const taken = [...slugs];
  const rows = chapters.map((c, i) => {
    const slug = uniqueSlug(slugify(c.title), taken);
    taken.push(slug);
    return {
      book_id: book.id,
      title: c.title,
      slug,
      body: c.body,
      audience,
      position: nextPosition + i,
      updated_by: session.userId,
    };
  });
  const { error } = await supabase.from("library_pages").insert(rows);
  if (error) {
    return {
      status: "error",
      message:
        error.code === "42501"
          ? "Só editores da biblioteca podem escrever."
          : "Não foi possível importar.",
    };
  }
  revalidatePath(`/biblioteca/${book.slug}`, "layout");
  return {
    status: "ok",
    message: `${rows.length} capítulo${rows.length === 1 ? "" : "s"} importado${rows.length === 1 ? "" : "s"}.`,
  };
}

const bookSchema = z.object({
  title: z.string().trim().min(1, "Dê um título").max(120),
  summary: z.string().trim().max(1000),
});

/** Título e resumo do livro. */
export async function saveBook(
  bookSlug: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { supabase, book } = await bookBySlug(bookSlug);
  if (!book) return { status: "error", message: "Livro não encontrado." };
  const parsed = bookSchema.safeParse({
    title: text(form, "title"),
    summary: text(form, "summary"),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  const { error } = await supabase.from("library_books").update(parsed.data).eq("id", book.id);
  if (error) return { status: "error", message: "Não foi possível salvar." };
  revalidatePath("/biblioteca", "layout");
  return { status: "ok", message: "Livro salvo." };
}
