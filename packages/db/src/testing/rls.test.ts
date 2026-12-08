import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./database";

let t: TestDatabase;
let mestre: string;
let jogadora: string;
let jogador: string;
let estranho: string;
let campanha: string;

const one = async <T>(db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows[0];
const count = async (db: PGlite, sql: string, params: unknown[] = []) =>
  (await db.query(sql, params)).rows.length;

async function criarCampanha(owner: string, name = "Mesa de teste"): Promise<string> {
  const id = crypto.randomUUID();
  await t.as(owner, (db) =>
    db.query(`insert into campaigns (id, owner_id, name) values ($1, $2, $3)`, [id, owner, name]),
  );
  return id;
}

async function convidar(campaignId: string, role = "jogador", extra = ""): Promise<string> {
  const row = await t.as(mestre, (db) =>
    one<{ code: string }>(
      db,
      `insert into campaign_invites (campaign_id, role, created_by ${extra ? ", expires_at" : ""})
       values ($1, $2, $3 ${extra ? `, ${extra}` : ""}) returning code`,
      [campaignId, role, mestre],
    ),
  );
  return row!.code;
}

beforeEach(async () => {
  t = await createTestDatabase();
  mestre = await t.createUser("mestre@teste.dev");
  jogadora = await t.createUser("jogadora@teste.dev");
  jogador = await t.createUser("jogador@teste.dev");
  estranho = await t.createUser("estranho@teste.dev");
  campanha = await criarCampanha(mestre);
  for (const user of [jogadora, jogador]) {
    const code = await convidar(campanha);
    await t.as(user, (db) => db.query(`select accept_invite($1)`, [code]));
  }
});

describe("campanhas", () => {
  it("quem cria vira mestre", async () => {
    const row = await t.as(mestre, (db) =>
      one<{ role: string }>(db, `select role from campaign_members where user_id = $1`, [mestre]),
    );
    expect(row?.role).toBe("mestre");
  });

  it("quem não é membro não vê a campanha nem os membros", async () => {
    await t.as(estranho, async (db) => {
      expect(await count(db, `select 1 from campaigns`)).toBe(0);
      expect(await count(db, `select 1 from campaign_members`)).toBe(0);
    });
  });

  it("campanhas não se misturam", async () => {
    const outra = await criarCampanha(estranho, "Outra mesa");
    await t.as(jogadora, async (db) => {
      const ids = (await db.query<{ id: string }>(`select id from campaigns`)).rows.map(
        (r) => r.id,
      );
      expect(ids).toEqual([campanha]);
      expect(ids).not.toContain(outra);
    });
  });

  it("visitante sem login não acessa nada", async () => {
    await expect(t.asAnon((db) => db.query(`select * from campaigns`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("jogador não edita a campanha", async () => {
    await t.as(jogadora, (db) =>
      db.query(`update campaigns set name = 'hackeada' where id = $1`, [campanha]),
    );
    const row = await t.as(mestre, (db) => one<{ name: string }>(db, `select name from campaigns`));
    expect(row?.name).toBe("Mesa de teste");
  });
});

describe("convites e membros", () => {
  it("jogador não cria convites", async () => {
    await expect(
      t.as(jogadora, (db) =>
        db.query(`insert into campaign_invites (campaign_id, created_by) values ($1, $2)`, [
          campanha,
          jogadora,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("convite expirado é recusado", async () => {
    const code = await convidar(campanha, "jogador", "now() - interval '1 day'");
    await expect(
      t.as(estranho, (db) => db.query(`select accept_invite($1)`, [code])),
    ).rejects.toThrow(/inválido ou expirado/);
  });

  it("quem tem o código vê a prévia do convite e entra pela função", async () => {
    const code = await convidar(campanha, "observador");
    const previa = await t.as(estranho, (db) =>
      one<{ campaign_name: string; role: string; is_valid: boolean }>(
        db,
        `select * from invite_preview($1)`,
        [code],
      ),
    );
    expect(previa).toEqual({ campaign_name: "Mesa de teste", role: "observador", is_valid: true });

    await t.as(estranho, (db) => db.query(`select accept_invite($1)`, [code]));
    const membro = await t.as(estranho, (db) =>
      one<{ role: string }>(db, `select role from campaign_members where user_id = $1`, [estranho]),
    );
    expect(membro?.role).toBe("observador");
  });

  it("prévia não acha código errado e marca convite esgotado", async () => {
    await t.as(estranho, async (db) =>
      expect(await count(db, `select * from invite_preview('nao-existe')`)).toBe(0),
    );
    const code = await convidar(campanha);
    await t.as(mestre, (db) => db.query(`update campaign_invites set max_uses = 1, uses = 1`));
    const previa = await t.as(estranho, (db) =>
      one<{ is_valid: boolean }>(db, `select is_valid from invite_preview($1)`, [code]),
    );
    expect(previa?.is_valid).toBe(false);
  });

  it("visitante sem login não usa a prévia", async () => {
    const code = await convidar(campanha);
    await expect(
      t.asAnon((db) => db.query(`select * from invite_preview($1)`, [code])),
    ).rejects.toThrow(/permission denied/);
  });

  it("convite não pode dar o papel de mestre", async () => {
    await expect(convidar(campanha, "mestre")).rejects.toThrow(/check constraint/);
  });

  it("mestre promove a co-mestre, que passa a convidar", async () => {
    await t.as(mestre, (db) =>
      db.query(`update campaign_members set role = 'comestre' where user_id = $1`, [jogadora]),
    );
    const code = await t.as(jogadora, (db) =>
      one<{ code: string }>(
        db,
        `insert into campaign_invites (campaign_id, created_by) values ($1, $2) returning code`,
        [campanha, jogadora],
      ),
    );
    expect(code?.code).toMatch(/^[0-9a-f]{32}$/);
  });

  it("jogador não muda papéis nem remove ninguém", async () => {
    await t.as(jogadora, (db) =>
      db.query(`update campaign_members set role = 'comestre' where user_id = $1`, [jogadora]),
    );
    await t.as(jogadora, (db) =>
      db.query(`delete from campaign_members where user_id = $1`, [jogador]),
    );
    const linhas = await t.as(mestre, (db) =>
      db.query<{ user_id: string; role: string }>(
        `select user_id, role from campaign_members where user_id = any($1)`,
        [[jogadora, jogador]],
      ),
    );
    expect(linhas.rows.map((r) => r.role).sort()).toEqual(["jogador", "jogador"]);
  });

  it("mestre remove um jogador", async () => {
    await t.as(mestre, (db) =>
      db.query(`delete from campaign_members where user_id = $1`, [jogador]),
    );
    await t.as(jogador, async (db) => expect(await count(db, `select 1 from campaigns`)).toBe(0));
  });

  it("ninguém rebaixa o dono, mas o jogador pode sair", async () => {
    await t.as(mestre, (db) =>
      db.query(`update campaign_members set role = 'jogador' where user_id = $1`, [mestre]),
    );
    const dono = await t.as(mestre, (db) =>
      one<{ role: string }>(db, `select role from campaign_members where user_id = $1`, [mestre]),
    );
    expect(dono?.role).toBe("mestre");

    await t.as(jogador, (db) =>
      db.query(`delete from campaign_members where user_id = $1`, [jogador]),
    );
    await t.as(jogador, async (db) => expect(await count(db, `select 1 from campaigns`)).toBe(0));
  });
});

describe("personagens", () => {
  async function criarFicha(owner: string, status = "rascunho"): Promise<string> {
    const id = crypto.randomUUID();
    await t.as(owner, (db) =>
      db.query(
        `insert into characters (id, campaign_id, owner_id, name, status) values ($1, $2, $3, 'Heroína', $4)`,
        [id, campanha, owner, status],
      ),
    );
    return id;
  }

  it("outros jogadores só veem fichas aprovadas; o mestre vê todas", async () => {
    const ficha = await criarFicha(jogadora, "pendente");
    await t.as(jogador, async (db) => expect(await count(db, `select 1 from characters`)).toBe(0));
    await t.as(mestre, async (db) => expect(await count(db, `select 1 from characters`)).toBe(1));

    await t.as(mestre, (db) =>
      db.query(`update characters set status = 'aprovado' where id = $1`, [ficha]),
    );
    await t.as(jogador, async (db) => expect(await count(db, `select 1 from characters`)).toBe(1));
  });

  it("o dono não aprova a própria ficha", async () => {
    const ficha = await criarFicha(jogadora);
    await expect(
      t.as(jogadora, (db) =>
        db.query(`update characters set status = 'aprovado' where id = $1`, [ficha]),
      ),
    ).rejects.toThrow(/Só o mestre/);
    await expect(criarFicha(jogadora, "aprovado")).rejects.toThrow(/row-level security/);
  });

  it("o dono envia para revisão e o mestre pede ajustes", async () => {
    const ficha = await criarFicha(jogadora);
    await t.as(jogadora, (db) =>
      db.query(`update characters set status = 'pendente' where id = $1`, [ficha]),
    );
    await t.as(mestre, (db) =>
      db.query(
        `update characters set status = 'ajustes', review_note = 'Rever perícias' where id = $1`,
        [ficha],
      ),
    );
    const row = await t.as(jogadora, (db) =>
      one<{ status: string; review_note: string }>(
        db,
        `select status, review_note from characters`,
      ),
    );
    expect(row).toEqual({ status: "ajustes", review_note: "Rever perícias" });
  });

  it("ficha pendente ou aprovada fica travada para o dono", async () => {
    const ficha = await criarFicha(jogadora, "pendente");
    await expect(
      t.as(jogadora, (db) =>
        db.query(`update characters set name = 'Outra' where id = $1`, [ficha]),
      ),
    ).rejects.toThrow(/só o mestre pode alterá-la/);

    await t.as(jogadora, (db) =>
      db.query(`update characters set status = 'rascunho' where id = $1`, [ficha]),
    );
    await t.as(jogadora, (db) =>
      db.query(`update characters set name = 'Outra', status = 'pendente' where id = $1`, [ficha]),
    );

    await t.as(mestre, (db) =>
      db.query(`update characters set status = 'aprovado' where id = $1`, [ficha]),
    );
    await expect(
      t.as(jogadora, (db) =>
        db.query(`update characters set choices = '{"rank":"x"}' where id = $1`, [ficha]),
      ),
    ).rejects.toThrow(/só o mestre pode alterá-la/);
    await t.as(mestre, (db) =>
      db.query(`update characters set name = 'Corrigida' where id = $1`, [ficha]),
    );
  });

  it("personagem livre é só do dono e não vai para revisão", async () => {
    const livre = crypto.randomUUID();
    await t.as(estranho, (db) =>
      db.query(`insert into characters (id, owner_id, name) values ($1, $2, 'Andarilha')`, [
        livre,
        estranho,
      ]),
    );
    await t.as(estranho, async (db) => {
      await db.query(`update characters set name = 'Andarilha Cinza' where id = $1`, [livre]);
      await expect(
        db.query(`update characters set status = 'pendente' where id = $1`, [livre]),
      ).rejects.toThrow(/characters_livre_sem_revisao/);
    });
    await t.as(mestre, async (db) =>
      expect(await count(db, `select 1 from characters where id = $1`, [livre])).toBe(0),
    );
  });

  it("observador e estranho não criam fichas", async () => {
    await expect(criarFicha(estranho)).rejects.toThrow(/row-level security/);
  });

  it("ficha não muda de campanha", async () => {
    const ficha = await criarFicha(jogadora);
    const outra = await criarCampanha(jogadora, "Minha mesa");
    await expect(
      t.as(jogadora, (db) =>
        db.query(`update characters set campaign_id = $1 where id = $2`, [outra, ficha]),
      ),
    ).rejects.toThrow(/mover a ficha/);
  });
});

describe("regras da mesa", () => {
  async function criarRuleset(owner: string, key: string, isPublic = false): Promise<string> {
    const id = crypto.randomUUID();
    await t.as(owner, (db) =>
      db.query(
        `insert into rulesets (id, owner_id, key, version, name, data, is_public)
         values ($1, $2, $3, '1.0.0', 'Regras', '{}', $4)`,
        [id, owner, key, isPublic],
      ),
    );
    return id;
  }

  async function usarRuleset(campaignId: string, rulesetId: string, user = mestre) {
    await t.as(user, (db) =>
      db.query(`update campaigns set ruleset_id = $1 where id = $2`, [rulesetId, campaignId]),
    );
  }

  it("co-mestre edita as regras da mesa; jogador só lê", async () => {
    const regras = await criarRuleset(mestre, "mesa-um");
    await usarRuleset(campanha, regras);
    const code = await convidar(campanha, "comestre");
    await t.as(estranho, (db) => db.query(`select accept_invite($1)`, [code]));

    await t.as(estranho, (db) =>
      db.query(`update rulesets set name = 'Regras da casa' where id = $1`, [regras]),
    );
    await t.as(jogadora, async (db) => {
      expect(await one(db, `select name from rulesets where id = $1`, [regras])).toEqual({
        name: "Regras da casa",
      });
      await db.query(`update rulesets set name = 'Hack' where id = $1`, [regras]);
    });
    const row = await t.as(mestre, (db) =>
      one(db, `select name from rulesets where id = $1`, [regras]),
    );
    expect(row).toEqual({ name: "Regras da casa" });
  });

  it("mestre não usa o ruleset privado de outra pessoa, mas usa um público", async () => {
    const alheio = await criarRuleset(estranho, "segredo");
    await expect(usarRuleset(campanha, alheio)).rejects.toThrow(/Ruleset indisponível/);

    const publico = await criarRuleset(estranho, "aberto", true);
    await usarRuleset(campanha, publico);
  });
});

describe("notas", () => {
  async function nota(visibility: string): Promise<string> {
    const id = crypto.randomUUID();
    await t.as(jogadora, (db) =>
      db.query(
        `insert into notes (id, campaign_id, author_id, title, visibility) values ($1, $2, $3, $4, $5)`,
        [id, campanha, jogadora, visibility, visibility],
      ),
    );
    return id;
  }

  const titulosVistos = (user: string) =>
    t.as(user, async (db) =>
      (await db.query<{ title: string }>(`select title from notes order by title`)).rows.map(
        (r) => r.title,
      ),
    );

  it("respeita a visibilidade de cada nota", async () => {
    await nota("privada");
    await nota("mestre");
    await nota("grupo");
    const especifica = await nota("especifica");
    await t.as(jogadora, (db) =>
      db.query(`insert into note_shares (note_id, user_id) values ($1, $2)`, [especifica, jogador]),
    );

    expect(await titulosVistos(jogadora)).toEqual(["especifica", "grupo", "mestre", "privada"]);
    expect(await titulosVistos(mestre)).toEqual(["grupo", "mestre"]);
    expect(await titulosVistos(jogador)).toEqual(["especifica", "grupo"]);
    expect(await titulosVistos(estranho)).toEqual([]);
  });

  it("só o autor compartilha a nota", async () => {
    const especifica = await nota("especifica");
    await expect(
      t.as(jogador, (db) =>
        db.query(`insert into note_shares (note_id, user_id) values ($1, $2)`, [
          especifica,
          jogador,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
