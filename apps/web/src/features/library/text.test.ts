import { describe, expect, it } from "vitest";
import { headingsOf, slugify, snippetParts, splitChapters, uniqueSlug } from "./text";

describe("textos da biblioteca", () => {
  it("endereço sem acento e sem símbolos", () => {
    expect(slugify("Capítulo 3: Energias & Afinidades!")).toBe("capitulo-3-energias-afinidades");
    expect(slugify("  ---  ")).toBe("capitulo");
    expect(uniqueSlug("combate", ["combate", "combate-2"])).toBe("combate-3");
    expect(uniqueSlug("magia", ["combate"])).toBe("magia");
  });

  it("sumário pega ## e ###, ignora código e repete ids com sufixo", () => {
    const md = [
      "Intro",
      "## Ataque **básico**",
      "```",
      "## não é título",
      "```",
      "### Dano",
      "## Ataque básico",
    ].join("\n");
    expect(headingsOf(md)).toEqual([
      { depth: 2, text: "Ataque básico", id: "ataque-basico" },
      { depth: 3, text: "Dano", id: "dano" },
      { depth: 2, text: "Ataque básico", id: "ataque-basico-2" },
    ]);
  });

  it("importação divide por títulos de nível 1", () => {
    const md =
      "Prefácio curto.\r\n\r\n# Regras\nTexto.\n## Sub\n```\n# código\n```\n# Combate\nMais.";
    expect(splitChapters(md)).toEqual([
      { title: "Introdução", body: "Prefácio curto." },
      { title: "Regras", body: "Texto.\n## Sub\n```\n# código\n```" },
      { title: "Combate", body: "Mais." },
    ]);
    expect(splitChapters("")).toEqual([]);
  });

  it("trecho da busca vira partes destacadas", () => {
    expect(snippetParts("as «energias» do «corpo».")).toEqual([
      { text: "as ", hit: false },
      { text: "energias", hit: true },
      { text: " do ", hit: false },
      { text: "corpo", hit: true },
      { text: ".", hit: false },
    ]);
  });
});
