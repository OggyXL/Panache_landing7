import { mkdirSync } from "node:fs";
import path from "node:path";

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

/** Append only: each entry runs once, in order. */
const MIGRATIONS = [
  `
  create table users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    name text not null,
    password text not null,
    place jsonb,
    fahrenheit boolean not null default false,
    currency text not null default 'INR',
    created timestamptz not null default now()
  );
  create table sessions (
    hash text primary key,
    "userId" uuid not null references users on delete cascade,
    expires timestamptz not null
  );
  create index on sessions ("userId");
  create table resets (
    hash text primary key,
    "userId" uuid not null references users on delete cascade,
    expires timestamptz not null
  );
  create table attempts (key text not null, at timestamptz not null default now());
  create index on attempts (key, at);
  create table photos (
    id uuid primary key default gen_random_uuid(),
    "userId" uuid not null references users on delete cascade,
    mime text not null,
    data bytea not null,
    created timestamptz not null default now()
  );
  create index on photos ("userId");
  create table items (
    id uuid primary key default gen_random_uuid(),
    "userId" uuid not null references users on delete cascade,
    name text not null,
    category text not null,
    type text not null,
    color text not null,
    pattern text not null,
    occasions text[] not null,
    warmth int not null,
    rainproof boolean not null,
    brand text not null,
    size text not null,
    cost double precision,
    "boughtOn" text,
    notes text not null,
    tags text[] not null,
    favourite boolean not null,
    "inWash" boolean not null,
    archived boolean not null,
    "photoId" uuid references photos on delete set null,
    sample boolean not null default false,
    created timestamptz not null default now()
  );
  create index on items ("userId");
  create table outfits (
    id uuid primary key default gen_random_uuid(),
    "userId" uuid not null references users on delete cascade,
    name text not null,
    "itemIds" text[] not null,
    occasion text not null,
    notes text not null,
    favourite boolean not null,
    created timestamptz not null default now()
  );
  create index on outfits ("userId");
  create table entries (
    id uuid primary key default gen_random_uuid(),
    "userId" uuid not null references users on delete cascade,
    date text not null,
    "itemIds" text[] not null,
    "outfitId" uuid references outfits on delete set null,
    occasion text not null,
    worn boolean not null,
    created timestamptz not null default now()
  );
  create index on entries ("userId", date);
  create table trips (
    id uuid primary key default gen_random_uuid(),
    "userId" uuid not null references users on delete cascade,
    name text not null,
    destination text not null,
    "packLight" boolean not null,
    days jsonb not null,
    packed text[] not null,
    extras jsonb not null,
    created timestamptz not null default now()
  );
  create index on trips ("userId");
  `,
];

async function migrate(db: Db, exec: (q: Queryable, sql: string) => Promise<unknown>) {
  await db.tx(async (q) => {
    // One server at a time, so parallel cold starts don't race.
    await q.query("select pg_advisory_xact_lock(7340112)");
    await q.query("create table if not exists migrations (n int primary key)");
    const [{ n }] = await q.query<{ n: number }>("select coalesce(max(n), 0)::int as n from migrations");
    for (let i = n; i < MIGRATIONS.length; i++) {
      await exec(q, MIGRATIONS[i]);
      await q.query("insert into migrations values ($1)", [i + 1]);
    }
  });
}

export async function openPostgres(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 10_000 });
  pool.on("error", (e) => console.error("Database connection lost:", e.message));
  const db: Db = {
    query: async <T,>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn({ query: async <T,>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[] });
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
  await migrate(db, (q, sql) => q.query(sql));
  return db;
}

/** Embedded Postgres for local use and tests. `dir` undefined keeps it in memory. */
export async function openEmbedded(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir ? { dataDir: dir } : {});
  const execs = new WeakMap<Queryable, (sql: string) => Promise<unknown>>();
  const db: Db = {
    query: async <T,>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params)).rows,
    tx: (fn) =>
      lite.transaction((t) => {
        const q: Queryable = { query: async <T,>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params)).rows };
        execs.set(q, (sql) => t.exec(sql));
        return fn(q);
      }),
  };
  await migrate(db, (q, sql) => execs.get(q)!(sql));
  return db;
}

const store = globalThis as typeof globalThis & { __wearwiseDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!store.__wearwiseDb) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.VERCEL) throw new Error("Set DATABASE_URL: this host has no permanent disk for the embedded database.");
    const opening = url ? openPostgres(url) : openEmbedded(process.env.WEARWISE_DATA_DIR === "memory" ? undefined : path.resolve(/* turbopackIgnore: true */ process.env.WEARWISE_DATA_DIR ?? ".data/db"));
    store.__wearwiseDb = opening;
    opening.catch(() => (store.__wearwiseDb = undefined));
  }
  return store.__wearwiseDb;
}
export const setDbForTests = (db: Db) => (store.__wearwiseDb = Promise.resolve(db));
