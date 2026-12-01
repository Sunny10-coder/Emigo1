/**
 * Cloudflare R2 media store (private bucket).
 *
 * Objects are read only through the app's authenticated route
 * (`/api/v1/media/:id`), which checks that the caller is the owner or an active
 * partner before calling `get`. The bucket itself is never public: no `r2.dev`
 * host, no custom domain, no signed URLs are handed to clients.
 *
 * The binding comes from the Worker environment.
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

async function bucket(): Promise<R2Bucket> {
  if (import.meta.env.VITE_EMIGO_WORKER) {
    const { env } = await import("cloudflare:workers");
    const binding = env.MEDIA as R2Bucket | undefined;
    if (binding) return binding;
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
