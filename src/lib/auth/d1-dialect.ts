/**
 * Kysely dialect for Better Auth over a Cloudflare D1 binding.
 *
 * Better Auth's Kysely adapter is what the Postgres path uses too; only the
 * dialect changes. SQLite's compiler/adapter are Kysely's own, so the schema and
 * queries match `migrations/d1/0001_init.sql` exactly.
 *
 * Transactions: D1 has no interactive transactions. Kysely issues
 * begin/commit/rollback as statements; D1 refuses the `begin` statement. Better
 * Auth's writes are single-statement upserts, so the transaction hooks below are
 * explicit no-ops once a transaction has started — statements still run, and any
 * multi-statement guarantee the app needs goes through `Sql.batch()`, which maps
 * onto D1's real atomic primitive.
 */
import {
  CompiledQuery,
  type DatabaseConnection,
  type DatabaseIntrospector,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryCompiler,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from "kysely";

import type { D1Database } from "@/lib/db/d1";

export function d1Dialect(
  getDatabase: () => Promise<D1Database> | D1Database,
): Dialect {
  return {
    createAdapter: () => new SqliteAdapter(),
    createDriver: () => new D1Driver(getDatabase),
    createQueryCompiler: (): QueryCompiler => new SqliteQueryCompiler(),
    createIntrospector: (db: Kysely<unknown>): DatabaseIntrospector =>
      new SqliteIntrospector(db),
  };
}

class D1Driver implements Driver {
  private db: D1Database | undefined;

  constructor(private readonly getDatabase: () => Promise<D1Database> | D1Database) {}

  async init(): Promise<void> {
    this.db = await this.getDatabase();
  }

  async acquireConnection(): Promise<DatabaseConnection> {
    this.db ??= await this.getDatabase();
    return new D1Connection(this.db);
  }

  async releaseConnection(): Promise<void> {
    // Connections are stateless handles over the binding.
  }

  async beginTransaction(): Promise<void> {
    // No interactive transactions on D1; see the file header.
  }

  async commitTransaction(): Promise<void> {}

  async rollbackTransaction(): Promise<void> {}

  async destroy(): Promise<void> {}
}

class D1Connection implements DatabaseConnection {
  constructor(private readonly db: D1Database) {}

  async executeQuery<R>(compiled: CompiledQuery): Promise<QueryResult<R>> {
    const stmt = this.db.prepare(compiled.sql);
    const bound = compiled.parameters.length
      ? stmt.bind(...(compiled.parameters as unknown[]))
      : stmt;
    const result = await bound.all<R>();
    const rows = result.results ?? [];
    // `meta` is present at runtime on D1 and on the node:sqlite stand-in.
    const meta = (result as unknown as { meta?: { changes?: number; last_row_id?: number } })
      .meta;
    return {
      rows,
      numAffectedRows:
        typeof meta?.changes === "number" ? BigInt(meta.changes) : undefined,
      insertId:
        typeof meta?.last_row_id === "number" && meta.last_row_id
          ? BigInt(meta.last_row_id)
          : undefined,
    };
  }

  streamQuery<R>(
    _compiled: CompiledQuery,
    _chunkSize?: number,
  ): AsyncIterableIterator<QueryResult<R>> {
    throw new Error("Streaming queries are not supported on D1");
  }
}
