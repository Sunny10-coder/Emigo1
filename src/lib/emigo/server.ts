import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { randomInvite, slugUsername, validUsername } from "./names";
import { canSeeSharedMoment, togetherImageVisible } from "./privacy";
import type {
  Album,
  AskItem,
  Banner,
  ChatMessage,
  ExportPack,
  FeedItem,
  Friend,
  FriendCard,
  HomeData,
  Interactions,
  Me,
  MemoryItem,
  MomentDetail,
  Note,
  PersonRequest,
  PingItem,
  PollItem,
  SearchHit,
  Thread,
  ThreadData,
  TogetherItem,
  WidgetMoment,
  WidgetSlot,
} from "./types";

type ProfileRow = {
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

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString();
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function assertJpeg(data: string, max = 1_800_000): void {
  if (!data.startsWith("data:image/jpeg;base64,")) {
    throw new Error("Use a JPEG photo.");
  }
  if (data.length > max) throw new Error("That photo is too large.");
}

async function relation(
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

async function displayName(sql: Sql, userId: string): Promise<string> {
  const rows = await sql<{ display_name: string }>`
    select display_name from profiles where user_id = ${userId}
  `;
  return rows[0]?.display_name ?? "Someone";
}

async function notify(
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

async function ensureProfile(sql: Sql, userId: string): Promise<ProfileRow> {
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

function toMe(
  row: ProfileRow,
  counts: { notes: number; msgs: number; reqs: number; friends: number },
  incoming: PersonRequest[],
): Me {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    username: row.username,
    bio: row.bio,
    avatarData: row.avatar_data,
    inviteCode: row.invite_code,
    discoverable: row.discoverable,
    requestsMode: row.requests_mode === "code_only" ? "code_only" : "everyone",
    needsSetup: row.needs_setup,
    notifications: row.notifications !== false,
    theme: row.theme === "light" ? "light" : "ember",
    unreadNotes: counts.notes,
    unreadMessages: counts.msgs,
    pendingRequests: counts.reqs,
    friendCount: counts.friends,
    incoming,
  };
}

async function loadMe(sql: Sql, userId: string): Promise<Me> {
  const row = await ensureProfile(sql, userId);
  const counts = await sql<{ notes: number; msgs: number; reqs: number; friends: number }>`
    select
      (select count(*) from notifications where user_id = ${userId} and read = false) as notes,
      (select count(*) from messages where recipient_id = ${userId} and read_at is null) as msgs,
      (select count(*) from friend_requests where to_user_id = ${userId} and status = 'pending') as reqs,
      (select count(*) from friendships where user_id = ${userId}) as friends
  `;
  const incomingRows = await sql<{
    id: number;
    user_id: string;
    display_name: string;
    username: string;
    avatar_data: string | null;
  }>`
    select r.id, p.user_id, p.display_name, p.username, p.avatar_data
    from friend_requests r
    join profiles p on p.user_id = r.from_user_id
    where r.to_user_id = ${userId} and r.status = 'pending'
    order by r.id desc
  `;
  const c = counts[0];
  return toMe(
    row,
    {
      notes: num(c?.notes),
      msgs: num(c?.msgs),
      reqs: num(c?.reqs),
      friends: num(c?.friends),
    },
    incomingRows.map((item) => ({
      id: num(item.id),
      userId: item.user_id,
      displayName: item.display_name,
      username: item.username,
      avatarData: item.avatar_data,
    })),
  );
}

async function assertFriends(sql: Sql, me: string, other: string): Promise<void> {
  if (!other || other === me) throw new Error("Pick a friend.");
  const rel = await relation(sql, me, other);
  if (rel.blocked) throw new Error("That person isn't available.");
  if (!rel.friends) throw new Error("You can only do this with a friend.");
}

export const getMe = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Me> => {
    const sql = await getSql();
    return loadMe(sql, context.userId);
  });

type ProfileInput = {
  displayName: string;
  username: string;
  bio: string;
  avatarData: string | null;
  finishSetup: boolean;
};

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: ProfileInput) => {
    const displayName = text(input?.displayName, 40);
    const username = slugUsername(text(input?.username, 20));
    const bio = text(input?.bio, 160);
    if (displayName.length < 1) throw new Error("Add a name.");
    if (!validUsername(username)) {
      throw new Error("Usernames are 3–20 letters, numbers, or underscores.");
    }
    const avatarData = input?.avatarData ?? null;
    if (avatarData) assertJpeg(avatarData, 400_000);
    return {
      displayName,
      username,
      bio,
      avatarData,
      finishSetup: Boolean(input?.finishSetup),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    await ensureProfile(sql, me);
    const taken = await sql<{ user_id: string }>`
      select user_id from profiles
      where lower(username) = ${data.username} and user_id <> ${me}
    `;
    if (taken[0]) throw new Error("That username is taken.");
    await sql`
      update profiles
      set display_name = ${data.displayName},
          username = ${data.username},
          bio = ${data.bio},
          avatar_data = ${data.avatarData},
          needs_setup = case when ${data.finishSetup} then false else needs_setup end
      where user_id = ${me}
    `;
    return loadMe(sql, me);
  });

export const skipSetup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureProfile(sql, context.userId);
    await sql`update profiles set needs_setup = false where user_id = ${context.userId}`;
    return loadMe(sql, context.userId);
  });

type SettingsInput = {
  notifications?: boolean;
  theme?: "ember" | "light";
  discoverable?: boolean;
  requestsMode?: "everyone" | "code_only";
};

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: SettingsInput): SettingsInput => ({
    notifications: typeof input?.notifications === "boolean" ? input.notifications : undefined,
    theme: input?.theme === "light" || input?.theme === "ember" ? input.theme : undefined,
    discoverable: typeof input?.discoverable === "boolean" ? input.discoverable : undefined,
    requestsMode:
      input?.requestsMode === "code_only" || input?.requestsMode === "everyone"
        ? input.requestsMode
        : undefined,
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    await ensureProfile(sql, me);
    if (data.notifications !== undefined || data.theme) {
      await sql`
        update user_settings
        set notifications = coalesce(${data.notifications ?? null}, notifications),
            theme = coalesce(${data.theme ?? null}, theme)
        where user_id = ${me}
      `;
    }
    if (data.discoverable !== undefined || data.requestsMode) {
      await sql`
        update profiles
        set discoverable = coalesce(${data.discoverable ?? null}, discoverable),
            requests_mode = coalesce(${data.requestsMode ?? null}, requests_mode)
        where user_id = ${me}
      `;
    }
    return loadMe(sql, me);
  });

