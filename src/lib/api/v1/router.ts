/**
 * Emigo REST API v1 — one documented transport over the same tables, the same
 * Better Auth sessions and the same permission helpers as the web app.
 *
 * Design rules enforced here:
 *   • every per-user route resolves the caller from the verified session
 *     (`resolveUser`), never from a body/query id;
 *   • every relationship route re-checks friendship + blocks server-side;
 *   • writes that can be retried accept `Idempotency-Key`;
 *   • list routes paginate with a stable cursor;
 *   • responses are filtered to what the caller may see, and are never cached.
 */
import { getSql } from "@/lib/db";
import { canSeeSharedMoment } from "@/lib/emigo/privacy";
import {
  acceptPair,
  cancelPair,
  createPairInvite,
  declinePair,
  endPair,
  pairState,
  requestPair,
  updatePair,
} from "@/lib/emigo/pairing.server";
import {
  assertFriends,
  displayName,
  ensureProfile,
  iso,
  notify,
  num,
} from "@/lib/emigo/shared.server";
import {
  addTask,
  answerQuestion,
  loadTogether,
  removeTask,
  saveCheckIn,
  saveDates,
  setTaskDone,
} from "@/lib/emigo/together.server";
import { MAX_IMAGE_BYTES, mediaStore, mediaUrl } from "@/lib/media/store";
import { OPENAPI } from "./openapi";
import {
  HttpError,
  audit,
  bool,
  errorResponse,
  idempotencyKey,
  int,
  json,
  rateLimit,
  readJson,
  resolveUser,
  runIdempotent,
  str,
} from "./core";

const API_VERSION = "2026-12-01";
const DEFAULT_LIMIT = 30;

type Row = Record<string, unknown>;

function cursor(value: string | null): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
}

async function requireFriend(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  other: string,
): Promise<void> {
  try {
    await assertFriends(sql, me, other);
  } catch (error) {
    throw new HttpError(
      403,
      "forbidden",
      error instanceof Error ? error.message : "Not allowed.",
    );
  }
}

// ── profile ──────────────────────────────────────────────────────────────────

async function readMe(sql: Awaited<ReturnType<typeof getSql>>, userId: string) {
  const row = await ensureProfile(sql, userId);
  const counts = await sql<{
    unread_messages: number;
    unread_notes: number;
    pending_requests: number;
    friends: number;
  }>`
    select
      (select count(*) from messages where recipient_id = ${userId} and read_at is null) as unread_messages,
      (select count(*) from notifications where user_id = ${userId} and read = false) as unread_notes,
      (select count(*) from friend_requests where to_user_id = ${userId} and status = 'pending') as pending_requests,
      (select count(*) from friendships where user_id = ${userId}) as friends
  `;
  const incoming = await sql<Row>`
    select r.id, p.user_id, p.display_name, p.username, p.avatar_data
    from friend_requests r
    join profiles p on p.user_id = r.from_user_id
    where r.to_user_id = ${userId} and r.status = 'pending'
    order by r.id desc
    limit 50
  `;
  const c = counts[0];
  return {
    user: {
      id: row.user_id,
      displayName: row.display_name,
      username: row.username,
      bio: row.bio,
      avatarData: row.avatar_data,
      inviteCode: row.invite_code,
      discoverable: Boolean(row.discoverable),
      requestsMode: row.requests_mode === "code_only" ? "code_only" : "everyone",
      needsSetup: Boolean(row.needs_setup),
    },
    settings: {
      notifications: row.notifications !== false,
      theme: row.theme === "light" ? "light" : "ember",
    },
    counts: {
      unreadMessages: num(c?.unread_messages),
      unreadNotes: num(c?.unread_notes),
      pendingRequests: num(c?.pending_requests),
      friends: num(c?.friends),
    },
    incomingRequests: incoming.map((r) => ({
      id: num(r.id),
      userId: String(r.user_id),
      displayName: String(r.display_name ?? ""),
      username: String(r.username ?? ""),
      avatarData: (r.avatar_data as string | null) ?? null,
    })),
  };
}

// ── friends ──────────────────────────────────────────────────────────────────

async function listFriends(sql: Awaited<ReturnType<typeof getSql>>, me: string) {
  const rows = await sql<Row>`
    select f.friend_id, f.favorite, f.created_at,
           p.display_name, p.username, p.avatar_data, p.bio
    from friendships f
    join profiles p on p.user_id = f.friend_id
    where f.user_id = ${me}
    order by lower(p.display_name)
  `;
  return rows.map((r) => ({
    userId: String(r.friend_id),
    displayName: String(r.display_name ?? ""),
    username: String(r.username ?? ""),
    bio: String(r.bio ?? ""),
    avatarData: (r.avatar_data as string | null) ?? null,
    favorite: Boolean(r.favorite),
    since: iso(r.created_at),
  }));
}

async function findTarget(sql: Awaited<ReturnType<typeof getSql>>, me: string, raw: string) {
  const value = raw.replace(/^@/, "").trim();
  if (value.length < 3) {
    throw new HttpError(400, "invalid", "Enter an invite code or username.");
  }
  const rows = await sql<{
    user_id: string;
    display_name: string;
    username: string;
    avatar_data: string | null;
    requests_mode: string;
    discoverable: boolean;
  }>`
    select user_id, display_name, username, avatar_data, requests_mode, discoverable
    from profiles
    where upper(invite_code) = upper(${value}) or lower(username) = lower(${value})
    limit 1
  `;
  const target = rows[0];
  if (!target) throw new HttpError(404, "not_found", "No one matches that code.");
  if (target.user_id === me) {
    throw new HttpError(400, "invalid", "That is your own code.");
  }
  return target;
}

