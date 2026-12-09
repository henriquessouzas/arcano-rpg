import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE } from "../appearance/model";
import {
  checkExpression,
  DEFAULT_LOBBY,
  lobbyFromRow,
  lookFromAppearance,
  mergeRecent,
  noteSchema,
  parseEmote,
  parsePosition,
  parseVisitor,
} from "./model";

const id = "8a1c3b2e-1f4d-4c6a-9b7e-2d5f6a7b8c9d";

describe("estado da sala", () => {
  it("valores desconhecidos voltam ao padrão", () => {
    expect(lobbyFromRow(null)).toEqual(DEFAULT_LOBBY);
    expect(lobbyFromRow({ scene: "lua", time_of_day: "noite", weather: "granizo" })).toEqual({
      scene: DEFAULT_LOBBY.scene,
      time: "noite",
      weather: DEFAULT_LOBBY.weather,
    });
  });
});

describe("avatar", () => {
  it("resume a aparência no boneco", () => {
    const look = lookFromAppearance({ ...DEFAULT_APPEARANCE, hair: "rabo-alto", outer: "manto" });
    expect(look.hairShape).toBe("rabo");
    expect(look.outer).toBe(DEFAULT_APPEARANCE.outerColor);
    expect(lookFromAppearance({ ...DEFAULT_APPEARANCE, outer: "nenhum" }).outer).toBeNull();
  });
});

describe("mensagens do canal", () => {
  const look = lookFromAppearance(DEFAULT_APPEARANCE);

  it("aceita visitante e posição válidos", () => {
    expect(
      parseVisitor({ userId: id, name: "Ana", character: null, gm: false, look }),
    ).not.toBeNull();
    expect(
      parsePosition({ userId: id, x: 10, y: 20, dir: "cima", moving: true, sitting: false }),
    ).not.toBeNull();
    expect(parseEmote({ userId: id, emote: "coracao" })).not.toBeNull();
  });

  it("recusa lixo vindo de outro navegador", () => {
    expect(
      parseVisitor({ userId: id, name: "Ana", character: null, gm: false, look: { skin: "red" } }),
    ).toBeNull();
    expect(
      parsePosition({ userId: id, x: 1e9, y: 0, dir: "cima", moving: true, sitting: false }),
    ).toBeNull();
    expect(
      parsePosition({ userId: "x", x: 1, y: 1, dir: "cima", moving: true, sitting: false }),
    ).toBeNull();
    expect(parseEmote({ userId: id, emote: "<script>" })).toBeNull();
  });
});

describe("mural e dados", () => {
  it("bilhete precisa de texto e cor conhecida", () => {
    expect(noteSchema.safeParse({ body: "  ", color: "rosa" }).success).toBe(false);
    expect(noteSchema.parse({ body: " oi ", color: "cinza" })).toEqual({
      body: "oi",
      color: "amarelo",
    });
  });

  it("confere a expressão antes de rolar", () => {
    expect(checkExpression("2d6 + 3")).toEqual({ ok: true, source: "2d6+3" });
    expect(checkExpression("5").ok).toBe(false);
    expect(checkExpression("41d6").ok).toBe(false);
    expect(checkExpression("abc").ok).toBe(false);
  });

  it("junta sem repetir, mais recentes primeiro", () => {
    const a = { id: "a", createdAt: "2026-12-01T10:00:00Z" };
    const b = { id: "b", createdAt: "2026-12-02T10:00:00Z" };
    expect(mergeRecent([a], [b, a], 10).map((x) => x.id)).toEqual(["b", "a"]);
    expect(mergeRecent([a], [b], 1).map((x) => x.id)).toEqual(["b"]);
  });
});
