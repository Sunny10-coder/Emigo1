/**
 * Cloudflare R2 media store (private bucket).
 *
 * Objects are read only through the app's authenticated route
 * (`/api/v1/media/:id`), which checks that the caller is the owner or an active
 * partner before calling `get`. The bucket itself is never public: no `r2.dev`
 * host, no custom domain, no signed URLs are handed to clients.
 *
 * The binding is injected per isolate (`setR2Binding`) or read from the
 * `cloudflare:workers` env.
 */
import { isSafeKey, MediaConfigError } from "./contract";
import type { MediaStore } from "./contract";

interface R2ObjectBody {
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2Bucket {
  put(key: string, value: Uint8Array): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<unknown>;
}

const globalRef = globalThis as typeof globalThis & { __emigoR2__?: R2Bucket };

export function setR2Binding(bucket: R2Bucket): void {
  globalRef.__emigoR2__ = bucket;
}

async function bucket(): Promise<R2Bucket> {
  if (globalRef.__emigoR2__) return globalRef.__emigoR2__;
  try {
    // Present only inside the Workers runtime; bundled as external there.
    const mod = (await import(/* @vite-ignore */ "cloudflare:workers")) as unknown as {
      env?: { MEDIA?: R2Bucket };
    };
    if (mod.env?.MEDIA) {
      globalRef.__emigoR2__ = mod.env.MEDIA;
      return mod.env.MEDIA;
    }
  } catch {
    // Not running on Workers — fall through to a clear configuration error.
  }
  throw new MediaConfigError(
    "MEDIA_DRIVER=r2 needs the MEDIA R2 binding (wrangler.jsonc → r2_buckets).",
  );
}

export class R2MediaStore implements MediaStore {
  readonly driver = "r2" as const;

  async put(key: string, bytes: Uint8Array): Promise<void> {
    if (!isSafeKey(key)) throw new MediaConfigError("Invalid media key");
    await (await bucket()).put(key, bytes);
  }

  async get(key: string): Promise<Uint8Array | null> {
    if (!isSafeKey(key)) throw new MediaConfigError("Invalid media key");
    const object = await (await bucket()).get(key);
    if (!object) return null;
    return new Uint8Array(await object.arrayBuffer());
  }

  async remove(key: string): Promise<void> {
    if (!isSafeKey(key)) throw new MediaConfigError("Invalid media key");
    await (await bucket()).delete(key);
  }
}