async function sendFriendRequest(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  raw: string,
) {
  const target = await findTarget(sql, me, raw);
  const blocked = await sql<{ blocked: boolean }>`
    select exists(
      select 1 from blocks
      where (user_id = ${me} and blocked_id = ${target.user_id})
         or (user_id = ${target.user_id} and blocked_id = ${me})
    ) as blocked
  `;
  if (blocked[0]?.blocked) {
    throw new HttpError(403, "forbidden", "That person isn't available.");
  }
  const friends = await sql<{ exists: boolean }>`
    select exists(
      select 1 from friendships where user_id = ${me} and friend_id = ${target.user_id}
    ) as exists
  `;
  if (friends[0]?.exists) {
    throw new HttpError(409, "already_friends", "You are already connected.");
  }
  if (!target.discoverable && target.requests_mode === "code_only") {
    const byCode = await sql<{ ok: boolean }>`
      select upper(invite_code) = upper(${raw.replace(/^@/, "")}) as ok
      from profiles where user_id = ${target.user_id}
    `;
    if (!byCode[0]?.ok) {
      throw new HttpError(403, "forbidden", "This person only accepts invite codes.");
    }
  }
  const existing = await sql<{ id: number; status: string; from_user_id: string }>`
    select id, status, from_user_id from friend_requests
    where from_user_id = ${me} and to_user_id = ${target.user_id}
  `;
  if (existing[0]?.status === "pending") {
    return { id: num(existing[0].id), status: "pending" as const };
  }
  if (existing[0]?.status === "accepted") {
    throw new HttpError(409, "already_friends", "You are already connected.");
  }
  const inserted = await sql<{ id: number }>`
    insert into friend_requests (from_user_id, to_user_id, status)
    values (${me}, ${target.user_id}, 'pending')
    on conflict (from_user_id, to_user_id)
      do update set status = 'pending', created_at = now()
    returning id
  `;
  await notify(
    sql,
    target.user_id,
    "request",
    "New connection request",
    await displayName(sql, me),
    "friends",
  );
  await audit(sql, me, "friend.request", target.user_id);
  return { id: num(inserted[0]?.id), status: "pending" as const };
}

async function connect(sql: Awaited<ReturnType<typeof getSql>>, a: string, b: string) {
  await sql`
    insert into friendships (user_id, friend_id) values (${a}, ${b}), (${b}, ${a})
    on conflict (user_id, friend_id) do nothing
  `;
}

async function respondRequest(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  requestId: number,
  accept: boolean,
) {
  const rows = await sql<{ id: number; from_user_id: string; status: string }>`
    select id, from_user_id, status from friend_requests
    where id = ${requestId} and to_user_id = ${me}
  `;
  const request = rows[0];
  if (!request) throw new HttpError(404, "not_found", "That request is gone.");
  if (request.status !== "pending") {
    throw new HttpError(409, "already_handled", "That request was already handled.");
  }
  const rel = await sql<{ blocked: boolean }>`
    select exists(
      select 1 from blocks
      where (user_id = ${me} and blocked_id = ${request.from_user_id})
         or (user_id = ${request.from_user_id} and blocked_id = ${me})
    ) as blocked
  `;
  if (accept && rel[0]?.blocked) {
    throw new HttpError(403, "forbidden", "You cannot connect with this person.");
  }
  await sql`update friend_requests set status = ${accept ? "accepted" : "declined"} where id = ${requestId}`;
  if (accept) {
    await connect(sql, me, request.from_user_id);
    await notify(
      sql,
      request.from_user_id,
      "friend",
      "Connection accepted",
      await displayName(sql, me),
      "friends",
    );
  }
  await audit(sql, me, accept ? "friend.accept" : "friend.decline", String(requestId));
  return { ok: true, friends: accept };
}

// ── conversations ────────────────────────────────────────────────────────────

async function listThreads(sql: Awaited<ReturnType<typeof getSql>>, me: string) {
  const rows = await sql<Row>`
    select f.friend_id, p.display_name, p.username, p.avatar_data, f.favorite,
      (select m.body from messages m
        where (m.sender_id = ${me} and m.recipient_id = f.friend_id)
           or (m.sender_id = f.friend_id and m.recipient_id = ${me})
        order by m.id desc limit 1) as last_body,
      (select m.image_data is not null from messages m
        where (m.sender_id = ${me} and m.recipient_id = f.friend_id)
           or (m.sender_id = f.friend_id and m.recipient_id = ${me})
        order by m.id desc limit 1) as last_is_photo,
      (select m.created_at from messages m
        where (m.sender_id = ${me} and m.recipient_id = f.friend_id)
           or (m.sender_id = f.friend_id and m.recipient_id = ${me})
        order by m.id desc limit 1) as last_at,
      (select count(*) from messages m
        where m.sender_id = f.friend_id and m.recipient_id = ${me} and m.read_at is null) as unread
    from friendships f
    join profiles p on p.user_id = f.friend_id
    where f.user_id = ${me}
    order by lower(p.display_name)
  `;
  return rows
    .map((r) => ({
      friendId: String(r.friend_id),
      displayName: String(r.display_name ?? ""),
      username: String(r.username ?? ""),
      avatarData: (r.avatar_data as string | null) ?? null,
      favorite: Boolean(r.favorite),
      lastBody:
        String(r.last_body ?? "") || (r.last_is_photo ? "Photo" : ""),
      lastAt: r.last_at ? iso(r.last_at) : null,
      unread: num(r.unread),
    }))
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}

async function listMessages(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  friendId: string,
  before: number,
  limit: number,
) {
  await requireFriend(sql, me, friendId);
  const rows = await sql<Row>`
    select id, sender_id, body, image_data, media_id, reply_to, client_id, created_at, read_at
    from messages
    where ((sender_id = ${me} and recipient_id = ${friendId})
        or (sender_id = ${friendId} and recipient_id = ${me}))
      and (${before} = 0 or id < ${before})
    order by id desc
    limit ${limit}
  `;
  const items = rows
    .map((r) => ({
      id: num(r.id),
      senderId: String(r.sender_id),
      body: String(r.body ?? ""),
      imageData: (r.image_data as string | null) ?? null,
      mediaId: (r.media_id as string | null) ?? null,
      mediaUrl: r.media_id ? mediaUrl(String(r.media_id)) : null,
      replyTo: r.reply_to == null ? null : num(r.reply_to),
      clientId: (r.client_id as string | null) ?? null,
      createdAt: iso(r.created_at),
      readAt: r.read_at ? iso(r.read_at) : null,
      mine: r.sender_id === me,
    }))
    .reverse();
  const nextBefore = items.length === limit ? items[0]?.id ?? 0 : 0;
  return { items, nextBefore };
}

