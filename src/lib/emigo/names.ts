const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function slugUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
}

export function validUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

export function randomInvite(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return out;
}
