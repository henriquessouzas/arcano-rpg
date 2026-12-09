import { describe, expect, it } from "vitest";
import type { Character } from "../characters/queries";
import { pathStep } from "./path";

const c = (status: Character["status"]) => ({ id: status, name: "Teste", status }) as Character;

describe("pathStep", () => {
  it("sem ficha: passo de criar", () => expect(pathStep([]).step).toBe(0));
  it("rascunho ou ajustes: passo de enviar/ajustar", () => {
    expect(pathStep([c("rascunho")]).step).toBe(1);
    expect(pathStep([c("ajustes")]).hint).toContain("ajustes");
  });
  it("enviada: esperando o mestre", () => expect(pathStep([c("pendente")]).step).toBe(2));
  it("a aprovada vence as outras", () =>
    expect(pathStep([c("rascunho"), c("aprovado")]).step).toBe(3));
});
