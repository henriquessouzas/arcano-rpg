"use client";

import { useActionState } from "react";
import { buttonGhost, Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { deleteChapter, importChapters, moveChapter, saveBook } from "./actions";

/** Importar um Markdown grande: um capítulo por título `#`. */
export function ImportForm({ bookSlug }: { bookSlug: string }) {
  const [state, action] = useActionState(importChapters.bind(null, bookSlug), idle);
  return (
    <form action={action} className="grid gap-4">
      <p className="text-sm text-pergaminho/60">
        Cada título de nível 1 (<code className="rounded bg-pergaminho/10 px-1"># Título</code>)
        vira um capítulo, no fim do livro. O que vier antes do primeiro título vira
        &quot;Introdução&quot;.
      </p>
      <Field label="Arquivo .md ou .txt" name="file">
        <input
          type="file"
          name="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="mt-1 block text-sm"
        />
      </Field>
      <Field label="Ou cole o texto" name="markdown">
        <textarea name="markdown" rows={8} className={`${inputClass} font-mono text-sm`} />
      </Field>
      <Field label="Quem lê os capítulos importados" name="audience">
        <select name="audience" defaultValue="todos" className={`${inputClass} max-w-xs`}>
          <option value="todos">Todos</option>
          <option value="mestres">Só mestres</option>
        </select>
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Importando…">Importar</SubmitButton>
    </form>
  );
}

export function BookForm({
  bookSlug,
  title,
  summary,
}: {
  bookSlug: string;
  title: string;
  summary: string;
}) {
  const [state, action] = useActionState(saveBook.bind(null, bookSlug), idle);
  return (
    <form action={action} className="grid gap-4">
      <Field label="Título do livro" name="title">
        <input name="title" defaultValue={title} maxLength={120} className={inputClass} />
      </Field>
      <Field label="Resumo" name="summary">
        <textarea
          name="summary"
          defaultValue={summary}
          maxLength={1000}
          rows={3}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Salvando…" className={buttonGhost}>
        Salvar livro
      </SubmitButton>
    </form>
  );
}

const small =
  "press rounded-md border border-pergaminho/15 px-3 py-1 text-xs hover:border-pergaminho/30 disabled:opacity-40";

/** Subir, descer e apagar um capítulo. Apagar pede confirmação. */
export function ChapterTools({
  bookSlug,
  pageId,
  title,
  first,
  last,
}: {
  bookSlug: string;
  pageId: string;
  title: string;
  first: boolean;
  last: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <form action={moveChapter.bind(null, bookSlug, pageId, -1)}>
        <button type="submit" className={small} disabled={first} aria-label={`Subir ${title}`}>
          ↑
        </button>
      </form>
      <form action={moveChapter.bind(null, bookSlug, pageId, 1)}>
        <button type="submit" className={small} disabled={last} aria-label={`Descer ${title}`}>
          ↓
        </button>
      </form>
      <form
        action={deleteChapter.bind(null, bookSlug, pageId)}
        onSubmit={(e) => {
          if (!confirm(`Apagar o capítulo "${title}"? Não dá para desfazer.`)) e.preventDefault();
        }}
      >
        <button type="submit" className={`${small} text-sangue-400 hover:border-sangue-400`}>
          Apagar
        </button>
      </form>
    </div>
  );
}