export const searchPeople = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((query: string) => text(query, 40).replace(/^@/, ""))
  .handler(async ({ context, data: query }): Promise<SearchHit[]> => {
    const sql = await getSql();
    const me = context.userId;
    await ensureProfile(sql, me);
    if (query.length < 2) return [];
    const like = `%${query.toLowerCase()}%`;
    const rows = await sql<{
      user_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
      discoverable: boolean;
      invite_code: string;
    }>`
      select user_id, display_name, username, avatar_data, discoverable, invite_code
      from profiles
      where user_id <> ${me}
        and (
          lower(username) = ${query.toLowerCase()}
          or invite_code = ${query.toUpperCase()}
          or (discoverable and lower(username) like ${like})
          or (discoverable and lower(display_name) like ${like})
        )
      order by lower(username) = ${query.toLowerCase()} desc, display_name
      limit 20
    `;
    const hits: SearchHit[] = [];
    for (const row of rows) {
      const exact =
        row.username.toLowerCase() === query.toLowerCase() ||
        row.invite_code === query.toUpperCase();
      if (!row.discoverable && !exact) continue;
      const rel = await relation(sql, me, row.user_id);
      const requests = await sql<{ id: number; from_user_id: string; status: string }>`
        select id, from_user_id, status from friend_requests
        where status = 'pending'
          and (
            (from_user_id = ${me} and to_user_id = ${row.user_id})
            or (from_user_id = ${row.user_id} and to_user_id = ${me})
          )
        limit 1
      `;
      const pending = requests[0];
      let relationName: SearchHit["relation"] = "none";
      if (rel.blocked) relationName = "blocked";
      else if (rel.friends) relationName = "friends";
      else if (pending?.from_user_id === me) relationName = "out";
      else if (pending) relationName = "in";
      hits.push({
        userId: row.user_id,
        displayName: row.display_name,
        username: row.username,
        avatarData: row.avatar_data,
        relation: relationName,
        requestId: pending ? num(pending.id) : null,
      });
    }
    return hits;
  });

async function connect(sql: Sql, a: string, b: string): Promise<void> {
  await sql`
    insert into friendships (user_id, friend_id) values (${a}, ${b})
    on conflict do nothing
  `;
  await sql`
    insert into friendships (user_id, friend_id) values (${b}, ${a})
    on conflict do nothing
  `;
  await sql`
    update friend_requests set status = 'accepted'
    where status = 'pending'
      and (
        (from_user_id = ${a} and to_user_id = ${b})
        or (from_user_id = ${b} and to_user_id = ${a})
      )
  `;
}

export const sendRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId?: string; code?: string }) => ({
    userId: text(input?.userId, 80),
    code: text(input?.code, 12).toUpperCase(),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    await ensureProfile(sql, me);
    const found = data.userId
      ? await sql<{ user_id: string; requests_mode: string; invite_code: string }>`
          select user_id, requests_mode, invite_code from profiles where user_id = ${data.userId}
        `
      : await sql<{ user_id: string; requests_mode: string; invite_code: string }>`
          select user_id, requests_mode, invite_code from profiles where invite_code = ${data.code}
        `;
    const target = found[0];
    if (!target || target.user_id === me) throw new Error("No one matches that.");
    const rel = await relation(sql, me, target.user_id);
    if (rel.blocked) throw new Error("That person isn't available.");
    if (rel.friends) return loadMe(sql, me);
    if (target.requests_mode === "code_only" && data.code !== target.invite_code) {
      throw new Error("They only accept requests with their invite code.");
    }
    const reverse = await sql<{ id: number }>`
      select id from friend_requests
      where from_user_id = ${target.user_id} and to_user_id = ${me} and status = 'pending'
    `;
    if (reverse[0]) {
      await connect(sql, me, target.user_id);
      await notify(
        sql,
        target.user_id,
        "friend",
        "You're friends",
        `${await displayName(sql, me)} accepted your request.`,
        "friends",
      );
      return loadMe(sql, me);
    }
    const existing = await sql<{ id: number }>`
      select id from friend_requests
      where from_user_id = ${me} and to_user_id = ${target.user_id} and status = 'pending'
    `;
    if (!existing[0]) {
      await sql`
        insert into friend_requests (from_user_id, to_user_id, status)
        values (${me}, ${target.user_id}, 'pending')
        on conflict (from_user_id, to_user_id)
        do update set status = 'pending', created_at = now()
      `;
      await notify(
        sql,
        target.user_id,
        "friend",
        "Friend request",
        `${await displayName(sql, me)} wants to share moments.`,
        "friends",
      );
    }
    return loadMe(sql, me);
  });

export const respondRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; accept: boolean }) => ({
    id: num(input?.id),
    accept: Boolean(input?.accept),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    const rows = await sql<{ from_user_id: string }>`
      select from_user_id from friend_requests
      where id = ${data.id} and to_user_id = ${me} and status = 'pending'
    `;
    const from = rows[0]?.from_user_id;
    if (!from) throw new Error("That request is gone.");
    const rel = await relation(sql, me, from);
    if (rel.blocked || !data.accept) {
      await sql`
        update friend_requests set status = 'rejected'
        where id = ${data.id} and to_user_id = ${me}
      `;
      return loadMe(sql, me);
    }
    await connect(sql, me, from);
    await notify(
      sql,
      from,
      "friend",
      "Request accepted",
      `${await displayName(sql, me)} accepted. You can share photos now.`,
      "friends",
    );
    return loadMe(sql, me);
  });

export const cancelRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`
      delete from friend_requests
      where id = ${id} and from_user_id = ${context.userId} and status = 'pending'
    `;
    return loadMe(sql, context.userId);
  });

export const unfriend = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((userId: string) => text(userId, 80))
  .handler(async ({ context, data: other }) => {
    const sql = await getSql();
    const me = context.userId;
    await sql`delete from friendships where user_id = ${me} and friend_id = ${other}`;
    await sql`delete from friendships where user_id = ${other} and friend_id = ${me}`;
    return loadMe(sql, me);
  });

export const blockPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((userId: string) => text(userId, 80))
  .handler(async ({ context, data: other }) => {
    const sql = await getSql();
    const me = context.userId;
    if (!other || other === me) throw new Error("Pick someone else.");
    await sql`
      insert into blocks (user_id, blocked_id) values (${me}, ${other})
      on conflict do nothing
    `;
    await sql`delete from friendships where user_id = ${me} and friend_id = ${other}`;
    await sql`delete from friendships where user_id = ${other} and friend_id = ${me}`;
    await sql`
      delete from friend_requests
      where (from_user_id = ${me} and to_user_id = ${other})
         or (from_user_id = ${other} and to_user_id = ${me})
    `;
    return loadMe(sql, me);
  });

export const unblockPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((userId: string) => text(userId, 80))
  .handler(async ({ context, data: other }) => {
    const sql = await getSql();
    await sql`
      delete from blocks where user_id = ${context.userId} and blocked_id = ${other}
    `;
    return loadMe(sql, context.userId);
  });

export const listBlocked = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PersonRequest[]> => {
    const sql = await getSql();
    const rows = await sql<{
      user_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
    }>`
      select p.user_id, p.display_name, p.username, p.avatar_data
      from blocks b
      join profiles p on p.user_id = b.blocked_id
      where b.user_id = ${context.userId}
      order by p.display_name
    `;
    return rows.map((row) => ({
      id: 0,
      userId: row.user_id,
      displayName: row.display_name,
      username: row.username,
      avatarData: row.avatar_data,
    }));
  });

export const listFriends = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Friend[]> => {
    const sql = await getSql();
    const rows = await sql<{
      user_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
      favorite: boolean;
      created_at: unknown;
    }>`
      select p.user_id, p.display_name, p.username, p.avatar_data, f.favorite, f.created_at
      from friendships f
      join profiles p on p.user_id = f.friend_id
      where f.user_id = ${context.userId}
        and not exists (
          select 1 from blocks b
          where (b.user_id = ${context.userId} and b.blocked_id = f.friend_id)
             or (b.user_id = f.friend_id and b.blocked_id = ${context.userId})
        )
      order by p.display_name
    `;
    return rows.map((row) => ({
      id: 0,
      userId: row.user_id,
      displayName: row.display_name,
      username: row.username,
      avatarData: row.avatar_data,
      favorite: Boolean(row.favorite),
      since: iso(row.created_at),
    }));
  });

