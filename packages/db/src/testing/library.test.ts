import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./database";

let t: TestDatabase;
let editora: string;
let mestre: string;
let jogador: string;

const rows = async <T>(db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
const bookId = async (slug: string) =>
  (await rows<{ id: string }>(t.db, `select id from library_books where slug = $1`, [slug]))[0]!.id;

async function capitulo(slug: string, book: string, audience = "todos", body = "") {
  const id = await bookId(book);
  await t.as(editora, (db) =>
    db.query(
      `insert into library_pages (book_id, slug, title, body, audience, updated_by)
       values ($1, $2, $3, $4, $5, $6)`,
      [id, slug, slug, body, audience, editora],
    ),
  );
}

beforeEach(async () => {
  t = await createTestDatabase();
  editora = await t.createUser("editora@teste.dev");
  mestre = await t.createUser("mestre@teste.dev");
  jogador = await t.createUser("jogador@teste.dev");
  await t.db.query(`insert into library_editors (user_id) values ($1)`, [editora]);
  await t.as(mestre, (db) =>
    db.query(`insert into campaigns (owner_id, name) values ($1, 'Mesa')`, [mestre]),
  );
});

describe("biblioteca", () => {
  it("nasce com os três livros do site", async () => {
    const books = await rows<{ slug: string }>(
      t.db,
      `select slug from library_books order by position`,
    );
    expect(books.map((b) => b.slug)).toEqual([
      "livro-de-regras",
      "livro-do-mestre",
      "historia-do-mundo",
    ]);
  });

  it("Livro do Mestre e capítulos secretos só para quem mestra", async () => {
    await capitulo("combate", "livro-de-regras");
    await capitulo("segredos", "livro-do-mestre");
    await capitulo("era-perdida", "historia-do-mundo", "mestres");

    const ver = (user: string) =>
      t.as(user, async (db) => ({
        livros: (
          await rows<{ slug: string }>(db, `select slug from library_books order by position`)
        ).map((r) => r.slug),
        paginas: (
          await rows<{ slug: string }>(db, `select slug from library_pages order by slug`)
        ).map((r) => r.slug),
      }));

    expect(await ver(jogador)).toEqual({
      livros: ["livro-de-regras", "historia-do-mundo"],
      paginas: ["combate"],
    });
    expect(await ver(mestre)).toEqual({
      livros: ["livro-de-regras", "livro-do-mestre", "historia-do-mundo"],
      paginas: ["combate", "era-perdida", "segredos"],
    });
  });

  it("só editores escrevem; mestre de mesa não", async () => {
    const id = await bookId("livro-de-regras");
    await expect(
      t.as(mestre, (db) =>
        db.query(
          `insert into library_pages (book_id, slug, title, updated_by) values ($1, 'x', 'X', $2)`,
          [id, mestre],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await t.as(mestre, (db) => db.query(`update library_books set title = 'Hackeado'`));
    const [livro] = await rows<{ title: string }>(
      t.db,
      `select title from library_books where id = $1`,
      [id],
    );
    expect(livro!.title).toBe("Livro de Regras");
    // O editor não consegue se passar por outra pessoa no autor da edição.
    await expect(capituloComo(editora, mestre)).rejects.toThrow(/row-level security/);
  });

  it("ninguém se promove a editor pela API", async () => {
    await expect(
      t.as(jogador, (db) =>
        db.query(`insert into library_editors (user_id) values ($1)`, [jogador]),
      ),
    ).rejects.toThrow();
    const proprios = await t.as(jogador, (db) => rows(db, `select * from library_editors`));
    expect(proprios).toEqual([]);
  });

  it("visitante sem login não lê nada", async () => {
    await expect(t.asAnon((db) => db.query(`select * from library_books`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("busca em português respeita quem pode ler", async () => {
    await capitulo(
      "energias",
      "livro-de-regras",
      "todos",
      "As energias fluem pelo corpo do conjurador.",
    );
    await capitulo(
      "segredo",
      "livro-do-mestre",
      "todos",
      "A energia proibida nunca deve ser revelada.",
    );
    const busca = (user: string) =>
      t.as(user, (db) =>
        rows<{ page_slug: string; snippet: string }>(db, `select * from search_library('energia')`),
      );
    const doJogador = await busca(jogador);
    expect(doJogador.map((r) => r.page_slug)).toEqual(["energias"]);
    expect(doJogador[0]!.snippet).toContain("«energias»");
    expect((await busca(mestre)).map((r) => r.page_slug).sort()).toEqual(["energias", "segredo"]);
  });
});

async function capituloComo(user: string, autor: string) {
  const id = await bookId("livro-de-regras");
  return t.as(user, (db) =>
    db.query(
      `insert into library_pages (book_id, slug, title, updated_by) values ($1, 'y', 'Y', $2)`,
      [id, autor],
    ),
  );
}
