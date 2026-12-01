/**
 * Shared plumbing for `/api/v1/*` — the transport native clients (Android) use.
 *
 * Auth: Better Auth's `bearer()` plugin is enabled in `@/lib/auth/server`, so a
 * native app signs in over `/api/auth/sign-in/email`, keeps the returned session
 * token in the Android Keystore, and sends it as `Authorization: Bearer …`.
 * Sessions are therefore the same rows the web app uses — one account, one
 * identity, both clients.
 */
import type { Sql } from "@/lib/db";
import { auth } from "@/lib/auth/server";
import { authConfigured, DEV_USER_ID } from "@/lib/auth/verify.server";
import { PairError } from "@/lib/emigo/pairing.server";
import { TogetherError } from "@/lib/emigo/together.server";

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export function json(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers,
    },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return json(
      { error: { code: error.code, message: error.message } },
      error.status,
    );
  }
  if (error instanceof PairError) {
    return json({ error: { code: error.code, message: error.message } }, error.status);
  }
  if (error instanceof TogetherError) {
    return json({ error: { code: error.code, message: error.message } }, error.status);
  }
  const message = error instanceof Error ? error.message : "";
  // Errors thrown by the shared access helpers are user-facing 4xx conditions.
  if (/^(Pick a friend|You can only|That person|That chat|Use a JPEG|That photo|Write a message)/.test(message)) {
    return json({ error: { code: "forbidden", message } }, 403);
  }
  console.error("[api/v1]", error);
  return json(
    { error: { code: "internal", message: "Something went wrong." } },
    500,
  );
}

/** Resolve the caller from the request's bearer token / session cookie. */
export async function resolveUser(request: Request): Promise<string> {
  const session = await auth.api
    .getSession({ headers: request.headers })
    .catch(() => null);
  if (session?.user?.id) return session.user.id;

  if (!authConfigured) {
    // Mirrors requireUserId(): never share one dev user against a real database.
    if (process.env.DATABASE_URL?.trim()) {
      throw new HttpError(401, "unauthorized", "Sign in required.");
    }
    return DEV_USER_ID;
  }
  throw new HttpError(401, "unauthorized", "Sign in required.");
}

// ── rate limiting ────────────────────────────────────────────────────────────

const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 5_000;

export function rateLimit(key: string, limit = 240, windowMs = 60_000): void {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    // Bounded memory: drop everything already expired.
    for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k);
  }
  const bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new HttpError(429, "rate_limited", "Too many requests. Try again shortly.");
  }
}

/** Test hook — the limiter is process-local, so tests reset between cases. */
export function resetRateLimits(): void {
  buckets.clear();
}

// ── request parsing ──────────────────────────────────────────────────────────

const MAX_JSON_BYTES = 8_000_000;

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (!raw) return {};
  if (raw.length > MAX_JSON_BYTES) {
    throw new HttpError(413, "too_large", "That payload is too large.");
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "invalid_json", "Send a JSON object.");
  }
}

export function str(
  value: unknown,
  field: string,
  max: number,
  options: { required?: boolean } = {},
): string {
  if (typeof value !== "string") {
    if (options.required) throw new HttpError(400, "invalid", `${field} is required.`);
    return "";
  }
  const clean = value.trim();
  if (!clean && options.required) {
    throw new HttpError(400, "invalid", `${field} is required.`);
  }
  if (clean.length > max) {
    throw new HttpError(400, "invalid", `${field} must be ${max} characters or fewer.`);
  }
  return clean;
}

export function int(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  // `null` (a missing query param) must fall back, not coerce to 0.
  if (value === null || value === undefined || value === "") return fallback;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function idempotencyKey(request: Request): string {
  const header = request.headers.get("idempotency-key") ?? "";
  return header.replace(/[^A-Za-z0-9._:-]/g, "").slice(0, 120);
}

// ── idempotency ──────────────────────────────────────────────────────────────

export async function runIdempotent<T>(
  sql: Sql,
  userId: string,
  key: string,
  route: string,
  run: () => Promise<T>,
): Promise<T> {
  if (!key) return run();
  const existing = await sql<{ response: string }>`
    select response from api_idempotency
    where user_id = ${userId} and idem_key = ${key}
  `;
  if (existing[0]) {
    try {
      return JSON.parse(existing[0].response) as T;
    } catch {
      /* corrupt cache entry — recompute below */
    }
  }
  const result = await run();
  await sql`
    insert into api_idempotency (user_id, idem_key, route, response)
    values (${userId}, ${key}, ${route}, ${JSON.stringify(result)})
    on conflict (user_id, idem_key) do nothing
  `;
  return result;
}

/** Record a security-relevant action. Never store message contents. */
export async function audit(
  sql: Sql,
  userId: string | null,
  kind: string,
  detail = "",
): Promise<void> {
  try {
    await sql`
      insert into security_events (user_id, kind, detail)
      values (${userId}, ${kind}, ${detail.slice(0, 300)})
    `;
  } catch {
    /* auditing must never break the request */
  }
}