async function sendMessage(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  friendId: string,
  input: { body: string; imageData: string | null; mediaId: string | null; replyTo: number | null; clientId: string },
) {
  await requireFriend(sql, me, friendId);
  if (!input.body && !input.imageData && !input.mediaId) {
    throw new HttpError(400, "invalid", "Write a message.");
  }
  if (input.clientId) {
    const existing = await sql<{ id: number }>`
      select id from messages where sender_id = ${me} and client_id = ${input.clientId}
    `;
    if (existing[0]) {
      return { id: num(existing[0].id), duplicate: true };
    }
  }
  if (input.mediaId) await assertOwnsMedia(sql, me, input.mediaId);
  const inserted = await sql<{ id: number; created_at: unknown }>`
    insert into messages (sender_id, recipient_id, body, image_data, media_id, reply_to, client_id)
    values (${me}, ${friendId}, ${input.body}, ${input.imageData}, ${input.mediaId}, ${input.replyTo}, ${input.clientId || null})
    returning id, created_at
  `;
  await notify(
    sql,
    friendId,
    "chat",
    await displayName(sql, me),
    input.body || "Sent a photo.",
    `thread:${me}`,
  );
  return {
    id: num(inserted[0]?.id),
    createdAt: iso(inserted[0]?.created_at),
    duplicate: false,
  };
}

async function assertOwnsMedia(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  mediaId: string,
) {
  const rows = await sql<{ ok: boolean }>`
    select exists(
      select 1 from media_objects
      where id = ${mediaId} and owner_id = ${me} and deleted_at is null
    ) as ok
  `;
  if (!rows[0]?.ok) {
    throw new HttpError(403, "forbidden", "That upload isn't yours.");
  }
}

// ── moments (photos / videos shared to chosen people) ────────────────────────

async function listMoments(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  limit: number,
  before: number,
  authorId: string,
) {
  const rows = await sql<Row>`
    select m.id, m.author_id, m.caption, m.kind, m.image_data, m.thumb_data,
           m.media_id, m.created_at,
           p.display_name, p.username, p.avatar_data
    from moments m
    join profiles p on p.user_id = m.author_id
    where m.deleted_at is null
      and (
        m.author_id = ${me}
        or exists (
          select 1 from moment_recipients r
          where r.moment_id = m.id and r.user_id = ${me}
            and exists (
              select 1 from friendships f
              where f.user_id = ${me} and f.friend_id = m.author_id
            )
        )
      )
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = m.author_id)
           or (b.user_id = m.author_id and b.blocked_id = ${me})
      )
      and (${before} = 0 or m.id < ${before})
      and (${authorId} = '' or m.author_id = ${authorId})
    order by m.id desc
    limit ${limit}
  `;
  const items = rows.map((r) => ({
    id: num(r.id),
    authorId: String(r.author_id),
    authorName: String(r.display_name ?? ""),
    username: String(r.username ?? ""),
    avatarData: (r.avatar_data as string | null) ?? null,
    caption: String(r.caption ?? ""),
    kind: String(r.kind ?? "photo"),
    imageData: (r.image_data as string | null) ?? null,
    thumbData: (r.thumb_data as string | null) ?? null,
    mediaId: (r.media_id as string | null) ?? null,
    mediaUrl: r.media_id ? mediaUrl(String(r.media_id)) : null,
    createdAt: iso(r.created_at),
    mine: r.author_id === me,
  }));
  const nextBefore = items.length === limit ? items[items.length - 1]?.id ?? 0 : 0;
  return { items, nextBefore };
}

async function shareMoment(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  input: {
    recipientIds: string[];
    caption: string;
    imageData: string | null;
    mediaId: string | null;
    kind: string;
  },
) {
  if (!input.imageData && !input.mediaId) {
    throw new HttpError(400, "invalid", "Attach a photo.");
  }
  const unique = [...new Set(input.recipientIds.filter((id) => id && id !== me))];
  if (unique.length === 0) {
    throw new HttpError(400, "invalid", "Pick at least one recipient.");
  }
  for (const recipient of unique) await requireFriend(sql, me, recipient);
  if (input.mediaId) await assertOwnsMedia(sql, me, input.mediaId);
  if (input.imageData && input.imageData.length > 1_800_000) {
    throw new HttpError(413, "too_large", "That photo is too large.");
  }
  if (input.imageData && !input.imageData.startsWith("data:image/jpeg;base64,")) {
    throw new HttpError(400, "invalid", "Use a JPEG photo.");
  }
  const inserted = await sql<{ id: number; created_at: unknown }>`
    insert into moments (author_id, image_data, thumb_data, caption, kind, media_id)
    values (${me}, ${input.imageData ?? ""}, ${input.imageData ?? ""}, ${input.caption}, ${input.kind}, ${input.mediaId})
    returning id, created_at
  `;
  const momentId = num(inserted[0]?.id);
  for (const recipient of unique) {
    await sql`
      insert into moment_recipients (moment_id, user_id) values (${momentId}, ${recipient})
      on conflict do nothing
    `;
    await notify(
      sql,
      recipient,
      "moment",
      await displayName(sql, me),
      input.caption || "Shared a photo",
      `moment:${momentId}`,
    );
  }
  await audit(sql, me, "moment.share", String(momentId));
  return { id: momentId, createdAt: iso(inserted[0]?.created_at), recipients: unique.length };
}

