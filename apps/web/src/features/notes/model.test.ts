import { describe, expect, it } from "vitest";
import { excerpt, filterNotes, type FilterableNote, parseNoteForm } from "./model";

const MESA = "6f1c1c3e-1111-4c1c-8c1c-111111111111";
const PESSOA = "6f1c1c3e-2222-4c1c-8c1c-222222222222";

function form(entries: Record<string, string | string[]>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    for (const item of Array.isArray(v) ? v : [v]) f.append(k, item);
  }
  return f;
}

describe("parseNoteForm", () => {
  it("fora de mesa vira privada e descarta compartilhamento", () => {
    const r = parseNoteForm(
      form({ title: "Diário", body: "a\r\nb", visibility: "grupo", shareWith: PESSOA }),
    );
    expect(r.success && r.data).toMatchObject({
      campaignId: null,
      visibility: "privada",
      shareWith: [],
      body: "a\nb",
      pinned: false,
    });
  });

  it("na mesa, 'pessoas escolhidas' exige alguém marcado", () => {
    const sem = parseNoteForm(
      form({ title: "X", body: "", campaignId: MESA, visibility: "especifica" }),
    );
    expect(sem.success).toBe(false);
    const com = parseNoteForm(
      form({
        title: "X",
        body: "",
        campaignId: MESA,
        visibility: "especifica",
        shareWith: [PESSOA, PESSOA],
        pinned: "on",
      }),
    );
    expect(com.success && com.data).toMatchObject({ shareWith: [PESSOA], pinned: true });
  });

  it("exige título", () => {
    expect(parseNoteForm(form({ title: "  ", body: "" })).success).toBe(false);
  });
});

describe("excerpt", () => {
  it("tira a marcação e corta numa palavra", () => {
    expect(excerpt("# Título\n\n**Aria** viu [a porta](/x).\n\n- item")).toBe(
      "Título Aria viu a porta. item",
    );
    expect(excerpt("palavra ".repeat(40), 30)).toBe("palavra palavra palavra…");
  });
});

describe("filterNotes", () => {
  const n = (over: Partial<FilterableNote> & { title: string }): FilterableNote => ({
    body: "",
    campaignId: null,
    characterId: null,
    mine: true,
    pinned: false,
    updatedAt: "2026-12-01",
    ...over,
  });
  const notes = [
    n({ title: "Velha", updatedAt: "2026-01-01" }),
    n({ title: "Fixada", pinned: true, updatedAt: "2025-01-01" }),
    n({ title: "Da mesa", campaignId: MESA, body: "A guilda agiu" }),
    n({ title: "Alheia", campaignId: MESA, mine: false, pinned: true }),
  ];
  const titles = (f: Parameters<typeof filterNotes>[1]) =>
    filterNotes(notes, f).map((x) => x.title);

  it("fixadas por mim primeiro, depois as mais recentes", () => {
    expect(titles({})).toEqual(["Fixada", "Da mesa", "Alheia", "Velha"]);
  });

  it("filtra por mesa, fora de mesa, autor e busca sem acento", () => {
    expect(titles({ campaignId: MESA })).toEqual(["Da mesa", "Alheia"]);
    expect(titles({ campaignId: "fora" })).toEqual(["Fixada", "Velha"]);
    expect(titles({ author: "compartilhadas" })).toEqual(["Alheia"]);
    expect(titles({ q: "GUÍLDA" })).toEqual(["Da mesa"]);
  });
});
