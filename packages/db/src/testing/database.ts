import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATIONS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../supabase/migrations",
);

/**
 * Imita o mínimo do Supabase que as migrações usam: schema auth com users e auth.uid(),
 * os papéis anon / authenticated e realtime.messages com realtime.topic(). auth.uid() lê o
 * "sub" do JWT de request.jwt.claims e realtime.topic() lê realtime.topic, como no Supabase.
 */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create schema realtime;
  create table realtime.messages (
    id bigint generated always as identity primary key,
    topic text not null,
    extension text not null,
    payload jsonb
  );
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable as $$
    select nullif(current_setting('realtime.topic', true), '')
  $$;
  grant usage on schema realtime to anon, authenticated;
  grant select, insert on realtime.messages to authenticated;
`;

export interface TestDatabase {
  readonly db: PGlite;
  /** Cria um usuário em auth.users e devolve o id. */
  createUser(email: string): Promise<string>;
  /** Roda consultas como um usuário logado, sujeito à RLS. */
  as<T>(userId: string, fn: (db: PGlite) => Promise<T>): Promise<T>;
  /** Roda consultas como visitante sem login. */
  asAnon<T>(fn: (db: PGlite) => Promise<T>): Promise<T>;
}

/** Banco Postgres em memória com todas as migrações aplicadas. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
  }

  let counter = 0;
  const runAs = async <T>(role: string, sub: string, fn: (db: PGlite) => Promise<T>) =>
    db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub, role }),
      ]);
      return fn(tx as unknown as PGlite);
    });

  return {
    db,
    async createUser(email) {
      counter++;
      const id = `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
      await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
      return id;
    },
    as: (userId, fn) => runAs("authenticated", userId, fn),
    asAnon: (fn) => runAs("anon", "", fn),
  };
}
