"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, idle, inputClass, SubmitButton } from "@/components/form";
import { saveChapter } from "./actions";
import { Markdown } from "./Markdown";
import type { Audience } from "./queries";
import { slugify } from "./text";

export interface ChapterDraft {
  readonly title: string;
  readonly slug: string;
  readonly body: string;
  readonly audience: Audience;
  readonly position: number;
}

const HELP = [
  ["## Seção", "título que entra no sumário"],
  ["**negrito** e *itálico*", "ênfase"],
  ["- item", "lista"],
  ["| A | B |", "tabela (com |---|---| na 2ª linha)"],
  ["> texto", "destaque"],
  ["[texto](/biblioteca/...)", "link para outro capítulo"],
] as const;

/** Editor de capítulo: Markdown à esquerda, como vai ficar à direita. */
export function ChapterEditor({
  bookSlug,
  pageId,
  initial,
  bookTitle,
}: {
  bookSlug: string;
  pageId: string | null;
  initial: ChapterDraft;
  bookTitle: string;
}) {
  const [state, action] = useActionState(saveChapter.bind(null, bookSlug, pageId), idle);
  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const [body, setBody] = useState(initial.body);
  const [view, setView] = useState<"escrever" | "ver">("escrever");

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_16rem_12rem]">
        <Field label="Título" name="title" error={state.fields?.title}>
          <input
            name="title"
            required
            maxLength={160}
            className={inputClass}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="Endereço" name="slug" error={state.fields?.slug}>
          <input
            name="slug"
            maxLength={80}
            className={inputClass}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
          />
        </Field>
        <Field label="Quem lê" name="audience">
          <select name="audience" defaultValue={initial.audience} className={inputClass}>
            <option value="todos">Todos</option>
            <option value="mestres">Só mestres</option>
          </select>
        </Field>
      </div>
      <input type="hidden" name="position" value={initial.position} />
      <input type="hidden" name="body" value={body} />

      <div className="flex gap-2 lg:hidden" role="tablist" aria-label="Modo do editor">
        {(["escrever", "ver"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={view === mode}
            onClick={() => setView(mode)}
            className={`press rounded-md border px-4 py-1 text-sm ${
              view === mode
                ? "border-arcano-400 bg-arcano-500/20"
                : "border-pergaminho/15 text-pergaminho/60"
            }`}
          >
            {mode === "escrever" ? "Escrever" : "Ver como fica"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <label className={view === "ver" ? "hidden lg:block" : "block"}>
          <span className="sr-only">Texto do capítulo em Markdown</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            spellCheck
            className={`${inputClass} mt-0 min-h-[60vh] resize-y font-mono text-sm leading-relaxed`}
            placeholder={"Texto do capítulo.\n\n## Primeira seção\n\nUse ## para seções."}
          />
          <span className="mt-1 block text-xs text-pergaminho/40">
            {body.length.toLocaleString("pt-BR")} caracteres
          </span>
        </label>
        <div
          className={`min-h-[60vh] overflow-auto rounded-xl border border-pergaminho/10 bg-breu-900/60 px-5 pb-6 ${
            view === "escrever" ? "hidden lg:block" : "block"
          }`}
          aria-label="Prévia do capítulo"
        >
          <p className="pt-4 text-xs uppercase tracking-wider text-pergaminho/40">{bookTitle}</p>
          <h1 className="mt-1 font-display text-3xl">{title || "Sem título"}</h1>
          {body.trim() ? (
            <Markdown source={body} />
          ) : (
            <p className="mt-4 text-pergaminho/40">A prévia aparece aqui.</p>
          )}
        </div>
      </div>

      <details className="text-sm text-pergaminho/60">
        <summary className="cursor-pointer">Como formatar</summary>
        <dl className="mt-2 grid gap-1 sm:grid-cols-[14rem_1fr]">
          {HELP.map(([code, what]) => (
            <div key={code} className="contents">
              <dt>
                <code className="rounded bg-pergaminho/10 px-1.5">{code}</code>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </details>

      <FormMessage state={state} />
      <SubmitButton pendingText="Salvando…">Salvar capítulo</SubmitButton>
    </form>
  );
}
