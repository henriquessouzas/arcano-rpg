import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./database";

let t: TestDatabase;
let mestre: string;
let jogadora: string;
let outro: string;
let observador: string;
let estranho: string;
let mesa: string;

const rows = async <T>(db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const bilhete = (user: string, body: string) =>
  t.as(
    user,
    async (db) =>
      (
        await rows<{ id: string }>(
          db,
          `insert into lobby_notes (campaign_id, author_id, body) values ($1, $2, $3) returning id`,
          [mesa, user, body],
        )
      )[0]!.id,
  );

const rolagem = (user: string) =>
  t.as(user, (db) =>
    db.query(
      `insert into lobby_rolls (campaign_id, author_id, expression, dice, total)
       values ($1, $2, '1d20', '[{"sides":20,"value":7}]', 7)`,
      [mesa, user],
    ),
  );

/** Simula o Realtime: lê ou escreve em realtime.messages com o tópico do canal. */
async function canal(user: string, topic: string, op: "ler" | "escrever") {
  if (op === "ler")
    await t.db.query(
      `insert into realtime.messages (topic, extension, payload) values ($1, 'presence', '{}')`,
      [topic],
    );
  return t.as(user, async (db) => {
    await db.query(`select set_config('realtime.topic', $1, true)`, [topic]);
    if (op === "escrever") {
      await db.query(
        `insert into realtime.messages (topic, extension, payload) values ($1, 'broadcast', '{}')`,
        [topic],
      );
      return 1;
    }
    return (await rows(db, `select 1 from realtime.messages where topic = $1`, [topic])).length;
  });
}

beforeEach(async () => {
  t = await createTestDatabase();
  mestre = await t.createUser("mestre@teste.dev");
  jogadora = await t.createUser("jogadora@teste.dev");
  outro = await t.createUser("outro@teste.dev");
  observador = await t.createUser("observador@teste.dev");
  estranho = await t.createUser("estranho@teste.dev");
  await t.as(mestre, (db) =>
    db.query(`insert into campaigns (owner_id, name) values ($1, 'Mesa')`, [mestre]),
  );
  mesa = (await rows<{ id: string }>(t.db, `select id from campaigns`))[0]!.id;
  await t.db.query(
    `insert into campaign_members (campaign_id, user_id, role)
     values ($1, $2, 'jogador'), ($1, $3, 'jogador'), ($1, $4, 'observador')`,
    [mesa, jogadora, outro, observador],
  );
});

describe("ambiente da sala", () => {
  it("só o mestre troca cenário, hora e clima; membros leem", async () => {
    await t.as(mestre, (db) =>
      db.query(
        `insert into lobby_state (campaign_id, scene, time_of_day, weather) values ($1, 'templo', 'noite', 'neve')`,
        [mesa],
      ),
    );
    const lido = await t.as(jogadora, (db) =>
      rows<{ scene: string }>(db, `select scene from lobby_state`),
    );
    expect(lido).toEqual([{ scene: "templo" }]);

    await t.as(jogadora, (db) =>
      db.query(`update lobby_state set scene = 'saloon' where campaign_id = $1`, [mesa]),
    );
    const depois = await rows<{ scene: string }>(t.db, `select scene from lobby_state`);
    expect(depois).toEqual([{ scene: "templo" }]);
    expect(await t.as(estranho, (db) => rows(db, `select 1 from lobby_state`))).toEqual([]);
  });

  it("recusa nome de cenário fora do formato", async () => {
    await expect(
      t.as(mestre, (db) =>
        db.query(`insert into lobby_state (campaign_id, scene) values ($1, 'Taverna!')`, [mesa]),
      ),
    ).rejects.toThrow();
  });
});

describe("mural", () => {
  it("jogadores pregam; observador e estranho não", async () => {
    await bilhete(jogadora, "Sexta tem sessão");
    await expect(bilhete(observador, "Oi")).rejects.toThrow();
    await expect(bilhete(estranho, "Oi")).rejects.toThrow();
    const vistos = await t.as(outro, (db) => rows(db, `select body from lobby_notes`));
    expect(vistos).toHaveLength(1);
    expect(await t.as(estranho, (db) => rows(db, `select 1 from lobby_notes`))).toEqual([]);
  });

  it("quem escreveu ou o mestre tira; outro jogador não", async () => {
    const a = await bilhete(jogadora, "Um");
    const b = await bilhete(jogadora, "Dois");
    await t.as(outro, (db) => db.query(`delete from lobby_notes where id = $1`, [a]));
    expect(await rows(t.db, `select 1 from lobby_notes`)).toHaveLength(2);
    await t.as(jogadora, (db) => db.query(`delete from lobby_notes where id = $1`, [a]));
    await t.as(mestre, (db) => db.query(`delete from lobby_notes where id = $1`, [b]));
    expect(await rows(t.db, `select 1 from lobby_notes`)).toEqual([]);
  });

  it("não aceita bilhete vazio", async () => {
    await expect(bilhete(jogadora, "   ")).rejects.toThrow();
  });
});

describe("bandeja de dados", () => {
  it("membros que jogam rolam; ninguém rola no nome de outro", async () => {
    await rolagem(jogadora);
    await expect(rolagem(observador)).rejects.toThrow();
    await expect(
      t.as(jogadora, (db) =>
        db.query(
          `insert into lobby_rolls (campaign_id, author_id, expression, dice, total)
           values ($1, $2, '1d6', '[]', 6)`,
          [mesa, outro],
        ),
      ),
    ).rejects.toThrow();
    expect(await t.as(observador, (db) => rows(db, `select 1 from lobby_rolls`))).toHaveLength(1);
  });
});

describe("canal privado da sala", () => {
  it("só membros entram no canal da própria mesa", async () => {
    const topic = `sala:${mesa}`;
    expect(await canal(jogadora, topic, "ler")).toBeGreaterThan(0);
    expect(await canal(observador, topic, "escrever")).toBe(1);
    expect(await canal(estranho, topic, "ler")).toBe(0);
    await expect(canal(estranho, topic, "escrever")).rejects.toThrow();
  });

  it("tópico fora do formato não autoriza ninguém", async () => {
    await expect(canal(jogadora, `sala:${mesa}:extra`, "escrever")).rejects.toThrow();
    await expect(canal(jogadora, "qualquer", "escrever")).rejects.toThrow();
  });
});