export const setFavorite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; favorite: boolean }) => ({
    userId: text(input?.userId, 80),
    favorite: Boolean(input?.favorite),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      update friendships set favorite = ${data.favorite}
      where user_id = ${context.userId} and friend_id = ${data.userId}
    `;
    return { ok: true };
  });

function mapFeed(row: {
  id: number;
  author_id: string;
  display_name: string;
  username: string;
  avatar_data: string | null;
  thumb_data: string;
  caption: string;
  kind: string;
  created_at: unknown;
  seen: boolean;
}): FeedItem {
  return {
    id: num(row.id),
    authorId: row.author_id,
    displayName: row.display_name,
    username: row.username,
    avatarData: row.avatar_data,
    thumbData: row.thumb_data,
    caption: row.caption,
    kind: row.kind,
    createdAt: iso(row.created_at),
    seen: Boolean(row.seen),
  };
}

export const loadHome = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<HomeData> => {
    const sql = await getSql();
    const me = context.userId;
    await ensureProfile(sql, me);
    const meRow = await loadMe(sql, me);
    const feedRows = await sql<{
      id: number;
      author_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
      thumb_data: string;
      caption: string;
      kind: string;
      created_at: unknown;
      seen: boolean;
    }>`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.thumb_data, m.caption, m.kind, m.created_at,
             exists(
               select 1 from moment_reads r
               where r.moment_id = m.id and r.user_id = ${me}
             ) as seen
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      join friendships f on f.user_id = ${me} and f.friend_id = m.author_id
      join profiles p on p.user_id = m.author_id
      where m.deleted_at is null
        and not exists (
          select 1 from blocks b
          where (b.user_id = ${me} and b.blocked_id = m.author_id)
             or (b.user_id = m.author_id and b.blocked_id = ${me})
        )
      order by m.created_at desc
      limit 40
    `;
    const noteRows = await sql<{
      id: number;
      kind: string;
      title: string;
      body: string;
      href: string;
      read: boolean;
      created_at: unknown;
    }>`
      select id, kind, title, body, href, read, created_at
      from notifications
      where user_id = ${me}
      order by id desc
      limit 30
    `;
    const asks = await sql<{ id: number; prompt: string; display_name: string }>`
      select a.id, a.prompt, p.display_name
      from photo_requests a
      join profiles p on p.user_id = a.from_user_id
      join friendships f on f.user_id = ${me} and f.friend_id = a.from_user_id
      where a.to_user_id = ${me} and a.status = 'pending' and a.expires_at > now()
      order by a.id desc
      limit 6
    `;
    const togethers = await sql<{ id: number; prompt: string; display_name: string }>`
      select t.id, t.prompt, p.display_name
      from together_moments t
      join profiles p on p.user_id = case when t.initiator_id = ${me} then t.partner_id else t.initiator_id end
      where t.status = 'pending' and t.expires_at > now()
        and (
          (t.initiator_id = ${me} and t.image_a is null)
          or (t.partner_id = ${me} and t.image_b is null)
        )
      order by t.id desc
      limit 6
    `;
    const polls = await sql<{ id: number; prompt: string; display_name: string }>`
      select o.id, o.prompt, p.display_name
      from polls o
      join profiles p on p.user_id = case when o.author_id = ${me} then o.recipient_id else o.author_id end
      where o.expires_at > now()
        and (o.author_id = ${me} or o.recipient_id = ${me})
        and not exists (
          select 1 from poll_responses r where r.poll_id = o.id and r.user_id = ${me}
        )
      order by o.id desc
      limit 6
    `;
    const pings = await sql<{ id: number; message: string; display_name: string }>`
      select g.id, g.message, p.display_name
      from pings g
      join profiles p on p.user_id = g.from_user_id
      where g.to_user_id = ${me} and g.seen = false
      order by g.id desc
      limit 6
    `;
    const banner = (
      id: number,
      title: string,
      body: string,
      href: string,
    ): Banner => ({ id, title, body, href });
    return {
      friendCount: meRow.friendCount,
      incoming: meRow.incoming,
      feed: feedRows.map(mapFeed),
      notifications: noteRows.map((row) => ({
        id: num(row.id),
        kind: row.kind,
        title: row.title,
        body: row.body,
        href: row.href,
        read: Boolean(row.read),
        createdAt: iso(row.created_at),
      })),
      asks: asks.map((row) =>
        banner(num(row.id), row.display_name, row.prompt, `ask:${num(row.id)}`),
      ),
      togethers: togethers.map((row) =>
        banner(
          num(row.id),
          "Together moment",
          row.prompt || `With ${row.display_name}`,
          `together:${num(row.id)}`,
        ),
      ),
      polls: polls.map((row) =>
        banner(num(row.id), row.display_name, row.prompt, `poll:${num(row.id)}`),
      ),
      pings: pings.map((row) =>
        banner(num(row.id), row.display_name, row.message, `ping:${num(row.id)}`),
      ),
    };
  });

export const listSent = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<FeedItem[]> => {
    const sql = await getSql();
    const me = context.userId;
    const profile = await ensureProfile(sql, me);
    const rows = await sql<{
      id: number;
      thumb_data: string;
      caption: string;
      kind: string;
      created_at: unknown;
    }>`
      select id, thumb_data, caption, kind, created_at
      from moments
      where author_id = ${me} and deleted_at is null
      order by created_at desc
      limit 24
    `;
    return rows.map((row) => ({
      id: num(row.id),
      authorId: me,
      displayName: profile.display_name,
      username: profile.username,
      avatarData: profile.avatar_data,
      thumbData: row.thumb_data,
      caption: row.caption,
      kind: row.kind,
      createdAt: iso(row.created_at),
      seen: true,
    }));
  });

export const friendCards = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<FriendCard[]> => {
    const sql = await getSql();
    const me = context.userId;
    const friends = await listFriendRows(sql, me);
    const cards: FriendCard[] = [];
    for (const friend of friends) {
      const shots = await sql<{
        id: number;
        thumb_data: string;
        created_at: unknown;
        kind: string;
        seen: boolean;
      }>`
        select m.id, m.thumb_data, m.created_at, m.kind,
               exists(
                 select 1 from moment_reads r
                 where r.moment_id = m.id and r.user_id = ${me}
               ) as seen
        from moments m
        join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
        where m.author_id = ${friend.userId} and m.deleted_at is null
        order by m.created_at desc
        limit 1
      `;
      const shot = shots[0];
      cards.push({
        userId: friend.userId,
        displayName: friend.displayName,
        username: friend.username,
        avatarData: friend.avatarData,
        favorite: friend.favorite,
        momentId: shot ? num(shot.id) : null,
        thumbData: shot?.thumb_data ?? null,
        createdAt: shot ? iso(shot.created_at) : null,
        kind: shot?.kind ?? null,
        seen: shot ? Boolean(shot.seen) : true,
      });
    }
    return cards;
  });

async function listFriendRows(sql: Sql, me: string): Promise<Friend[]> {
  const rows = await sql<{
    user_id: string;
    display_name: string;
    username: string;
    avatar_data: string | null;
    favorite: boolean;
    created_at: unknown;
  }>`
    select p.user_id, p.display_name, p.username, p.avatar_data, f.favorite, f.created_at
    from friendships f
    join profiles p on p.user_id = f.friend_id
    where f.user_id = ${me}
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = f.friend_id)
           or (b.user_id = f.friend_id and b.blocked_id = ${me})
      )
    order by p.display_name
  `;
  return rows.map((row) => ({
    id: 0,
    userId: row.user_id,
    displayName: row.display_name,
    username: row.username,
    avatarData: row.avatar_data,
    favorite: Boolean(row.favorite),
    since: iso(row.created_at),
  }));
}

export const friendAlbum = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((userId: string) => text(userId, 80))
  .handler(async ({ context, data: other }): Promise<Album> => {
    const sql = await getSql();
    const me = context.userId;
    await assertFriends(sql, me, other);
    const friends = await listFriendRows(sql, me);
    const friend = friends.find((item) => item.userId === other);
    if (!friend) throw new Error("That friend isn't available.");
    const rows = await sql<{
      id: number;
      author_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
      thumb_data: string;
      caption: string;
      kind: string;
      created_at: unknown;
      seen: boolean;
    }>`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.thumb_data, m.caption, m.kind, m.created_at, true as seen
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      join profiles p on p.user_id = m.author_id
      where m.author_id = ${other} and m.deleted_at is null
      order by m.created_at desc
      limit 60
    `;
    await sql`
      insert into moment_reads (user_id, moment_id)
      select ${me}, m.id
      from moments m
      join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
      where m.author_id = ${other} and m.deleted_at is null
      on conflict do nothing
    `;
    return { friend, items: rows.map(mapFeed) };
  });

export const openMoment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }): Promise<MomentDetail> => {
    const sql = await getSql();
    const me = context.userId;
    const rows = await sql<{
      id: number;
      author_id: string;
      display_name: string;
      username: string;
      avatar_data: string | null;
      image_data: string;
      thumb_data: string;
      caption: string;
      kind: string;
      created_at: unknown;
      deleted_at: unknown;
    }>`
      select m.id, m.author_id, p.display_name, p.username, p.avatar_data,
             m.image_data, m.thumb_data, m.caption, m.kind, m.created_at, m.deleted_at
      from moments m
      join profiles p on p.user_id = m.author_id
      where m.id = ${id}
    `;
    const row = rows[0];
    if (!row) throw new Error("That photo is gone.");
    const recipients = await sql<{ user_id: string }>`
      select user_id from moment_recipients where moment_id = ${id}
    `;
    const rel = await relation(sql, me, row.author_id);
    const allowed = canSeeSharedMoment({
      viewerId: me,
      authorId: row.author_id,
      recipientIds: recipients.map((item) => item.user_id),
      deleted: row.deleted_at != null,
      areFriends: rel.friends,
      blocked: rel.blocked,
    });
    if (!allowed) throw new Error("You can't view that photo.");
    await sql`
      insert into moment_reads (user_id, moment_id) values (${me}, ${id})
      on conflict do nothing
    `;
    const reactions = await sql<{ reaction: string; count: number; mine: boolean }>`
      select reaction,
             count(*) as count,
             bool_or(user_id = ${me}) as mine
      from moment_reactions
      where moment_id = ${id}
      group by reaction
    `;
    return {
      ...mapFeed({ ...row, seen: true }),
      imageData: row.image_data,
      mine: row.author_id === me,
      reactions: reactions.map((item) => ({
        reaction: item.reaction,
        count: num(item.count),
        mine: Boolean(item.mine),
      })),
    };
  });

export const reactToMoment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; reaction: string }) => {
    const reaction = text(input?.reaction, 16);
    if (reaction && !["heart", "laugh", "spark"].includes(reaction)) {
      throw new Error("Unknown reaction.");
    }
    return { id: num(input?.id), reaction };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    const rows = await sql<{ author_id: string; deleted_at: unknown }>`
      select author_id, deleted_at from moments where id = ${data.id}
    `;
    const row = rows[0];
    if (!row) throw new Error("That photo is gone.");
    const recipients = await sql<{ user_id: string }>`
      select user_id from moment_recipients where moment_id = ${data.id}
    `;
    const rel = await relation(sql, me, row.author_id);
    const allowed = canSeeSharedMoment({
      viewerId: me,
      authorId: row.author_id,
      recipientIds: recipients.map((item) => item.user_id),
      deleted: row.deleted_at != null,
      areFriends: rel.friends,
      blocked: rel.blocked,
    });
    if (!allowed) throw new Error("You can't react to that photo.");
    const current = await sql<{ reaction: string }>`
      select reaction from moment_reactions
      where moment_id = ${data.id} and user_id = ${me}
    `;
    if (!data.reaction || current[0]?.reaction === data.reaction) {
      await sql`
        delete from moment_reactions
        where moment_id = ${data.id} and user_id = ${me}
      `;
    } else {
      await sql`
        insert into moment_reactions (moment_id, user_id, reaction)
        values (${data.id}, ${me}, ${data.reaction})
        on conflict (moment_id, user_id)
        do update set reaction = ${data.reaction}, created_at = now()
      `;
    }
    return { ok: true };
  });

export const removeMoment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    const rows = await sql`
      update moments set deleted_at = now()
      where id = ${id} and author_id = ${context.userId} and deleted_at is null
      returning id
    `;
    if (!rows[0]) throw new Error("You can only remove your own photo.");
    return { ok: true };
  });

type ShareInput = {
  imageData: string;
  thumbData: string;
  caption: string;
  recipientIds: string[];
  saveMemory: boolean;
  askId?: number;
  kind: string;
};

export const sharePhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: ShareInput) => {
    const imageData = typeof input?.imageData === "string" ? input.imageData : "";
    const thumbData = typeof input?.thumbData === "string" ? input.thumbData : "";
    assertJpeg(imageData);
    assertJpeg(thumbData, 700_000);
    const recipientIds = Array.isArray(input?.recipientIds)
      ? [...new Set(input.recipientIds.map((id) => text(id, 80)).filter(Boolean))].slice(0, 30)
      : [];
    if (recipientIds.length === 0) throw new Error("Choose who will receive this.");
    const kind = input?.kind === "doodle" ? "doodle" : "photo";
    return {
      imageData,
      thumbData,
      caption: text(input?.caption, 140),
      recipientIds,
      saveMemory: Boolean(input?.saveMemory),
      askId: input?.askId ? num(input.askId) : 0,
      kind,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    for (const recipient of data.recipientIds) await assertFriends(sql, me, recipient);
    const inserted = await sql<{ id: number }>`
      insert into moments (author_id, image_data, thumb_data, caption, kind)
      values (${me}, ${data.imageData}, ${data.thumbData}, ${data.caption}, ${data.kind})
      returning id
    `;
    const id = num(inserted[0]?.id);
    const name = await displayName(sql, me);
    for (const recipient of data.recipientIds) {
      await sql`
        insert into moment_recipients (moment_id, user_id) values (${id}, ${recipient})
        on conflict do nothing
      `;
      await notify(
        sql,
        recipient,
        "moment",
        name,
        data.caption || "Sent you a photo.",
        `moment:${id}`,
      );
    }
    if (data.saveMemory) {
      await sql`
        insert into saved_memories (user_id, image_data, thumb_data, caption, source_moment_id)
        values (${me}, ${data.imageData}, ${data.thumbData}, ${data.caption}, ${id})
      `;
    }
    if (data.askId) {
      await sql`
        update photo_requests
        set status = 'fulfilled', moment_id = ${id}
        where id = ${data.askId} and to_user_id = ${me} and status = 'pending'
      `;
    }
    return { id };
  });

export const listMemories = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MemoryItem[]> => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      thumb_data: string;
      caption: string;
      created_at: unknown;
    }>`
      select id, thumb_data, caption, created_at
      from saved_memories
      where user_id = ${context.userId}
      order by created_at desc
      limit 200
    `;
    return rows.map((row) => ({
      id: num(row.id),
      thumbData: row.thumb_data,
      caption: row.caption,
      createdAt: iso(row.created_at),
      privateOnly: true as const,
    }));
  });

export const openMemory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }): Promise<MemoryItem> => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      thumb_data: string;
      image_data: string;
      caption: string;
      created_at: unknown;
    }>`
      select id, thumb_data, image_data, caption, created_at
      from saved_memories
      where id = ${id} and user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row) throw new Error("That memory is gone.");
    return {
      id: num(row.id),
      thumbData: row.thumb_data,
      imageData: row.image_data,
      caption: row.caption,
      createdAt: iso(row.created_at),
      privateOnly: true,
    };
  });