async function openMoment(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  momentId: number,
) {
  const rows = await sql<Row>`
    select m.id, m.author_id, m.caption, m.kind, m.image_data, m.thumb_data, m.media_id,
           m.created_at, m.deleted_at, p.display_name, p.avatar_data
    from moments m
    join profiles p on p.user_id = m.author_id
    where m.id = ${momentId}
  `;
  const row = rows[0];
  if (!row || row.deleted_at) throw new HttpError(404, "not_found", "That moment is gone.");
  const recipients = await sql<{ user_id: string }>`
    select user_id from moment_recipients where moment_id = ${momentId}
  `;
  const rel = await sql<{ friends: boolean; blocked: boolean }>`
    select exists(select 1 from friendships where user_id = ${me} and friend_id = ${String(row.author_id)}) as friends,
           exists(select 1 from blocks where (user_id = ${me} and blocked_id = ${String(row.author_id)})
                                       or (user_id = ${String(row.author_id)} and blocked_id = ${me})) as blocked
  `;
  const allowed = canSeeSharedMoment({
    viewerId: me,
    authorId: String(row.author_id),
    recipientIds: recipients.map((r) => r.user_id),
    deleted: Boolean(row.deleted_at),
    areFriends: Boolean(rel[0]?.friends),
    blocked: Boolean(rel[0]?.blocked),
  });
  if (!allowed) throw new HttpError(403, "forbidden", "You do not have access to this moment.");
  await sql`
    insert into moment_reads (user_id, moment_id) values (${me}, ${momentId})
    on conflict do nothing
  `;
  return {
    id: num(row.id),
    authorId: String(row.author_id),
    authorName: String(row.display_name ?? ""),
    avatarData: (row.avatar_data as string | null) ?? null,
    caption: String(row.caption ?? ""),
    kind: String(row.kind ?? "photo"),
    imageData: (row.image_data as string | null) ?? null,
    mediaId: (row.media_id as string | null) ?? null,
    mediaUrl: row.media_id ? mediaUrl(String(row.media_id)) : null,
    createdAt: iso(row.created_at),
    mine: row.author_id === me,
  };
}

async function widgetFeed(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  friendId: string,
  limit: number,
) {
  const rows = await sql<Row>`
    select m.id, m.author_id, m.caption, m.image_data, m.thumb_data, m.media_id, m.created_at,
           p.display_name
    from moments m
    join moment_recipients r on r.moment_id = m.id
    join profiles p on p.user_id = m.author_id
    where r.user_id = ${me}
      and m.deleted_at is null
      and m.author_id <> ${me}
      and (${friendId} = '' or m.author_id = ${friendId})
      and exists (
        select 1 from friendships f where f.user_id = ${me} and f.friend_id = m.author_id
      )
      and not exists (
        select 1 from blocks b
        where (b.user_id = ${me} and b.blocked_id = m.author_id)
           or (b.user_id = m.author_id and b.blocked_id = ${me})
      )
    order by m.id desc
    limit ${limit}
  `;
  return rows.map((r) => ({
    id: num(r.id),
    authorId: String(r.author_id),
    authorName: String(r.display_name ?? ""),
    caption: String(r.caption ?? ""),
    imageData: (r.image_data as string | null) ?? null,
    thumbData: (r.thumb_data as string | null) ?? null,
    mediaId: (r.media_id as string | null) ?? null,
    mediaUrl: r.media_id ? mediaUrl(String(r.media_id)) : null,
    createdAt: iso(r.created_at),
  }));
}

// ── media ────────────────────────────────────────────────────────────────────

function sniffImage(bytes: Uint8Array): { mime: string; kind: string } | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", kind: "image" };
  }
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: "image/png", kind: "image" };
  }
  return null;
}

async function uploadMedia(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  request: Request,
) {
  const buffer = new Uint8Array(await request.arrayBuffer());
  if (buffer.length === 0) throw new HttpError(400, "invalid", "Send image bytes.");
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "too_large", "That file is too large.");
  }
  const kind = sniffImage(buffer);
  if (!kind) {
    throw new HttpError(415, "unsupported", "Only JPEG and PNG uploads are accepted.");
  }
  const id = crypto.randomUUID();
  const key = `${me}/${id}`.replace(/[^A-Za-z0-9/_-]/g, "");
  const store = mediaStore();
  await store.put(`${key}.bin`, buffer);
  try {
    await sql`
      insert into media_objects (id, owner_id, kind, mime, byte_size, storage, storage_key)
      values (${id}, ${me}, ${kind.kind}, ${kind.mime}, ${buffer.length}, ${store.driver}, ${`${key}.bin`})
    `;
  } catch (error) {
    await store.remove(`${key}.bin`).catch(() => undefined);
    throw error;
  }
  await audit(sql, me, "media.upload", id);
  return { id, url: mediaUrl(id), mime: kind.mime, byteSize: buffer.length };
}

