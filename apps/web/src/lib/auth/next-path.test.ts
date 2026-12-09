import { describe, expect, it } from "vitest";
import { safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("aceita caminhos internos", () => {
    expect(safeNextPath("/tecnicas")).toBe("/tecnicas");
    expect(safeNextPath("/conta?aba=perfil")).toBe("/conta?aba=perfil");
  });

  it("recusa outros sites e valores estranhos", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "conta",
      "",
      "/a\nb",
      null,
      42,
    ]) {
      expect(safeNextPath(bad)).toBe("/conta");
    }
  });
});