export const saveMemory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { imageData: string; thumbData: string; caption: string }) => {
    assertJpeg(input?.imageData);
    assertJpeg(input?.thumbData, 700_000);
    return {
      imageData: input.imageData,
      thumbData: input.thumbData,
      caption: text(input?.caption, 140),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      insert into saved_memories (user_id, image_data, thumb_data, caption)
      values (${context.userId}, ${data.imageData}, ${data.thumbData}, ${data.caption})
      returning id
    `;
    return { id: num(rows[0]?.id) };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from saved_memories where id = ${id} and user_id = ${context.userId}`;
    return { ok: true };
  });

export const listThreads = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Thread[]> => {
    const sql = await getSql();
    const me = context.userId;
    const friends = await listFriendRows(sql, me);
    const threads: Thread[] = [];
    for (const friend of friends) {
      const last = await sql<{ body: string; image_data: string | null; created_at: unknown }>`
        select body, image_data, created_at from messages
        where (sender_id = ${me} and recipient_id = ${friend.userId})
           or (sender_id = ${friend.userId} and recipient_id = ${me})
        order by id desc
        limit 1
      `;
      const unread = await sql<{ count: number }>`
        select count(*) as count from messages
        where sender_id = ${friend.userId} and recipient_id = ${me} and read_at is null
      `;
      const row = last[0];
      threads.push({
        friendId: friend.userId,
        displayName: friend.displayName,
        username: friend.username,
        avatarData: friend.avatarData,
        favorite: friend.favorite,
        lastBody: row ? row.body || (row.image_data ? "Photo" : "") : "",
        lastAt: row ? iso(row.created_at) : null,
        unread: num(unread[0]?.count),
      });
    }
    threads.sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
    return threads;
  });

