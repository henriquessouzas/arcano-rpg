import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./database";

let t: TestDatabase;
let mestre: string;
let jogadora: string;
let outro: string;
let estranho: string;
let mesa: string;

const rows = async <T>(db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const titulos = (user: string) =>
  t.as(user, async (db) =>
    (await rows<{ title: string }>(db, `select title from notes order by title`)).map(
      (r) => r.title,
    ),
  );

async function nota(user: string, title: string, extra: Record<string, unknown> = {}) {
  const cols = ["author_id", "title", ...Object.keys(extra)];
  const vals = [user, title, ...Object.values(extra)];
  const params = vals.map((_, i) => `$${i + 1}`).join(", ");
  return t.as(
    user,
    async (db) =>
      (
        await rows<{ id: string }>(
          db,
          `insert into notes (${cols.join(", ")}) values (${params}) returning id`,
          vals,
        )
      )[0]!.id,
  );
}

beforeEach(async () => {
  t = await createTestDatabase();
  mestre = await t.createUser("mestre@teste.dev");
  jogadora = await t.createUser("jogadora@teste.dev");
  outro = await t.createUser("outro@teste.dev");
  estranho = await t.createUser("estranho@teste.dev");
  await t.as(mestre, (db) =>
    db.query(`insert into campaigns (owner_id, name) values ($1, 'Mesa')`, [mestre]),
  );
  mesa = (await rows<{ id: string }>(t.db, `select id from campaigns`))[0]!.id;
  await t.db.query(
    `insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'jogador'), ($1, $3, 'jogador')`,
    [mesa, jogadora, outro],
  );
});

describe("anotações", () => {
  it("anotação pessoal fora de mesa só o autor vê", async () => {
    await nota(jogadora, "Diário");
    expect(await titulos(jogadora)).toEqual(["Diário"]);
    expect(await titulos(mestre)).toEqual([]);
  });

  it("fora de mesa não pode ser compartilhada", async () => {
    await expect(nota(jogadora, "Aberta", { visibility: "grupo" })).rejects.toThrow();
  });

  it("visibilidade da mesa: grupo, mestre e privada", async () => {
    await nota(jogadora, "Para todos", { campaign_id: mesa, visibility: "grupo" });
    await nota(jogadora, "Para o mestre", { campaign_id: mesa, visibility: "mestre" });
    await nota(jogadora, "Só minha", { campaign_id: mesa });

    expect(await titulos(outro)).toEqual(["Para todos"]);
    expect(await titulos(mestre)).toEqual(["Para o mestre", "Para todos"]);
    expect(await titulos(estranho)).toEqual([]);
  });

  it("só liga a nota a um personagem próprio", async () => {
    const [meu, alheio] = await Promise.all(
      [jogadora, outro].map((owner) =>
        t.as(
          owner,
          async (db) =>
            (
              await rows<{ id: string }>(
                db,
                `insert into characters (owner_id, name) values ($1, 'P') returning id`,
                [owner],
              )
            )[0]!.id,
        ),
      ),
    );
    await nota(jogadora, "Sobre o meu", { character_id: meu });
    await expect(nota(jogadora, "Sobre o dele", { character_id: alheio })).rejects.toThrow();
  });

  it("compartilha só com quem é da mesma mesa", async () => {
    const id = await nota(jogadora, "Segredo", { campaign_id: mesa, visibility: "especifica" });
    const share = (user: string) =>
      t.as(jogadora, (db) =>
        db.query(`insert into note_shares (note_id, user_id) values ($1, $2)`, [id, user]),
      );
    await share(outro);
    await expect(share(estranho)).rejects.toThrow();
    expect(await titulos(outro)).toEqual(["Segredo"]);
    expect(await titulos(mestre)).toEqual([]);
  });

  it("outro jogador não compartilha nota alheia", async () => {
    const id = await nota(jogadora, "Minha", { campaign_id: mesa, visibility: "especifica" });
    await expect(
      t.as(outro, (db) =>
        db.query(`insert into note_shares (note_id, user_id) values ($1, $2)`, [id, outro]),
      ),
    ).rejects.toThrow();
  });
});

describe("conversa da mesa", () => {
  const enviar = (user: string, body: string) =>
    t.as(
      user,
      async (db) =>
        (
          await rows<{ id: string }>(
            db,
            `insert into campaign_messages (campaign_id, author_id, body) values ($1, $2, $3) returning id`,
            [mesa, user, body],
          )
        )[0]!.id,
    );
  const ler = (user: string) =>
    t.as(user, async (db) =>
      (
        await rows<{ body: string }>(
          db,
          `select body from campaign_messages order by created_at, body`,
        )
      ).map((r) => r.body),
    );

  it("membros conversam; quem é de fora não lê nem escreve", async () => {
    await enviar(jogadora, "Oi, mesa");
    expect(await ler(outro)).toEqual(["Oi, mesa"]);
    expect(await ler(estranho)).toEqual([]);
    await expect(enviar(estranho, "Entrei?")).rejects.toThrow();
  });

  it("observador lê, mas não escreve", async () => {
    const plateia = await t.createUser("plateia@teste.dev");
    await t.db.query(
      `insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'observador')`,
      [mesa, plateia],
    );
    await enviar(jogadora, "Começando");
    expect(await ler(plateia)).toEqual(["Começando"]);
    await expect(enviar(plateia, "Posso?")).rejects.toThrow();
  });

  it("não aceita mensagem vazia", async () => {
    await expect(enviar(jogadora, "   ")).rejects.toThrow();
  });

  it("autor apaga a própria; mestre modera; outro jogador não apaga", async () => {
    const a = await enviar(jogadora, "Primeira");
    const b = await enviar(jogadora, "Segunda");
    const apagar = (user: string, id: string) =>
      t.as(
        user,
        async (db) =>
          (await db.query(`delete from campaign_messages where id = $1`, [id])).affectedRows,
      );
    expect(await apagar(outro, a)).toBe(0);
    expect(await apagar(jogadora, a)).toBe(1);
    expect(await apagar(mestre, b)).toBe(1);
  });
});
