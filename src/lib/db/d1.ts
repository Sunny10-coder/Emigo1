/**
 * Cloudflare D1 driver (Workers runtime).
 *
 * The application's queries were written for Postgres (PGlite/Neon). Rather than
 * maintain two copies of ~90 statements, this driver translates the small,
 * well-defined set of Postgres constructs the app actually uses into their
 * SQLite equivalents. Each rule below is covered by `d1-dialect.test.ts`, and
 * the whole API acceptance suite runs through this translator against a local
 * SQLite D1 stand-in, so a construct that stops translating fails loudly in
 * tests instead of silently in production.
 *
 * Translation rules:
 *   1. `$1, $2, …`        -> `?1, ?2, …`      (SQLite numbered parameters)
 *   2. `now()`            -> `strftime('%Y-%m-%dT%H:%M:%fZ','now')`
 *                            (ISO-8601 UTC, the format JS writes, so string
 *                             comparison is time comparison)
 *   3. `now() ± interval '<n> <unit>'`
 *                        -> `strftime(…,'now','±<n> <unit>')`
 *   4. `x::text` etc.     -> `x`               (SQLite is dynamically typed; the
 *                            casts in this app exist only to disambiguate
 *                            parameter types for Postgres)
 *   5. `for update`       -> dropped           (D1 has no row locks; atomicity
 *                            comes from `batch()`, which commits or rolls back
 *                            the whole list)
 *   6. `as exists`        -> `as "exists"`     (reserved word in SQLite)
 *
 * Everything else the app uses is already valid SQLite: `on conflict … do
 * nothing/update set … = excluded.…`, `returning`, partial and expression
 * indexes, `current_date`, `true`/`false` literals.
 */

type Row = Record<string, unknown>;

export interface D1Result<T = Row> {
  results: T[];
  success: boolean;
  meta?: { changes?: number; last_row_id?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Row>(): Promise<D1Result<T>>;
  first<T = Row>(): Promise<T | null>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch<T = Row>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

const NOW_INTERVAL = new RegExp(
  `now\\(\\)\\s*([+-])\\s*interval\\s*'\\s*(\\d+)\\s+(years?|months?|weeks?|days?|hours?|minutes?|seconds?)\\s*'`,
  "gi",
);

const CAST =
  /::\s*(text|boolean|bool|int|integer|bigint|smallint|numeric|uuid|timestamptz|date)\b/gi;

/** Translate one Postgres statement into its SQLite equivalent. */
export function toSqlite(text: string): string {
  return (
    text
      // 3. interval arithmetic first: it consumes the `now()` token.
      .replace(
        NOW_INTERVAL,
        (_m, sign: string, n: string, unit: string) =>
          `strftime('%Y-%m-%dT%H:%M:%fZ','now','${sign}${n} ${unit.toLowerCase()}')`,
      )
      // 2. bare now()
      .replace(/\bnow\s*\(\s*\)/gi, NOW)
      // 4. casts
      .replace(CAST, "")
      // 1. numbered placeholders
      .replace(/\$(\d+)/g, "?$1")
      // 5. row locks
      .replace(/\s+for\s+(?:no\s+key\s+)?update\b/gi, "")
      // 6. `as exists` — a legal Postgres alias, a reserved word in SQLite.
      .replace(/\bas\s+exists\b/gi, 'as "exists"')
  );
}

/**
 * Normalize values D1 refuses or stores differently:
 * booleans -> 1/0, Dates -> ISO strings, undefined -> null.
 */
export function toSqliteValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export interface BatchStatement {
  text: string;
  params: unknown[];
}

/** D1-backed SQL surface (matches `Sql` in `@/lib/db`). */
export interface D1Sql {
  <T = Row>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]>;
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** Atomic statement list; commits all or nothing (D1 `batch()`). */
  batch<T = Row>(statements: BatchStatement[]): Promise<T[][]>;
}

export function createD1Sql(db: D1Database): D1Sql {
  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const stmt = db.prepare(toSqlite(text));
    const bound = params.length ? stmt.bind(...params.map(toSqliteValue)) : stmt;
    const result = await bound.all<T>();
    return result.results ?? [];
  };

  const sql = (async <T = Row>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) text += `$${i + 1}${strings[i + 1]}`;
    return run<T>(text, values);
  }) as D1Sql;

  sql.query = <T = Row>(text: string, params: unknown[] = []) => run<T>(text, params);

  sql.batch = async <T = Row>(statements: BatchStatement[]): Promise<T[][]> => {
    if (statements.length === 0) return [];
    const prepared = statements.map(({ text, params }) => {
      const stmt = db.prepare(toSqlite(text));
      return params.length ? stmt.bind(...params.map(toSqliteValue)) : stmt;
    });
    const results = await db.batch<T>(prepared);
    return results.map((r) => r.results ?? []);
  };

  return sql;
}
