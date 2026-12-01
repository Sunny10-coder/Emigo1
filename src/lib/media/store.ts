/**
 * Private media storage abstraction (server-only).
 *
 * Bytes never live in Postgres — `media_objects` holds metadata and a key.
 * Two drivers:
 *
 *   local  (default) — files under `.data/media` in the project. Used by the
 *                      local dev environment and the test suite. Vercel's
 *                      filesystem is read-only, so this driver is for local /
 *                      self-hosted runs only.
 *   s3     — any S3-compatible bucket (AWS, R2, MinIO, Backblaze). Requires
 *                      MEDIA_S3_BUCKET / MEDIA_S3_REGION / MEDIA_S3_ENDPOINT and
 *                      credentials in the deployment environment. The driver is
 *                      intentionally NOT implemented here: provisioning buckets
 *                      is outside this assignment, and a half-working upload
 *                      that silently writes nowhere would be worse than a clear
 *                      configuration error.
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type MediaDriver = "local" | "s3";

export interface MediaStore {
  readonly driver: MediaDriver;
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  remove(key: string): Promise<void>;
}

export class MediaConfigError extends Error {}

const LOCAL_ROOT = join(process.cwd(), ".data", "media");

/**
 * Media keys are `<owner>/<uuid>.bin`. Reject traversal, absolute paths and
 * empty segments so a key can never escape the storage root.
 */
export function isSafeKey(key: string): boolean {
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,159}$/.test(key)) return false;
  if (key.includes("..") || key.includes("//")) return false;
  return key.split("/").every((part) => part.length > 0 && part !== ".");
}

class LocalMediaStore implements MediaStore {
  readonly driver = "local" as const;

  private path(key: string): string {
    if (!isSafeKey(key)) throw new MediaConfigError("Invalid media key");
    const resolved = join(LOCAL_ROOT, key);
    if (!resolved.startsWith(`${LOCAL_ROOT}/`)) {
      throw new MediaConfigError("Invalid media key");
    }
    return resolved;
  }

  async put(key: string, bytes: Uint8Array): Promise<void> {
    const target = this.path(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }

  async get(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.path(key)));
    } catch {
      return null;
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await unlink(this.path(key));
    } catch {
      /* already gone */
    }
  }
}

/**
 * S3 driver placeholder: fails loudly with instructions instead of pretending to
 * store a file. Swap this class for an S3 client once the bucket exists.
 */
class S3MediaStore implements MediaStore {
  readonly driver = "s3" as const;

  private fail(): never {
    throw new MediaConfigError(
      "MEDIA_DRIVER=s3 is configured but the S3 driver is not wired up yet. " +
        "Provide MEDIA_S3_BUCKET, MEDIA_S3_REGION, MEDIA_S3_ENDPOINT and " +
        "MEDIA_S3_ACCESS_KEY_ID / MEDIA_S3_SECRET_ACCESS_KEY, then implement " +
        "S3MediaStore with the @aws-sdk/client-s3 client. Use MEDIA_DRIVER=local " +
        "for local development.",
    );
  }

  async put(): Promise<void> {
    this.fail();
  }

  async get(): Promise<Uint8Array | null> {
    this.fail();
  }

  async remove(): Promise<void> {
    this.fail();
  }
}

let cached: MediaStore | null = null;

export function mediaStore(): MediaStore {
  if (cached) return cached;
  const driver = (process.env.MEDIA_DRIVER ?? "local").trim().toLowerCase();
  cached = driver === "s3" ? new S3MediaStore() : new LocalMediaStore();
  return cached;
}

/** The public (authorized) URL a client uses to fetch this object. */
export function mediaUrl(id: string): string {
  return `/api/v1/media/${id}`;
}

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