export const openThread = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((friendId: string) => text(friendId, 80))
  .handler(async ({ context, data: friendId }): Promise<ThreadData> => {
    const sql = await getSql();
    const me = context.userId;
    await assertFriends(sql, me, friendId);
    const friends = await listFriendRows(sql, me);
    const friend = friends.find((item) => item.userId === friendId);
    if (!friend) throw new Error("That chat isn't available.");
    await sql`
      update messages set read_at = now()
      where sender_id = ${friendId} and recipient_id = ${me} and read_at is null
    `;
    const rows = await sql<{
      id: number;
      sender_id: string;
      body: string;
      image_data: string | null;
      reply_to: number | null;
      created_at: unknown;
      read_at: unknown;
    }>`
      select id, sender_id, body, image_data, reply_to, created_at, read_at
      from messages
      where (sender_id = ${me} and recipient_id = ${friendId})
         or (sender_id = ${friendId} and recipient_id = ${me})
      order by id asc
      limit 200
    `;
    const byId = new Map(rows.map((row) => [num(row.id), row.body || "Photo"]));
    const typing = await sql<{ at: unknown }>`
      select at from typing where user_id = ${friendId} and peer_id = ${me}
    `;
    const typingAt = typing[0] ? Date.parse(iso(typing[0].at)) : 0;
    const messages: ChatMessage[] = rows.map((row) => ({
      id: num(row.id),
      senderId: row.sender_id,
      body: row.body,
      imageData: row.image_data,
      replyTo: row.reply_to == null ? null : num(row.reply_to),
      replyBody: row.reply_to == null ? null : (byId.get(num(row.reply_to)) ?? null),
      createdAt: iso(row.created_at),
      readAt: row.read_at ? iso(row.read_at) : null,
      mine: row.sender_id === me,
    }));
    return { friend, messages, typing: Date.now() - typingAt < 4000 };
  });

export const sendChat = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; body: string; imageData: string | null; replyTo: number | null }) => {
    const body = text(input?.body, 1000);
    const imageData = input?.imageData || null;
    if (imageData) assertJpeg(imageData, 1_200_000);
    if (!body && !imageData) throw new Error("Write a message.");
    return {
      friendId: text(input?.friendId, 80),
      body,
      imageData,
      replyTo: input?.replyTo ? num(input.replyTo) : 0,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    await assertFriends(sql, me, data.friendId);
    await sql`
      insert into messages (sender_id, recipient_id, body, image_data, reply_to)
      values (
        ${me},
        ${data.friendId},
        ${data.body},
        ${data.imageData},
        ${data.replyTo || null}
      )
    `;
    await notify(
      sql,
      data.friendId,
      "chat",
      await displayName(sql, me),
      data.body || "Sent a photo.",
      `thread:${me}`,
    );
    return { ok: true };
  });

export const setTyping = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((friendId: string) => text(friendId, 80))
  .handler(async ({ context, data: friendId }) => {
    const sql = await getSql();
    await sql`
      insert into typing (user_id, peer_id, at)
      values (${context.userId}, ${friendId}, now())
      on conflict (user_id, peer_id) do update set at = now()
    `;
    return { ok: true };
  });

export const readNotes = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Note[]> => {
    const sql = await getSql();
    await sql`
      update notifications set read = true
      where user_id = ${context.userId} and read = false
    `;
    const noteRows = await sql<{
      id: number;
      kind: string;
      title: string;
      body: string;
      href: string;
      read: boolean;
      created_at: unknown;
    }>`
      select id, kind, title, body, href, read, created_at
      from notifications
      where user_id = ${context.userId}
      order by id desc
      limit 30
    `;
    return noteRows.map((row) => ({
      id: num(row.id),
      kind: row.kind,
      title: row.title,
      body: row.body,
      href: row.href,
      read: true,
      createdAt: iso(row.created_at),
    }));
  });

