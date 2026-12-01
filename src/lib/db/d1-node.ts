/**
 * Local stand-in for the Cloudflare D1 binding, backed by `node:sqlite`.
 *
 * Used by `npm run dev` / `npm run test:api` with `DB_BACKEND=d1` so the exact
 * SQL that runs in production can be exercised without the Cloudflare runtime.
 * The `D1Database` surface it implements is the same one workerd exposes, and
 * `batch()` reproduces D1's all-or-nothing semantics with a transaction.
 *
 * Imported dynamically from `@/lib/db` only on the Node path, so a Workers
 * bundle never pulls in `node:sqlite`.
 */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import type { D1Database, D1PreparedStatement, D1Result } from "./d1.ts";

type Row = Record<string, unknown>;

class NodePreparedStatement implements D1PreparedStatement {
  private readonly db: DatabaseSync;
  private readonly sql: string;
  private readonly params: unknown[];

  constructor(db: DatabaseSync, sql: string, params: unknown[] = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new NodePreparedStatement(this.db, this.sql, values);
  }

  // node:sqlite binds by passing arguments to run/get/all (no `bind()` method).
  private args(): unknown[] {
    return this.params.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v));
  }

  async all<T = Row>(): Promise<D1Result<T>> {
    const rows = this.db.prepare(this.sql).all(...(this.args() as never[])) as T[];
    // D1 reports the affected-row count on every result. node:sqlite only
    // exposes it for writes, so ask the connection for the last change count.
    const changes =
      rows.length === 0
        ? ((this.db.prepare("select changes() as c").get() as { c?: number })?.c ?? 0)
        : 0;
    return { results: rows, success: true, meta: { changes } };
  }

  async first<T = Row>(): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...(this.args() as never[]));
    return (row as T) ?? null;
  }

  async run(): Promise<D1Result> {
    this.db.prepare(this.sql).run(...(this.args() as never[]));
    return { results: [], success: true };
  }
}

class NodeD1Database implements D1Database {
  readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  prepare(sql: string): D1PreparedStatement {
    return new NodePreparedStatement(this.db, sql);
  }

  async batch<T = Row>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    // D1 runs a batch as one implicit transaction: any failure rolls back the
    // whole list. Mirror that so a partial pairing cannot be observed locally.
    this.db.exec("begin immediate");
    try {
      const out: D1Result<T>[] = [];
      for (const statement of statements) out.push(await statement.all<T>());
      this.db.exec("commit");
      return out;
    } catch (error) {
      this.db.exec("rollback");
      throw error;
    }
  }
}

/** Apply `migrations/d1/*.sql` in name order (wrangler does this in production). */
export function applyD1Migrations(db: DatabaseSync, dir = "migrations/d1"): void {
  db.exec(
    "create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
  );
  const applied = new Set(
    (db.prepare("select name from d1_migrations").all() as { name: string }[]).map(
      (r) => r.name,
    ),
  );
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (applied.has(file)) continue;
    const body = readFileSync(join(dir, file), "utf8");
    db.exec("begin");
    try {
      db.exec(body);
      db.prepare("insert into d1_migrations (name) values (?)").run(file);
      db.exec("commit");
    } catch (error) {
      db.exec("rollback");
      throw new Error(`D1 migration ${file} failed: ${(error as Error).message}`);
    }
  }
}

/** Open an in-memory (or file-backed) SQLite database as a D1 database. */
export function createNodeD1(options: { file?: string; migrate?: boolean } = {}): D1Database {
  const db = new DatabaseSync(options.file ?? ":memory:");
  db.exec("pragma foreign_keys = on");
  if (options.migrate !== false) applyD1Migrations(db);
  return new NodeD1Database(db);
}
