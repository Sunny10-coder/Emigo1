/**
 * Shared server-side access rules used by BOTH transports:
 *   - the web app's createServerFn handlers (`./server.ts`)
 *   - the versioned REST API native clients call (`@/lib/api/v1`)
 *
 * Keeping the relationship/permission logic in one place means the Android app
 * and the web app can never disagree about who may see what.
 */
import type { Sql } from "@/lib/db";
import { randomInvite, slugUsername, validUsername } from "./names";

export type ProfileRow = {
  user_id: string;
  display_name: string;
  username: string;
  bio: string;
  avatar_data: string | null;
  invite_code: string;
  discoverable: boolean;
  requests_mode: string;
  needs_setup: boolean;
  notifications: boolean | null;
  theme: string | null;
};

export function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString();
}

export function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function assertJpeg(data: string, max = 1_800_000): void {
  if (!data.startsWith("data:image/jpeg;base64,")) {
    throw new Error("Use a JPEG photo.");
  }
  if (data.length > max) throw new Error("That photo is too large.");
}

export async function relation(
  sql: Sql,
  me: string,
  other: string,
): Promise<{ friends: boolean; blocked: boolean }> {
  const rows = await sql<{ friends: boolean; blocked: boolean }>`
    select
      exists(
        select 1 from friendships
        where user_id = ${me} and friend_id = ${other}
      ) as friends,
      exists(
        select 1 from blocks
        where (user_id = ${me} and blocked_id = ${other})
           or (user_id = ${other} and blocked_id = ${me})
      ) as blocked
  `;
  return { friends: Boolean(rows[0]?.friends), blocked: Boolean(rows[0]?.blocked) };
}

export async function displayName(sql: Sql, userId: string): Promise<string> {
  const rows = await sql<{ display_name: string }>`
    select display_name from profiles where user_id = ${userId}
  `;
  return rows[0]?.display_name ?? "Someone";
}

export async function notify(
  sql: Sql,
  userId: string,
  kind: string,
  title: string,
  body: string,
  href: string,
): Promise<void> {
  const prefs = await sql<{ notifications: boolean }>`
    select notifications from user_settings where user_id = ${userId}
  `;
  if (prefs[0] && prefs[0].notifications === false) return;
  await sql`
    insert into notifications (user_id, kind, title, body, href)
    values (${userId}, ${kind}, ${title}, ${body}, ${href})
  `;
}

export async function ensureProfile(sql: Sql, userId: string): Promise<ProfileRow> {
  const read = async () => {
    const rows = await sql<ProfileRow>`
      select p.user_id, p.display_name, p.username, p.bio, p.avatar_data,
             p.invite_code, p.discoverable, p.requests_mode, p.needs_setup,
             s.notifications, s.theme
      from profiles p
      left join user_settings s on s.user_id = p.user_id
      where p.user_id = ${userId}
    `;
    return rows[0] ?? null;
  };
  let row = await read();
  if (!row) {
    const users = await sql<{ name: string; email: string }>`
      select name, email from "user" where id = ${userId}
    `;
    const account = users[0];
    const baseName = text(account?.name || "Friend", 40) || "Friend";
    let stem = slugUsername(account?.name || account?.email?.split("@")[0] || "friend");
    if (!validUsername(stem)) stem = `friend${stem}`.slice(0, 20);
    if (!validUsername(stem)) stem = "friend";

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const username =
        attempt === 0 ? stem : `${stem.slice(0, 16)}${attempt + 2}`.slice(0, 20);
      try {
        await sql`
          insert into profiles (user_id, display_name, username, invite_code)
          values (${userId}, ${baseName}, ${username}, ${randomInvite()})
        `;
        break;
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!/unique|duplicate/i.test(message)) throw error;
      }
    }
    row = await read();
  }
  if (!row) throw new Error("Could not create your profile.");
  await sql`
    insert into user_settings (user_id) values (${userId})
    on conflict (user_id) do nothing
  `;
  if (row.notifications == null || row.theme == null) {
    const refreshed = await read();
    if (refreshed) return refreshed;
  }
  return row;
}

export async function assertFriends(sql: Sql, me: string, other: string): Promise<void> {
  if (!other || other === me) throw new Error("Pick a friend.");
  const rel = await relation(sql, me, other);
  if (rel.blocked) throw new Error("That person isn't available.");
  if (!rel.friends) throw new Error("You can only do this with a friend.");
}