async function latestWidgetMoment(
  sql: Sql,
  me: string,
  slot: {
    mode: string;
    friend_id: string | null;
    favorites_only: boolean;
    size: string;
  },
): Promise<WidgetMoment | null> {
  const friendOnly = slot.mode === "friend" ? slot.friend_id : null;
  const favorites = slot.mode === "favorites" || slot.favorites_only;
  const rows = await sql<{
    id: number;
    image_data: string;
    thumb_data: string;
    caption: string;
    author_id: string;
    display_name: string;
    created_at: unknown;
    favorite: boolean;
  }>`
    select m.id,
           m.image_data,
           m.thumb_data,
           m.caption,
           m.author_id,
           p.display_name,
           m.created_at,
           f.favorite
    from moments m
    join moment_recipients rec on rec.moment_id = m.id and rec.user_id = ${me}
    join friendships f on f.user_id = ${me} and f.friend_id = m.author_id
    join profiles p on p.user_id = m.author_id
    where m.deleted_at is null
      and m.author_id <> ${me}
      and (${friendOnly}::text is null or m.author_id = ${friendOnly})
      and (${favorites}::boolean = false or f.favorite = true)
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = m.author_id)
           or (b.user_id = m.author_id and b.blocked_id = ${me})
      )
    order by m.created_at desc
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  const useFull = slot.size !== "small";
  return {
    id: num(row.id),
    imageData: useFull ? row.image_data : row.thumb_data,
    caption: row.caption,
    authorId: row.author_id,
    authorName: row.display_name,
    createdAt: iso(row.created_at),
  };
}

export const listWidgets = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<WidgetSlot[]> => {
    const sql = await getSql();
    const me = context.userId;
    const slots = await sql<{
      id: number;
      label: string;
      mode: string;
      friend_id: string | null;
      favorites_only: boolean;
      fit: string;
      show_name: boolean;
      show_time: boolean;
      size: string;
    }>`
      select id, label, mode, friend_id, favorites_only, fit, show_name, show_time, size
      from widget_slots
      where user_id = ${me}
      order by id
    `;
    const ping = await sql<{ message: string }>`
      select message from pings
      where to_user_id = ${me} and seen = false
      order by id desc
      limit 1
    `;
    const out: WidgetSlot[] = [];
    for (const slot of slots) {
      const mode = slot.mode === "friend" || slot.mode === "favorites" ? slot.mode : "any";
      out.push({
        id: num(slot.id),
        label: slot.label,
        mode,
        friendId: slot.friend_id,
        favoritesOnly: Boolean(slot.favorites_only),
        fit: slot.fit === "fit" ? "fit" : "fill",
        showName: slot.show_name !== false,
        showTime: slot.show_time !== false,
        size: slot.size === "small" || slot.size === "large" ? slot.size : "medium",
        moment: await latestWidgetMoment(sql, me, slot),
        ping: ping[0]?.message ?? null,
      });
    }
    return out;
  });

type WidgetInput = {
  id: number;
  label: string;
  mode: "any" | "friend" | "favorites";
  friendId: string | null;
  fit: "fill" | "fit";
  showName: boolean;
  showTime: boolean;
  size: "small" | "medium" | "large";
};

export const saveWidget = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: WidgetInput): WidgetInput => {
    const mode =
      input?.mode === "friend" || input?.mode === "favorites" ? input.mode : "any";
    const size =
      input?.size === "small" || input?.size === "large" ? input.size : "medium";
    return {
      id: num(input?.id),
      label: text(input?.label, 24) || "Latest",
      mode,
      friendId: mode === "friend" ? text(input?.friendId, 80) : null,
      fit: input?.fit === "fit" ? "fit" : "fill",
      showName: input?.showName !== false,
      showTime: input?.showTime !== false,
      size,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    if (data.mode === "friend") await assertFriends(sql, me, data.friendId || "");
    const favorites = data.mode === "favorites";
    if (data.id) {
      await sql`
        update widget_slots
        set label = ${data.label},
            mode = ${data.mode},
            friend_id = ${data.friendId},
            favorites_only = ${favorites},
            fit = ${data.fit},
            show_name = ${data.showName},
            show_time = ${data.showTime},
            size = ${data.size}
        where id = ${data.id} and user_id = ${me}
      `;
    } else {
      const count = await sql<{ count: number }>`
        select count(*) as count from widget_slots where user_id = ${me}
      `;
      if (num(count[0]?.count) >= 6) throw new Error("Six widgets is the limit.");
      await sql`
        insert into widget_slots
          (user_id, label, mode, friend_id, favorites_only, fit, show_name, show_time, size)
        values (
          ${me}, ${data.label}, ${data.mode}, ${data.friendId}, ${favorites},
          ${data.fit}, ${data.showName}, ${data.showTime}, ${data.size}
        )
      `;
    }
    return { ok: true };
  });

export const deleteWidget = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from widget_slots where id = ${id} and user_id = ${context.userId}`;
    return { ok: true };
  });

export const touchDevice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => text(id, 80))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    if (!id) return { ok: false };
    await sql`
      insert into widget_devices (id, user_id, label, updated_at)
      values (${id}, ${context.userId}, 'This browser', now())
      on conflict (id) do update set user_id = ${context.userId}, updated_at = now()
    `;
    return { ok: true };
  });

async function expireLoose(sql: Sql, me: string): Promise<void> {
  await sql`
    update photo_requests set status = 'expired'
    where status = 'pending' and expires_at <= now()
      and (from_user_id = ${me} or to_user_id = ${me})
  `;
  await sql`
    update together_moments set status = 'expired'
    where status = 'pending' and expires_at <= now()
      and (initiator_id = ${me} or partner_id = ${me})
  `;
}

