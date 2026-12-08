import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import * as schema from "../schema.js";
import { createTestDatabase } from "./database.js";

const tables = Object.values(schema as Record<string, unknown>).filter((v): v is PgTable =>
  is(v, PgTable),
);

it("o schema Drizzle espelha as colunas das migrações", async () => {
  const t = await createTestDatabase();
  for (const table of tables) {
    const config = getTableConfig(table);
    const { rows } = await t.db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = $1`,
      [config.name],
    );
    const dbColumns = rows.map((r) => r.column_name).sort();
    const drizzleColumns = config.columns.map((c) => c.name).sort();
    expect(drizzleColumns, `tabela ${config.name}`).toEqual(dbColumns);
  }
  expect(tables.length).toBe(8);
});
