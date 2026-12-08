/** Endereço a partir de um título: minúsculas, sem acento, palavras ligadas por hífen. */
export function slugify(text: string, max = 80): string {
  const slug = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
  return slug || "capitulo";
}

/** Primeiro endereço livre: "combate", depois "combate-2", "combate-3"... */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 76)}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

export interface Heading {
  readonly depth: 2 | 3;
  readonly text: string;
  readonly id: string;
}

/** Texto visível de um título em Markdown: sem ênfase, código nem links. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .trim();
}

/**
 * Seções do capítulo (## e ###) para o sumário lateral. Os ids repetidos ganham sufixo,
 * do mesmo jeito que `headingIds` faz na hora de desenhar.
 */
export function headingsOf(markdown: string): Heading[] {
  const ids = headingIds();
  const out: Heading[] = [];
  let fence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (fence) continue;
    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const text = plainText(match[2]!);
    out.push({ depth: match[1]!.length as 2 | 3, text, id: ids(text) });
  }
  return out;
}

/** Gera ids estáveis para títulos na ordem em que aparecem. */
export function headingIds(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = slugify(text, 60);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

export interface ImportedChapter {
  readonly title: string;
  readonly body: string;
}

/**
 * Divide um Markdown grande em capítulos pelos títulos de nível 1 (`# Título`).
 * O que vem antes do primeiro título vira "Introdução". Blocos de código não são cortados.
 */
export function splitChapters(markdown: string): ImportedChapter[] {
  const chapters: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;
  let fence = false;
  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const match = fence ? null : /^#\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) {
      current = { title: plainText(match[1]!).slice(0, 160), lines: [] };
      chapters.push(current);
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = { title: "Introdução", lines: [] };
      chapters.push(current);
    }
    current.lines.push(line);
  }
  return chapters
    .map((c) => ({ title: c.title || "Sem título", body: c.lines.join("\n").trim() }))
    .filter((c) => c.title || c.body);
}

export type SnippetPart = { readonly text: string; readonly hit: boolean };

/** Divide o trecho da busca, em que o banco marcou os termos com « e », em partes. */
export function snippetParts(snippet: string): SnippetPart[] {
  const parts: SnippetPart[] = [];
  for (const [i, chunk] of snippet.split(/[«»]/).entries()) {
    if (chunk) parts.push({ text: chunk, hit: i % 2 === 1 });
  }
  return parts;
}