async function downloadMedia(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  mediaId: string,
): Promise<Response> {
  const rows = await sql<{
    id: string;
    owner_id: string;
    mime: string;
    storage: string;
    storage_key: string;
    via_moment: boolean;
    via_message: boolean;
  }>`
    select mo.id, mo.owner_id, mo.mime, mo.storage, mo.storage_key,
      exists (
        select 1 from moments m
        join moment_recipients r on r.moment_id = m.id
        where m.media_id = mo.id and m.deleted_at is null and r.user_id = ${me}
          and exists (select 1 from friendships f where f.user_id = ${me} and f.friend_id = m.author_id)
          and not exists (select 1 from blocks b
            where (b.user_id = ${me} and b.blocked_id = m.author_id)
               or (b.user_id = m.author_id and b.blocked_id = ${me}))
      ) as via_moment,
      exists (
        select 1 from messages msg
        where msg.media_id = mo.id and (msg.sender_id = ${me} or msg.recipient_id = ${me})
          and exists (select 1 from friendships f
            where f.user_id = ${me}
              and f.friend_id = case when msg.sender_id = ${me} then msg.recipient_id else msg.sender_id end)
          and not exists (select 1 from blocks b
            where (b.user_id = ${me} and b.blocked_id = msg.sender_id)
               or (b.user_id = msg.sender_id and b.blocked_id = ${me}))
      ) as via_message
    from media_objects mo
    where mo.id = ${mediaId} and mo.deleted_at is null
  `;
  const row = rows[0];
  if (!row) throw new HttpError(404, "not_found", "That file is gone.");
  if (row.owner_id !== me && !row.via_moment && !row.via_message) {
    await audit(sql, me, "media.denied", mediaId);
    throw new HttpError(403, "forbidden", "You do not have access to this file.");
  }
  const bytes = await mediaStore().get(row.storage_key);
  if (!bytes) throw new HttpError(404, "not_found", "That file is gone.");
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "content-type": row.mime,
      "content-length": String(bytes.length),
      // A later request must recheck access, including after sign-out or unpairing.
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

// ── devices, moods, pulses ───────────────────────────────────────────────────

async function registerDevice(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  input: { id: string; label: string; platform: string; appVersion: string; pushToken: string | null },
) {
  const id = input.id || crypto.randomUUID();
  await sql`
    insert into devices (id, user_id, platform, label, app_version, push_token, last_seen_at)
    values (${id}, ${me}, ${input.platform}, ${input.label}, ${input.appVersion}, ${input.pushToken}, now())
    on conflict (id) do update set
      label = excluded.label,
      platform = excluded.platform,
      app_version = excluded.app_version,
      push_token = coalesce(excluded.push_token, devices.push_token),
      last_seen_at = now(),
      revoked_at = null
    where devices.user_id = ${me}
  `;
  return { id };
}

async function listDevices(sql: Awaited<ReturnType<typeof getSql>>, me: string) {
  const rows = await sql<Row>`
    select id, platform, label, app_version, push_provider,
           push_token is not null as has_push_token, last_seen_at, created_at, revoked_at
    from devices where user_id = ${me}
    order by last_seen_at desc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    platform: String(r.platform),
    label: String(r.label),
    appVersion: String(r.app_version ?? ""),
    pushProvider: String(r.push_provider ?? "fcm"),
    hasPushToken: Boolean(r.has_push_token),
    lastSeenAt: iso(r.last_seen_at),
    createdAt: iso(r.created_at),
    revoked: Boolean(r.revoked_at),
  }));
}

async function setMood(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  input: { mood: string; note: string; audience: string; expiresInMinutes: number },
) {
  const allowed = [
    "happy", "excited", "relaxed", "missing_you", "romantic", "tired",
    "sad", "stressed", "busy", "sleeping", "available", "traveling", "clear",
  ];
  if (!allowed.includes(input.mood)) {
    throw new HttpError(400, "invalid", "Pick a supported mood.");
  }
  const audiences = ["friends", "partner", "private"];
  if (!audiences.includes(input.audience)) {
    throw new HttpError(400, "invalid", "Choose who can see this mood.");
  }
  if (input.mood === "clear") {
    await sql`delete from moods where user_id = ${me}`;
    return { mood: null };
  }
  const expiresAt = input.expiresInMinutes > 0
    ? new Date(Date.now() + input.expiresInMinutes * 60_000).toISOString()
    : null;
  await sql`
    insert into moods (user_id, mood, note, audience, expires_at, updated_at)
    values (${me}, ${input.mood}, ${input.note}, ${input.audience}, ${expiresAt}, now())
    on conflict (user_id) do update set
      mood = excluded.mood, note = excluded.note, audience = excluded.audience,
      expires_at = excluded.expires_at, updated_at = now()
  `;
  await sql`
    insert into mood_history (user_id, mood, note) values (${me}, ${input.mood}, ${input.note})
  `;
  return { mood: input.mood, note: input.note, expiresAt };
}

async function readMood(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  userId: string,
) {
  if (userId !== me) await requireFriend(sql, me, userId);
  const rows = await sql<Row>`
    select user_id, mood, note, audience, expires_at, updated_at,
           (expires_at is not null and expires_at < now()) as expired
    from moods where user_id = ${userId}
  `;
  const row = rows[0];
  if (!row || row.expired) return { userId, mood: null };
  return {
    userId: String(row.user_id),
    mood: String(row.mood),
    note: String(row.note ?? ""),
    audience: String(row.audience ?? "friends"),
    expiresAt: row.expires_at ? iso(row.expires_at) : null,
    updatedAt: iso(row.updated_at),
  };
}

async function sendPulse(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  input: { toUserId: string; kind: string; note: string },
) {
  const kinds = [
    "hug", "kiss", "heartbeat", "tap", "thinking_of_you",
    "good_morning", "good_night", "missing_you", "hold_hands", "flower",
  ];
  if (!kinds.includes(input.kind)) {
    throw new HttpError(400, "invalid", "Unknown interaction.");
  }
  await requireFriend(sql, me, input.toUserId);
  // Rate limit per recipient pair: 60 pulses/hour keeps it from becoming spam.
  const recent = await sql<{ count: number }>`
    select count(*) as count from pulses
    where from_user_id = ${me} and to_user_id = ${input.toUserId}
      and created_at > now() - interval '1 hour'
  `;
  if (num(recent[0]?.count) >= 60) {
    throw new HttpError(429, "rate_limited", "Slow down a little.");
  }
  const inserted = await sql<{ id: number; created_at: unknown }>`
    insert into pulses (from_user_id, to_user_id, kind, note)
    values (${me}, ${input.toUserId}, ${input.kind}, ${input.note})
    returning id, created_at
  `;
  await notify(
    sql,
    input.toUserId,
    "pulse",
    await displayName(sql, me),
    `${input.kind.replace(/_/g, " ")}${input.note ? ` · ${input.note}` : ""}`,
    "home",
  );
  return { id: num(inserted[0]?.id), createdAt: iso(inserted[0]?.created_at) };
}

async function listPulses(
  sql: Awaited<ReturnType<typeof getSql>>,
  me: string,
  since: number,
) {
  const rows = await sql<Row>`
    select p.id, p.kind, p.note, p.seen_at, p.created_at, p.from_user_id, pr.display_name
    from pulses p
    join profiles pr on pr.user_id = p.from_user_id
    where p.to_user_id = ${me} and p.id > ${since}
      and not exists (select 1 from blocks b where b.user_id = ${me} and b.blocked_id = p.from_user_id)
    order by p.id asc
    limit 100
  `;
  return rows.map((r) => ({
    id: num(r.id),
    kind: String(r.kind),
    note: String(r.note ?? ""),
    fromUserId: String(r.from_user_id),
    fromName: String(r.display_name ?? ""),
    seen: Boolean(r.seen_at),
    createdAt: iso(r.created_at),
  }));
}

// ── dispatcher ───────────────────────────────────────────────────────────────

export async function handleV1(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const segments = url.pathname
    .replace(/^\/api\/v1\/?/, "")
    .split("/")
    .filter(Boolean);
  const method = request.method.toUpperCase();

  try {
    if (method === "GET" && segments[0] === "health") {
      return json({ ok: true, version: API_VERSION, time: new Date().toISOString() });
    }
    if (method === "GET" && segments[0] === "openapi.json") {
      return json(OPENAPI);
    }
    if (method === "OPTIONS") return new Response(null, { status: 204 });

    // Browser requests can carry a session cookie even across sibling origins.
    // Native clients send this server's origin or omit the header.
    const origin = request.headers.get("origin");
    if (method !== "GET" && method !== "HEAD" && origin && origin !== url.origin) {
      throw new HttpError(403, "forbidden", "Send this request from the Emigo server.");
    }

    const userId = await resolveUser(request);
    rateLimit(`${userId}:${segments[0] ?? "root"}`);
    const sql = await getSql();
    const idem = idempotencyKey(request);

    if (!segments.length) {
      return json({ name: "Emigo API", version: "v1", docs: "/api/v1/openapi.json" });
    }

    switch (segments[0]) {
      case "me": {
        if (method === "GET") return json(await readMe(sql, userId));
        if (method === "DELETE") {
          // Account deletion is handled by the identity provider; this endpoint
          // only tears down this app's rows, and says so.
          await audit(sql, userId, "account.delete_requested");
          return json({ ok: true, note: "Account rows are removed by the delete-account flow." });
        }
        break;
      }

      case "profile": {
        if (method === "PATCH" || method === "POST") {
          const body = await readJson(request);
          const displayName = str(body.displayName, "displayName", 40, { required: true });
          const username = str(body.username, "username", 20, { required: true })
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "");
          if (username.length < 3) {
            throw new HttpError(400, "invalid", "Username needs at least 3 characters.");
          }
          await ensureProfile(sql, userId);
          try {
            await sql`
              update profiles set display_name = ${displayName}, username = ${username},
                bio = ${str(body.bio, "bio", 160)}, needs_setup = false
              where user_id = ${userId}
            `;
          } catch {
            throw new HttpError(409, "username_taken", "That username is taken.");
          }
          return json(await readMe(sql, userId));
        }
        break;
      }

      case "settings": {
        if (method === "GET") {
          const me = await readMe(sql, userId);
          return json(me.settings);
        }
        if (method === "PATCH") {
          const body = await readJson(request);
          await ensureProfile(sql, userId);
          await sql`
            update user_settings set notifications = ${bool(body.notifications, true)}
            where user_id = ${userId}
          `;
          const me = await readMe(sql, userId);
          return json(me.settings);
        }
        break;
      }

      case "friends": {
        if (method === "GET" && segments.length === 1) {
          return json({ items: await listFriends(sql, userId) });
        }
        if (method === "GET" && segments[1] === "requests") {
          const me = await readMe(sql, userId);
          const sent = await sql<Row>`
            select r.id, r.status, r.created_at, p.display_name, p.username, p.user_id
            from friend_requests r join profiles p on p.user_id = r.to_user_id
            where r.from_user_id = ${userId} and r.status in ('pending', 'declined')
            order by r.id desc limit 50
          `;
          return json({
            incoming: me.incomingRequests,
            sent: sent.map((r) => ({
              id: num(r.id),
              status: String(r.status),
              userId: String(r.user_id),
              displayName: String(r.display_name ?? ""),
              username: String(r.username ?? ""),
              createdAt: iso(r.created_at),
            })),
          });
        }
        if (method === "POST" && segments[1] === "requests" && segments.length === 2) {
          const body = await readJson(request);
          const value = str(body.code ?? body.username, "code", 80, { required: true });
          const result = await runIdempotent(sql, userId, idem, "friends.request", () =>
            sendFriendRequest(sql, userId, value),
          );
          return json(result, 201);
        }
        if (method === "POST" && segments[1] === "requests" && segments[3]) {
          const requestId = int(segments[2], 0, 1, Number.MAX_SAFE_INTEGER);
          const action = segments[3];
          if (action === "accept") {
            return json(await respondRequest(sql, userId, requestId, true));
          }
          if (action === "decline") {
            return json(await respondRequest(sql, userId, requestId, false));
          }
        }
        if (method === "DELETE" && segments.length === 2) {
          const friendId = str(segments[1], "friendId", 80, { required: true });
          await sql`
            delete from friendships
            where (user_id = ${userId} and friend_id = ${friendId})
               or (user_id = ${friendId} and friend_id = ${userId})
          `;
          await audit(sql, userId, "friend.remove", friendId);
          return json({ ok: true });
        }
        break;
      }

      case "blocks": {
        if (method === "GET") {
          const rows = await sql<Row>`
            select b.blocked_id, p.display_name, p.username
            from blocks b join profiles p on p.user_id = b.blocked_id
            where b.user_id = ${userId} order by b.created_at desc
          `;
          return json({
            items: rows.map((r) => ({
              userId: String(r.blocked_id),
              displayName: String(r.display_name ?? ""),
              username: String(r.username ?? ""),
            })),
          });
        }
        if (method === "POST") {
          const body = await readJson(request);
          const target = str(body.userId, "userId", 80, { required: true });
          if (target === userId) throw new HttpError(400, "invalid", "You cannot block yourself.");
          await sql`
            insert into blocks (user_id, blocked_id) values (${userId}, ${target})
            on conflict do nothing
          `;
          await sql`
            delete from friendships
            where (user_id = ${userId} and friend_id = ${target})
               or (user_id = ${target} and friend_id = ${userId})
          `;
          await audit(sql, userId, "block.add", target);
          return json({ ok: true });
        }
        if (method === "DELETE") {
          const target = str(segments[1], "userId", 80, { required: true });
          await sql`delete from blocks where user_id = ${userId} and blocked_id = ${target}`;
          return json({ ok: true });
        }
        break;
      }

      case "conversations": {
        if (method === "GET" && segments.length === 1) {
          return json({ items: await listThreads(sql, userId) });
        }
        if (method === "GET" && segments[2] === "messages") {
          const friendId = str(segments[1], "friendId", 80, { required: true });
          return json(
            await listMessages(
              sql,
              userId,
              friendId,
              cursor(url.searchParams.get("before")),
              int(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, 100),
            ),
          );
        }
        if (method === "POST" && segments[2] === "messages") {
          const friendId = str(segments[1], "friendId", 80, { required: true });
          const body = await readJson(request);
          const input = {
            body: str(body.body, "body", 2000),
            imageData: typeof body.imageData === "string" ? body.imageData : null,
            mediaId: typeof body.mediaId === "string" ? body.mediaId : null,
            replyTo: body.replyTo ? int(body.replyTo, 0, 1, Number.MAX_SAFE_INTEGER) : null,
            clientId: str(body.clientId, "clientId", 80),
          };
          const result = await runIdempotent(sql, userId, idem, "message.send", () =>
            sendMessage(sql, userId, friendId, input),
          );
          return json(result, 201);
        }
        if (method === "POST" && segments[2] === "read") {
          const friendId = str(segments[1], "friendId", 80, { required: true });
          await requireFriend(sql, userId, friendId);
          await sql`
            update messages set read_at = now()
            where sender_id = ${friendId} and recipient_id = ${userId} and read_at is null
          `;
          return json({ ok: true });
        }
        break;
      }

      case "moments": {
        if (method === "GET" && segments.length === 1) {
          return json(
            await listMoments(
              sql,
              userId,
              int(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, 100),
              cursor(url.searchParams.get("before")),
              str(url.searchParams.get("authorId"), "authorId", 80),
            ),
          );
        }
        if (method === "POST" && segments.length === 1) {
          const body = await readJson(request);
          const recipients = Array.isArray(body.recipientIds)
            ? body.recipientIds.filter((v): v is string => typeof v === "string").slice(0, 50)
            : [];
          const result = await runIdempotent(sql, userId, idem, "moment.share", () =>
            shareMoment(sql, userId, {
              recipientIds: recipients,
              caption: str(body.caption, "caption", 140),
              imageData: typeof body.imageData === "string" ? body.imageData : null,
              mediaId: typeof body.mediaId === "string" ? body.mediaId : null,
              kind: str(body.kind, "kind", 20) || "photo",
            }),
          );
          return json(result, 201);
        }
        if (method === "GET" && segments.length === 2) {
          return json(await openMoment(sql, userId, int(segments[1], 0, 1, Number.MAX_SAFE_INTEGER)));
        }
        if (method === "DELETE" && segments.length === 2) {
          const momentId = int(segments[1], 0, 1, Number.MAX_SAFE_INTEGER);
          const rows = await sql<{ author_id: string }>`
            select author_id from moments where id = ${momentId} and deleted_at is null
          `;
          if (!rows[0]) throw new HttpError(404, "not_found", "That moment is gone.");
          if (rows[0].author_id !== userId) {
            throw new HttpError(403, "forbidden", "Only the sender can delete a moment.");
          }
          await sql`update moments set deleted_at = now() where id = ${momentId}`;
          return json({ ok: true });
        }
        if (method === "POST" && segments[2] === "reactions") {
          const momentId = int(segments[1], 0, 1, Number.MAX_SAFE_INTEGER);
          const body = await readJson(request);
          const reaction = str(body.reaction, "reaction", 16, { required: true });
          await openMoment(sql, userId, momentId);
          await sql`
            insert into moment_reactions (moment_id, user_id, reaction)
            values (${momentId}, ${userId}, ${reaction})
            on conflict (moment_id, user_id) do update set reaction = excluded.reaction
          `;
          return json({ ok: true, reaction });
        }
        break;
      }

      case "media": {
        if (method === "POST" && segments.length === 1) {
          return json(await uploadMedia(sql, userId, request), 201);
        }
        if (method === "GET" && segments.length === 2) {
          return await downloadMedia(sql, userId, str(segments[1], "id", 80, { required: true }));
        }
        break;
      }

      case "devices": {
        if (method === "GET") return json({ items: await listDevices(sql, userId) });
        if (method === "POST") {
          const body = await readJson(request);
          const result = await registerDevice(sql, userId, {
            id: str(body.id, "id", 80),
            label: str(body.label, "label", 60) || "Android device",
            platform: str(body.platform, "platform", 20) || "android",
            appVersion: str(body.appVersion, "appVersion", 40),
            pushToken: typeof body.pushToken === "string" ? body.pushToken.trim() || null : null,
          });
          return json(result, 201);
        }
        if (method === "DELETE" && segments.length === 2) {
          const id = str(segments[1], "id", 80, { required: true });
          await sql`
            update devices set revoked_at = now()
            where id = ${id} and user_id = ${userId}
          `;
          return json({ ok: true });
        }
        break;
      }

      case "widgets": {
        if (method === "GET" && segments[1] === "feed") {
          return json({
            items: await widgetFeed(
              sql,
              userId,
              str(url.searchParams.get("friendId"), "friendId", 80),
              int(url.searchParams.get("limit"), 10, 1, 50),
            ),
          });
        }
        break;
      }

      case "moods": {
        if (method === "PUT" || method === "POST") {
          const body = await readJson(request);
          return json(
            await setMood(sql, userId, {
              mood: str(body.mood, "mood", 24, { required: true }),
              note: str(body.note, "note", 120),
              audience: str(body.audience, "audience", 20) || "friends",
              expiresInMinutes: int(body.expiresInMinutes, 480, 0, 60 * 24 * 30),
            }),
          );
        }
        if (method === "GET" && segments.length === 2) {
          return json(await readMood(sql, userId, str(segments[1], "userId", 80, { required: true })));
        }
        if (method === "GET") return json(await readMood(sql, userId, userId));
        break;
      }

      case "pair": {
        if (method === "GET" && segments.length === 1) {
          return json(await pairState(sql, userId));
        }
        if (method === "POST" && segments[1] === "invite") {
          const invite = await createPairInvite(sql, userId);
          await audit(sql, userId, "pair.invite");
          return json(invite, 201);
        }
        if (method === "POST" && segments[1] === "requests") {
          const body = await readJson(request);
          const code = str(body.code, "code", 16, { required: true });
          const result = await runIdempotent(sql, userId, idem, "pair.request", () =>
            requestPair(sql, userId, code),
          );
          await audit(sql, userId, "pair.request", String(result.id));
          return json(result, 201);
        }
        if (method === "POST" && segments.length === 3) {
          const linkId = int(segments[1], 0, 1, Number.MAX_SAFE_INTEGER);
          if (segments[2] === "accept") {
            const result = await acceptPair(sql, userId, linkId);
            await audit(sql, userId, "pair.accept", String(linkId));
            return json({ ...result, state: await pairState(sql, userId) });
          }
          if (segments[2] === "decline") {
            const result = await declinePair(sql, userId, linkId);
            await audit(sql, userId, "pair.decline", String(linkId));
            return json(result);
          }
          if (segments[2] === "cancel") {
            return json(await cancelPair(sql, userId, linkId));
          }
        }
        if (method === "PATCH") {
          const body = await readJson(request);
          const patch: { relationshipName?: string; nickname?: string; startedOn?: string } = {};
          if (body.relationshipName !== undefined) {
            patch.relationshipName = str(body.relationshipName, "relationshipName", 60);
          }
          if (body.nickname !== undefined) {
            patch.nickname = str(body.nickname, "nickname", 40);
          }
          if (body.startedOn !== undefined) {
            patch.startedOn = str(body.startedOn, "startedOn", 10);
          }
          return json(await updatePair(sql, userId, patch));
        }
        if (method === "DELETE" && segments.length === 1) {
          const result = await endPair(sql, userId);
          await audit(sql, userId, "pair.end");
          return json(result);
        }
        break;
      }

      case "pulses": {
        if (method === "POST") {
          const body = await readJson(request);
          const result = await runIdempotent(sql, userId, idem, "pulse.send", () =>
            sendPulse(sql, userId, {
              toUserId: str(body.toUserId, "toUserId", 80, { required: true }),
              kind: str(body.kind, "kind", 32, { required: true }),
              note: str(body.note, "note", 80),
            }),
          );
          return json(result, 201);
        }
        if (method === "GET") {
          return json({ items: await listPulses(sql, userId, cursor(url.searchParams.get("since"))) });
        }
        break;
      }

      case "together": {
        // One active pairing, one shared dashboard. Every handler resolves the
        // pairing server-side; nothing here trusts a link or user id from input.
        const action = segments[1] ?? "";
        if (!action) {
          if (method === "GET") return json(await loadTogether(sql, userId));
          break;
        }
        if (action === "checkins" && method === "POST") {
          const body = await readJson(request);
          return json(await saveCheckIn(sql, userId, { mood: body.mood, note: body.note }));
        }
        if (action === "tasks") {
          if (method === "POST" && !segments[2]) {
            const body = await readJson(request);
            return json(await addTask(sql, userId, { title: body.title }), 201);
          }
          if (segments[2]) {
            const id = int(segments[2], 0, 1, 2_000_000_000);
            if (method === "POST" || method === "PATCH") {
              const body = await readJson(request);
              return json(await setTaskDone(sql, userId, id, bool(body.done)));
            }
            if (method === "DELETE") return json(await removeTask(sql, userId, id));
          }
          break;
        }
        if (action === "dates" && (method === "PUT" || method === "POST")) {
          const body = await readJson(request);
          return json(
            await saveDates(sql, userId, {
              meetingAt: body.meetingAt,
              meetingTitle: body.meetingTitle,
              occasionAt: body.occasionAt,
              occasionTitle: body.occasionTitle,
            }),
          );
        }
        if (action === "answers" && method === "POST") {
          const body = await readJson(request);
          return json(await answerQuestion(sql, userId, { answer: body.answer }));
        }
        break;
      }

      case "sync": {
        if (method === "GET") {
          const since = cursor(url.searchParams.get("since"));
          const me = await readMe(sql, userId);
          const friends = await listFriends(sql, userId);
          const threads = await listThreads(sql, userId);
          const moments = await listMoments(sql, userId, DEFAULT_LIMIT, 0, "");
          const pulses = await listPulses(sql, userId, since);
          const widget = await widgetFeed(sql, userId, "", 3);
          const pair = await pairState(sql, userId);
          return json({
            serverTime: new Date().toISOString(),
            me,
            friends,
            threads,
            moments: moments.items,
            pulses,
            widget,
            pair,
            cursor: { pulses: pulses.at(-1)?.id ?? since },
          });
        }
        break;
      }

      default:
        break;
    }

    throw new HttpError(404, "not_found", `No route for ${method} ${url.pathname}`);
  } catch (error) {
    return errorResponse(error);
  }
}
