import type { WidgetSlot } from "./types";

const KEY = "emigo.widget.v1";

type CacheShape = { userId: string; slots: WidgetSlot[] };

export function readWidgetCache(userId: string): WidgetSlot[] | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheShape;
    if (!parsed || parsed.userId !== userId || !Array.isArray(parsed.slots)) return null;
    return parsed.slots;
  } catch {
    return null;
  }
}

export function writeWidgetCache(userId: string, slots: WidgetSlot[]): void {
  try {
    const payload: CacheShape = { userId, slots };
    localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* private mode / quota — the in-memory widget still works */
  }
}

export function clearWidgetCache(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function deviceId(): string {
  const key = "emigo.device";
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return "this-browser";
  }
}