export const listInteractions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Interactions> => {
    const sql = await getSql();
    const me = context.userId;
    await expireLoose(sql, me);
    const asks = await sql<{
      id: number;
      prompt: string;
      status: string;
      from_user_id: string;
      to_user_id: string;
      created_at: unknown;
      display_name: string;
    }>`
      select a.id, a.prompt, a.status, a.from_user_id, a.to_user_id, a.created_at,
             p.display_name
      from photo_requests a
      join profiles p on p.user_id = case when a.from_user_id = ${me} then a.to_user_id else a.from_user_id end
      where a.from_user_id = ${me} or a.to_user_id = ${me}
      order by a.id desc
      limit 20
    `;
    const polls = await sql<{
      id: number;
      prompt: string;
      option_a: string;
      option_b: string;
      image_a: string | null;
      image_b: string | null;
      author_id: string;
      recipient_id: string;
      author_name: string;
      recipient_name: string;
      expires_at: unknown;
    }>`
      select o.id, o.prompt, o.option_a, o.option_b, o.image_a, o.image_b,
             o.author_id, o.recipient_id, o.expires_at,
             pa.display_name as author_name, pr.display_name as recipient_name
      from polls o
      join profiles pa on pa.user_id = o.author_id
      join profiles pr on pr.user_id = o.recipient_id
      where o.author_id = ${me} or o.recipient_id = ${me}
      order by o.id desc
      limit 20
    `;
    const pollItems: PollItem[] = [];
    for (const poll of polls) {
      const answers = await sql<{ user_id: string; choice: string }>`
        select user_id, choice from poll_responses where poll_id = ${poll.id}
      `;
      const mine = answers.find((item) => item.user_id === me)?.choice;
      const theirs = answers.find((item) => item.user_id !== me)?.choice;
      const open = Date.parse(iso(poll.expires_at)) > Date.now();
      pollItems.push({
        id: num(poll.id),
        prompt: poll.prompt,
        optionA: poll.option_a,
        optionB: poll.option_b,
        imageA: poll.image_a,
        imageB: poll.image_b,
        authorName: poll.author_name,
        recipientName: poll.recipient_name,
        mineIsAuthor: poll.author_id === me,
        myChoice: mine === "a" || mine === "b" ? mine : null,
        theirChoice: theirs === "a" || theirs === "b" ? theirs : null,
        status: open ? "open" : "closed",
      });
    }
    const togetherRows = await sql<{
      id: number;
      prompt: string;
      status: string;
      initiator_id: string;
      partner_id: string;
      image_a: string | null;
      image_b: string | null;
      display_name: string;
    }>`
      select t.id, t.prompt, t.status, t.initiator_id, t.partner_id, t.image_a, t.image_b,
             p.display_name
      from together_moments t
      join profiles p on p.user_id = case when t.initiator_id = ${me} then t.partner_id else t.initiator_id end
      where t.initiator_id = ${me} or t.partner_id = ${me}
      order by t.id desc
      limit 20
    `;
    const pings = await sql<{
      id: number;
      message: string;
      from_user_id: string;
      seen: boolean;
      created_at: unknown;
      display_name: string;
    }>`
      select g.id, g.message, g.from_user_id, g.seen, g.created_at, p.display_name
      from pings g
      join profiles p on p.user_id = g.from_user_id
      where g.to_user_id = ${me}
      order by g.id desc
      limit 20
    `;
    const askItems: AskItem[] = asks.map((row) => ({
      id: num(row.id),
      prompt: row.prompt,
      status: row.status,
      direction: row.from_user_id === me ? "out" : "in",
      personName: row.display_name,
      personId: row.from_user_id === me ? row.to_user_id : row.from_user_id,
      createdAt: iso(row.created_at),
    }));
    const togetherItems: TogetherItem[] = togetherRows.map((row) => {
      const iAmInitiator = row.initiator_id === me;
      const complete = row.status === "complete";
      const mineImage = iAmInitiator ? row.image_a : row.image_b;
      const theirRaw = iAmInitiator ? row.image_b : row.image_a;
      const theirOwner = iAmInitiator ? row.partner_id : row.initiator_id;
      const theirImage = togetherImageVisible({
        viewerId: me,
        ownerId: theirOwner,
        status: complete ? "complete" : row.status,
      })
        ? theirRaw
        : null;
      return {
        id: num(row.id),
        prompt: row.prompt,
        status: row.status,
        partnerName: row.display_name,
        partnerId: iAmInitiator ? row.partner_id : row.initiator_id,
        iAmInitiator,
        mineImage,
        theirImage,
        mineIn: Boolean(mineImage),
        theirIn: Boolean(theirRaw),
      };
    });
    const pingItems: PingItem[] = pings.map((row) => ({
      id: num(row.id),
      message: row.message,
      fromName: row.display_name,
      fromId: row.from_user_id,
      seen: Boolean(row.seen),
      createdAt: iso(row.created_at),
    }));
    return { asks: askItems, polls: pollItems, togethers: togetherItems, pings: pingItems };
  });

export const sendAsk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; prompt: string }) => ({
    friendId: text(input?.friendId, 80),
    prompt: text(input?.prompt, 140),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!data.prompt) throw new Error("Say what you'd like to see.");
    await assertFriends(sql, context.userId, data.friendId);
    await sql`
      insert into photo_requests (from_user_id, to_user_id, prompt, expires_at)
      values (${context.userId}, ${data.friendId}, ${data.prompt}, now() + interval '48 hours')
    `;
    await notify(
      sql,
      data.friendId,
      "ask",
      await displayName(sql, context.userId),
      data.prompt,
      "share",
    );
    return { ok: true };
  });

export const sendPing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; message: string }) => ({
    friendId: text(input?.friendId, 80),
    message: text(input?.message, 80),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!data.message) throw new Error("Write a short ping.");
    await assertFriends(sql, context.userId, data.friendId);
    await sql`
      insert into pings (from_user_id, to_user_id, message)
      values (${context.userId}, ${data.friendId}, ${data.message})
    `;
    await notify(
      sql,
      data.friendId,
      "ping",
      await displayName(sql, context.userId),
      data.message,
      "share",
    );
    return { ok: true };
  });

export const seePing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`
      update pings set seen = true where id = ${id} and to_user_id = ${context.userId}
    `;
    return { ok: true };
  });

export const sendPoll = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; prompt: string; optionA: string; optionB: string; imageA: string | null; imageB: string | null }) => {
    const imageA = input?.imageA || null;
    const imageB = input?.imageB || null;
    if (imageA) assertJpeg(imageA, 900_000);
    if (imageB) assertJpeg(imageB, 900_000);
    return {
      friendId: text(input?.friendId, 80),
      prompt: text(input?.prompt, 140),
      optionA: text(input?.optionA, 40),
      optionB: text(input?.optionB, 40),
      imageA,
      imageB,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!data.prompt || !data.optionA || !data.optionB) {
      throw new Error("Add a question and two choices.");
    }
    await assertFriends(sql, context.userId, data.friendId);
    const rows = await sql<{ id: number }>`
      insert into polls (author_id, recipient_id, prompt, option_a, option_b, image_a, image_b, expires_at)
      values (
        ${context.userId}, ${data.friendId}, ${data.prompt}, ${data.optionA}, ${data.optionB},
        ${data.imageA}, ${data.imageB}, now() + interval '7 days'
      )
      returning id
    `;
    await notify(
      sql,
      data.friendId,
      "poll",
      await displayName(sql, context.userId),
      data.prompt,
      `poll:${num(rows[0]?.id)}`,
    );
    return { id: num(rows[0]?.id) };
  });

export const answerPoll = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; choice: string }) => {
    const choice = input?.choice === "b" ? "b" : input?.choice === "a" ? "a" : "";
    if (!choice) throw new Error("Pick one.");
    return { id: num(input?.id), choice };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    const polls = await sql<{ author_id: string; recipient_id: string; expires_at: unknown; prompt: string }>`
      select author_id, recipient_id, expires_at, prompt from polls where id = ${data.id}
    `;
    const poll = polls[0];
    if (!poll || (poll.author_id !== me && poll.recipient_id !== me)) {
      throw new Error("That question isn't yours.");
    }
    if (Date.parse(iso(poll.expires_at)) <= Date.now()) throw new Error("That question closed.");
    const other = poll.author_id === me ? poll.recipient_id : poll.author_id;
    await assertFriends(sql, me, other);
    await sql`
      insert into poll_responses (poll_id, user_id, choice)
      values (${data.id}, ${me}, ${data.choice})
      on conflict (poll_id, user_id) do update set choice = ${data.choice}
    `;
    await notify(
      sql,
      other,
      "poll",
      await displayName(sql, me),
      `Answered “${poll.prompt}”.`,
      `poll:${data.id}`,
    );
    return { ok: true };
  });

