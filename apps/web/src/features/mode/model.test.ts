import { describe, expect, it } from "vitest";
import { inviteCodeFrom, parseMode } from "./model";

describe("parseMode", () => {
  it("cai em jogar quando o cookie falta ou é estranho", () => {
    expect(parseMode(undefined)).toBe("jogar");
    expect(parseMode("xyz")).toBe("jogar");
    expect(parseMode("mestrar")).toBe("mestrar");
  });
});

describe("inviteCodeFrom", () => {
  it("aceita link completo, caminho ou só o código", () => {
    expect(inviteCodeFrom("https://site.dev/convite/abc123XY")).toBe("abc123XY");
    expect(inviteCodeFrom("/convite/abc123XY?x=1")).toBe("abc123XY");
    expect(inviteCodeFrom("  abc123XY  ")).toBe("abc123XY");
  });
  it("recusa vazio e texto que não é código", () => {
    expect(inviteCodeFrom("")).toBeNull();
    expect(inviteCodeFrom("um texto qualquer")).toBeNull();
  });
});
