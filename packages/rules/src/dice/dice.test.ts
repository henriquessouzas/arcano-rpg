import { describe, expect, it } from "vitest";
import { averageOf, DiceError, parseDice, roll, rollD20 } from "./dice.js";

/** Fonte previsível: devolve os valores em sequência. */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe("parseDice", () => {
  it("lê dados e modificadores", () => {
    expect(parseDice("2d8 + 3")).toMatchObject({
      dice: [{ count: 2, sides: 8, sign: 1 }],
      modifier: 3,
    });
    expect(parseDice("d20-1").dice[0]).toEqual({ count: 1, sides: 20, sign: 1 });
    expect(parseDice("2d10 + 1d6 - 2")).toMatchObject({ modifier: -2 });
  });

  it.each(["", "2x8", "2d8 3", "0d6", "1d1", "300d6"])("rejeita %j", (source) => {
    expect(() => parseDice(source)).toThrow(DiceError);
  });
});

describe("averageOf", () => {
  it("calcula a média esperada", () => {
    expect(averageOf("2d8")).toBe(9);
    expect(averageOf("2d8 + 6")).toBe(15);
    expect(averageOf("1d12 - 1d4")).toBe(4);
  });
});

describe("roll", () => {
  it("usa a fonte de aleatoriedade injetada", () => {
    const result = roll("2d6 + 1", sequence(0, 0.99));
    expect(result.rolls).toEqual([
      { sides: 6, value: 1 },
      { sides: 6, value: 6 },
    ]);
    expect(result.total).toBe(8);
  });
});

describe("rollD20", () => {
  it("fica com o maior na vantagem e o menor na desvantagem", () => {
    expect(rollD20("vantagem", sequence(0.1, 0.9)).kept).toBe(19);
    expect(rollD20("desvantagem", sequence(0.1, 0.9)).kept).toBe(3);
  });

  it("marca 20 e 1 naturais", () => {
    expect(rollD20("normal", sequence(0.99)).natural20).toBe(true);
    expect(rollD20("normal", sequence(0)).natural1).toBe(true);
  });
});
