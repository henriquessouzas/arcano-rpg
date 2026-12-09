import { describe, expect, it } from "vitest";
import { cleanMessage, groupMessages, mergeMessages, type Message } from "./model";

const m = (id: string, authorId: string, createdAt: string, body = id): Message => ({
  id,
  authorId,
  createdAt,
  body,
});

describe("cleanMessage", () => {
  it("apara e recusa vazio ou longo demais", () => {
    expect(cleanMessage("  oi\r\nmesa  ")).toBe("oi\nmesa");
    expect(cleanMessage("   ")).toBeNull();
    expect(cleanMessage("x".repeat(2001))).toBeNull();
  });
});

describe("mergeMessages", () => {
  it("não repete e mantém a ordem de envio", () => {
    const a = m("a", "u1", "2026-12-08T10:00:00Z");
    const b = m("b", "u2", "2026-12-08T10:01:00Z");
    expect(mergeMessages([b], [a, b]).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("groupMessages", () => {
  it("agrupa a mesma pessoa em sequência e separa por pausa, autor e dia", () => {
    const groups = groupMessages(
      [
        m("1", "u1", "2026-12-08T10:00:00Z"),
        m("2", "u1", "2026-12-08T10:04:00Z"),
        m("3", "u1", "2026-12-08T10:20:00Z"),
        m("4", "u2", "2026-12-08T10:21:00Z"),
        m("5", "u2", "2026-12-09T10:21:00Z"),
      ],
      "UTC",
    );
    expect(groups.map((g) => g.messages.map((x) => x.id))).toEqual([
      ["1", "2"],
      ["3"],
      ["4"],
      ["5"],
    ]);
    expect(groups[3]!.day).toBe("9 de dezembro de 2026");
  });
});
