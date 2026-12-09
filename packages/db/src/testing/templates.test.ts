import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./database";

let t: TestDatabase;
let mestre: string;
let jogadora: string;
let estranho: string;
let mesa: string;
let outraMesa: string;

const rows = async <T>(db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const criar = (user: string, campaign: string, name = "Modelo") =>
  t.as(user, (db) =>
    db.query(
      `insert into character_templates (campaign_id, name, summary, choices)
       values ($1, $2, 'Resumo', '{"rank":"iniciante"}')`,
      [campaign, name],
    ),
  );

beforeEach(async () => {
  t = await createTestDatabase();
  mestre = await t.createUser("mestre@teste.dev");
  jogadora = await t.createUser("jogadora@teste.dev");
  estranho = await t.createUser("estranho@teste.dev");
  await t.as(mestre, (db) =>
    db.query(`insert into campaigns (owner_id, name) values ($1, 'Mesa'), ($1, 'Outra')`, [mestre]),
  );
  [mesa, outraMesa] = (
    await rows<{ id: string }>(t.db, `select id from campaigns order by name`)
  ).map((r) => r.id) as [string, string];
  await t.db.query(
    `insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'jogador')`,
    [mesa, jogadora],
  );
});

describe("modelos de personagem", () => {
  it("o mestre cria e os membros da mesa leem", async () => {
    await criar(mestre, mesa);
    const lidos = await t.as(jogadora, (db) => rows(db, `select name from character_templates`));
    expect(lidos).toHaveLength(1);
    const deFora = await t.as(estranho, (db) => rows(db, `select name from character_templates`));
    expect(deFora).toHaveLength(0);
  });

  it("jogador não cria, não edita e não apaga modelo", async () => {
    await expect(criar(jogadora, mesa)).rejects.toThrow();
    await criar(mestre, mesa);
    await t.as(jogadora, (db) => db.query(`update character_templates set name = 'Meu'`));
    await t.as(jogadora, (db) => db.query(`delete from character_templates`));
    const [modelo] = await rows<{ name: string }>(t.db, `select name from character_templates`);
    expect(modelo?.name).toBe("Modelo");
  });

  it("jogador de uma mesa não vê os modelos de outra", async () => {
    await criar(mestre, outraMesa, "Da outra");
    const lidos = await t.as(jogadora, (db) => rows(db, `select name from character_templates`));
    expect(lidos).toHaveLength(0);
  });

  it("recusa nome vazio e escolhas que não são objeto", async () => {
    await expect(criar(mestre, mesa, "  ")).rejects.toThrow();
    await expect(
      t.as(mestre, (db) =>
        db.query(
          `insert into character_templates (campaign_id, name, choices) values ($1, 'X', '[]')`,
          [mesa],
        ),
      ),
    ).rejects.toThrow();
  });

  it("apagar a mesa apaga os modelos", async () => {
    await criar(mestre, mesa);
    await t.db.query(`delete from campaigns where id = $1`, [mesa]);
    expect(await rows(t.db, `select 1 from character_templates`)).toHaveLength(0);
  });
});