export const startTogether = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; prompt: string }) => ({
    friendId: text(input?.friendId, 80),
    prompt: text(input?.prompt, 140),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await assertFriends(sql, context.userId, data.friendId);
    const rows = await sql<{ id: number }>`
      insert into together_moments (initiator_id, partner_id, prompt, expires_at)
      values (${context.userId}, ${data.friendId}, ${data.prompt}, now() + interval '24 hours')
      returning id
    `;
    await notify(
      sql,
      data.friendId,
      "together",
      await displayName(sql, context.userId),
      data.prompt || "Wants a together moment.",
      `together:${num(rows[0]?.id)}`,
    );
    return { id: num(rows[0]?.id) };
  });

export const addTogetherPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; imageData: string; thumbData: string }) => {
    assertJpeg(input?.imageData);
    assertJpeg(input?.thumbData, 700_000);
    return { id: num(input?.id), imageData: input.imageData, thumbData: input.thumbData };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = context.userId;
    const rows = await sql<{
      id: number;
      initiator_id: string;
      partner_id: string;
      status: string;
      image_a: string | null;
      image_b: string | null;
      prompt: string;
    }>`
      select id, initiator_id, partner_id, status, image_a, image_b, prompt
      from together_moments
      where id = ${data.id} and status = 'pending' and expires_at > now()
        and (initiator_id = ${me} or partner_id = ${me})
    `;
    const row = rows[0];
    if (!row) throw new Error("That together moment isn't open.");
    const other = row.initiator_id === me ? row.partner_id : row.initiator_id;
    await assertFriends(sql, me, other);
    if (row.initiator_id === me) {
      await sql`
        update together_moments set image_a = ${data.imageData}
        where id = ${data.id} and initiator_id = ${me}
      `;
    } else {
      await sql`
        update together_moments set image_b = ${data.imageData}
        where id = ${data.id} and partner_id = ${me}
      `;
    }
    const locked = await sql<{
      image_a: string;
      image_b: string;
      initiator_id: string;
      partner_id: string;
      prompt: string;
    }>`
      update together_moments set status = 'complete'
      where id = ${data.id} and status = 'pending'
        and image_a is not null and image_b is not null
      returning image_a, image_b, initiator_id, partner_id, prompt
    `;
    const done = locked[0];
    if (done) {
      const caption = done.prompt || "Together moment";
      const first = await sql<{ id: number }>`
        insert into moments (author_id, image_data, thumb_data, caption, kind, together_id)
        values (${done.initiator_id}, ${done.image_a}, ${done.image_a}, ${caption}, 'together', ${data.id})
        returning id
      `;
      const second = await sql<{ id: number }>`
        insert into moments (author_id, image_data, thumb_data, caption, kind, together_id)
        values (${done.partner_id}, ${done.image_b}, ${done.image_b}, ${caption}, 'together', ${data.id})
        returning id
      `;
      await sql`
        insert into moment_recipients (moment_id, user_id)
        values (${num(first[0]?.id)}, ${done.partner_id})
      `;
      await sql`
        insert into moment_recipients (moment_id, user_id)
        values (${num(second[0]?.id)}, ${done.initiator_id})
      `;
      await notify(sql, done.partner_id, "together", "Together moment", "You can both see it now.", `together:${data.id}`);
      await notify(sql, done.initiator_id, "together", "Together moment", "You can both see it now.", `together:${data.id}`);
    }
    return { complete: Boolean(done) };
  });

export const cancelTogether = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => num(id))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    const me = context.userId;
    await sql`
      update together_moments set status = 'cancelled'
      where id = ${id} and status = 'pending'
        and (initiator_id = ${me} or partner_id = ${me})
    `;
    return { ok: true };
  });

export const sendFeedback = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((message: string) => text(message, 1000))
  .handler(async ({ context, data: message }) => {
    if (message.length < 3) throw new Error("Write a little more.");
    const sql = await getSql();
    await sql`
      insert into feedback (user_id, message) values (${context.userId}, ${message})
    `;
    return { ok: true };
  });

export const sendReport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; reason: string }) => ({
    userId: text(input?.userId, 80),
    reason: text(input?.reason, 500),
  }))
  .handler(async ({ context, data }) => {
    if (!data.reason) throw new Error("Add a reason.");
    const sql = await getSql();
    await sql`
      insert into reports (reporter_id, target_id, reason)
      values (${context.userId}, ${data.userId}, ${data.reason})
    `;
    return { ok: true };
  });

export const exportMine = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ExportPack> => {
    const sql = await getSql();
    const me = context.userId;
    const profile = await ensureProfile(sql, me);
    const friends = await listFriendRows(sql, me);
    const moments = await sql<{ count: number }>`
      select count(*) as count from moments where author_id = ${me} and deleted_at is null
    `;
    const memories = await sql<{ count: number }>`
      select count(*) as count from saved_memories where user_id = ${me}
    `;
    const messages = await sql<{ count: number }>`
      select count(*) as count from messages where sender_id = ${me}
    `;
    return {
      profile: {
        displayName: profile.display_name,
        username: profile.username,
        bio: profile.bio,
      },
      friends: friends.map((friend) => ({
        displayName: friend.displayName,
        username: friend.username,
      })),
      momentsShared: num(moments[0]?.count),
      memoriesSaved: num(memories[0]?.count),
      messagesSent: num(messages[0]?.count),
      note: "Photo files stay in your account until you delete them. This export lists names and counts only.",
    };
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((phrase: string) => text(phrase, 20))
  .handler(async ({ context, data: phrase }) => {
    if (phrase !== "DELETE") throw new Error("Type DELETE to confirm.");
    const sql = await getSql();
    const me = context.userId;
    await sql`delete from moment_reactions where user_id = ${me}`;
    await sql`delete from moment_reads where user_id = ${me}`;
    await sql`delete from moment_recipients where user_id = ${me}`;
    await sql`
      delete from moment_recipients
      where moment_id in (select id from moments where author_id = ${me})
    `;
    await sql`delete from moments where author_id = ${me}`;
    await sql`delete from saved_memories where user_id = ${me}`;
    await sql`delete from messages where sender_id = ${me} or recipient_id = ${me}`;
    await sql`delete from typing where user_id = ${me} or peer_id = ${me}`;
    await sql`delete from photo_requests where from_user_id = ${me} or to_user_id = ${me}`;
    await sql`delete from pings where from_user_id = ${me} or to_user_id = ${me}`;
    await sql`delete from poll_responses where user_id = ${me}`;
    await sql`delete from polls where author_id = ${me} or recipient_id = ${me}`;
    await sql`delete from together_moments where initiator_id = ${me} or partner_id = ${me}`;
    await sql`delete from friend_requests where from_user_id = ${me} or to_user_id = ${me}`;
    await sql`delete from friendships where user_id = ${me} or friend_id = ${me}`;
    await sql`delete from blocks where user_id = ${me} or blocked_id = ${me}`;
    await sql`delete from widget_slots where user_id = ${me}`;
    await sql`delete from widget_devices where user_id = ${me}`;
    await sql`delete from notifications where user_id = ${me}`;
    await sql`delete from feedback where user_id = ${me}`;
    await sql`delete from reports where reporter_id = ${me} or target_id = ${me}`;
    await sql`delete from user_settings where user_id = ${me}`;
    await sql`delete from profiles where user_id = ${me}`;
    await sql`delete from "user" where id = ${me}`;
    return { ok: true };
  });
