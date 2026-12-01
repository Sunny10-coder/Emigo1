/** Shared media contract, so drivers can be imported without cycles. */

export type MediaDriver = "local" | "s3" | "r2";

export interface MediaStore {
  readonly driver: MediaDriver;
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  remove(key: string): Promise<void>;
}

export class MediaConfigError extends Error {}

/**
 * Media keys are `<owner>/<uuid>.bin`. Reject traversal, absolute paths and
 * empty segments so a key can never escape the storage root.
 */
export function isSafeKey(key: string): boolean {
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,159}$/.test(key)) return false;
  if (key.includes("..") || key.includes("//")) return false;
  return key.split("/").every((part) => part.length > 0 && part !== ".");
}
