import { describe, expect, it } from "vitest";
import {
  EMPTY_PLAN,
  formatMinutes,
  formatSessionDate,
  move,
  nextSessionNumber,
  overdueSessions,
  parsePlanJson,
  parseSessionForm,
  parseThreadForm,
  planFromRow,
  plannedMinutes,
  progress,
  upcomingSession,
} from "./model";

const form = (data: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
};

const scene = (over: Record<string, unknown> = {}) => ({
  id: "c1",
  title: "Emboscada na ponte",
  kind: "combate",
  minutes: 40,
  notes: "",
  done: false,
  ...over,
});

describe("formulário de sessão", () => {
  it("aceita sessão sem data", () => {
    const r = parseSessionForm(form({ number: "3", title: " A torre ", scheduledAt: "" }));
    expect(r.success && r.data).toEqual({
      number: 3,
      title: "A torre",
      scheduledAt: null,
      status: "planejada",
    });
  });

  it("aceita data em ISO com fuso", () => {
    const r = parseSessionForm(
      form({ number: "1", title: "Início", scheduledAt: "2026-12-20T22:00:00.000Z" }),
    );
    expect(r.success && r.data.scheduledAt).toBe("2026-12-20T22:00:00.000Z");
  });

  it("recusa título vazio, número quebrado e data sem fuso", () => {
    const r = parseSessionForm(
      form({ number: "1.5", title: " ", scheduledAt: "2026-12-20 22:00" }),
    );
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["number", "title", "scheduledAt"]));
  });
});

describe("plano da sessão", () => {
  it("lê o JSON do editor", () => {
    const plan = { ...EMPTY_PLAN, goal: "Chegar à torre", scenes: [scene()] };
    const r = parsePlanJson(JSON.stringify(plan));
    expect(r.success && r.data.scenes[0]?.title).toBe("Emboscada na ponte");
  });

  it("recusa JSON inválido e cena sem título", () => {
    expect(parsePlanJson("{").success).toBe(false);
    const r = parsePlanJson(JSON.stringify({ ...EMPTY_PLAN, scenes: [scene({ title: "" })] }));
    expect(r.success).toBe(false);
  });

  it("recusa tipo de cena desconhecido", () => {
    const r = parsePlanJson(JSON.stringify({ ...EMPTY_PLAN, scenes: [scene({ kind: "dança" })] }));
    expect(r.success).toBe(false);
  });

  it("plano salvo estragado vira plano vazio", () => {
    expect(planFromRow(null)).toEqual(EMPTY_PLAN);
    expect(planFromRow({ scenes: "não é lista" })).toEqual(EMPTY_PLAN);
    expect(planFromRow({ goal: "x", recap_draft: "r" })).toEqual({
      ...EMPTY_PLAN,
      goal: "x",
      recapDraft: "r",
    });
  });
});

describe("ganchos", () => {
  it("campos opcionais vazios viram null", () => {
    const r = parseThreadForm(form({ title: "A carta selada", details: "a\r\nb" }));
    expect(r.success && r.data).toEqual({
      title: "A carta selada",
      details: "a\nb",
      status: "aberto",
      characterId: null,
      sessionId: null,
    });
  });

  it("recusa ligação que não é id", () => {
    expect(parseThreadForm(form({ title: "x", characterId: "abc" })).success).toBe(false);
  });
});

describe("contas", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const s = (number: number, scheduledAt: string | null, status = "planejada" as const) => ({
    number,
    scheduledAt,
    status,
  });

  it("próximo número", () => {
    expect(nextSessionNumber([])).toBe(1);
    expect(nextSessionNumber([0, 4, 2])).toBe(5);
  });

  it("próxima sessão: a data futura mais próxima", () => {
    const list = [
      s(3, "2026-12-30T22:00:00Z"),
      s(2, "2026-12-15T22:00:00Z"),
      s(1, "2026-12-01T22:00:00Z"),
      s(4, null),
    ];
    expect(upcomingSession(list, now)?.number).toBe(2);
  });

  it("sem data marcada, a planejada de menor número; jogadas e canceladas não contam", () => {
    const list = [
      s(5, null),
      s(4, null),
      { ...s(1, "2026-12-20T00:00:00Z"), status: "jogada" as const },
    ];
    expect(upcomingSession(list, now)?.number).toBe(4);
    expect(upcomingSession([], now)).toBeNull();
  });

  it("atrasadas: planejadas com data passada", () => {
    const list = [s(1, "2026-12-01T22:00:00Z"), s(2, "2026-12-15T22:00:00Z"), s(3, null)];
    expect(overdueSessions(list, now).map((x) => x.number)).toEqual([1]);
  });

  it("tempo das cenas", () => {
    expect(plannedMinutes([{ minutes: 40 }, { minutes: 50 }])).toBe(90);
    expect(formatMinutes(0)).toBe("0 min");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(90)).toBe("1 h 30 min");
  });

  it("progresso", () => {
    expect(progress([{ done: true }, { done: false }])).toEqual({ done: 1, total: 2 });
  });

  it("mover", () => {
    expect(move(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(move(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});

describe("datas", () => {
  it("mostra no fuso da mesa", () => {
    const text = formatSessionDate("2026-12-20T22:00:00.000Z");
    expect(text).toContain("20");
    expect(text).toContain("19:00");
  });

  it("sem data", () => {
    expect(formatSessionDate(null)).toBe("Sem data");
  });
});
