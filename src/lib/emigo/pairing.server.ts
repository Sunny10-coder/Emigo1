/**
 * The two-person connection ("Your person").
 *
 * One account ↔ one partner, mutually accepted. This module is shared by both
 * transports (the web server functions and `/api/v1`), so the web app and the
 * Android app cannot disagree about who is paired with whom.
 *
 * Security rules implemented here:
 *   • the caller can never name themselves as either side of a pairing;
 *   • an invitation code is single-use, expires, and only creates a *pending*
 *     request — the recipient still has to accept it;
 *   • only the recipient of a pending request can accept or decline it;
 *   • the database enforces one active pairing per person (`pair_members`
 *     primary key), which also makes concurrent accepts safe;
 *   • ending a pairing revokes the shared access it created.
 */
import { withTransaction, type Sql } from "@/lib/db";
import { displayName, ensureProfile, iso, notify, num, text } from "./shared.server";

export class PairError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PairError";
  }
}

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export type PartnerCard = {
  userId: string;
  displayName: string;
  username: string;
  avatarData: string | null;
  /** My pet name for them (empty when I have not set one). */
  nickname: string;
  /** The name they chose for me. */
  nicknameForMe: string;
  mood: string | null;
  moodNote: string;
};

export type PairLink = {
  id: number;
  direction: "active" | "incoming" | "outgoing";
  since: string | null;
  daysTogether: number;
  relationshipName: string;
  partner: PartnerCard;
  createdAt: string;
};

export type PairState = {
  link: PairLink | null;
  invite: { code: string; expiresAt: string; link: string } | null;
  /** What disconnecting does, in the user's words. Never hidden in docs only. */
  policy: string;
};

const POLICY =
  "Disconnecting frees both of you to pair with someone else. Your own photos, " +
  "memories and messages stay with you; shared access to the other person's " +
  "private moments, mood and media ends immediately, and so does your friendship " +
  "connection. Nicknames and the shared relationship name are cleared.";

function dayDiff(startedOn: unknown): number {
  if (!startedOn) return 0;
  const raw = startedOn instanceof Date ? startedOn.toISOString().slice(0, 10) : String(startedOn);
  const start = new Date(`${raw.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(start)) return 0;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.round((today - start) / 86_400_000));
}

async function partnerMood(
  sql: Sql,
  partnerId: string,
): Promise<{ mood: string | null; note: string }> {
  const rows = await sql<{ mood: string; note: string; expired: boolean }>`
    select mood, note, (expires_at is not null and expires_at < now()) as expired
    from moods
    where user_id = ${partnerId} and audience in ('friends', 'partner')
  `;
  const row = rows[0];
  if (!row || row.expired) return { mood: null, note: "" };
  return { mood: row.mood, note: row.note ?? "" };
}

async function cardFor(
  sql: Sql,
  me: string,
  other: string,
  linkId: number | null,
): Promise<PartnerCard> {
  const rows = await sql<{
    display_name: string;
    username: string;
    avatar_data: string | null;
    my_nickname: string | null;
    their_nickname: string | null;
  }>`
    select p.display_name, p.username, p.avatar_data,
      (select nickname from pair_members where user_id = ${me} and link_id = ${linkId ?? -1}) as my_nickname,
      (select nickname from pair_members where user_id = ${other} and link_id = ${linkId ?? -1}) as their_nickname
    from profiles p where p.user_id = ${other}
  `;
  const row = rows[0];
  const mood = await partnerMood(sql, other);
  return {
    userId: other,
    displayName: row?.display_name ?? "Your person",
    username: row?.username ?? "",
    avatarData: row?.avatar_data ?? null,
    nickname: row?.my_nickname ?? "",
    nicknameForMe: row?.their_nickname ?? "",
    mood: mood.mood,
    moodNote: mood.note,
  };
}

/** Current pairing state for the caller: active link, pending request, invite. */
export async function pairState(sql: Sql, me: string): Promise<PairState> {
  await ensureProfile(sql, me);

  const active = await sql<{
    id: number;
    requester_id: string;
    partner_id: string;
    relationship_name: string;
    started_on: unknown;
    created_at: unknown;
  }>`
    select l.id, l.requester_id, l.partner_id, l.relationship_name, l.started_on, l.created_at
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = ${me}
    where l.status = 'active'
    limit 1
  `;

  if (active[0]) {
    const row = active[0];
    const other = row.requester_id === me ? row.partner_id : row.requester_id;
    return {
      link: {
        id: num(row.id),
        direction: "active",
        since: row.started_on ? iso(row.started_on).slice(0, 10) : null,
        daysTogether: dayDiff(row.started_on),
        relationshipName: row.relationship_name ?? "",
        partner: await cardFor(sql, me, other, num(row.id)),
        createdAt: iso(row.created_at),
      },
      invite: null,
      policy: POLICY,
    };
  }

  const pending = await sql<{
    id: number;
    requester_id: string;
    partner_id: string;
    created_at: unknown;
  }>`
    select id, requester_id, partner_id, created_at
    from partner_links
    where status = 'pending' and (requester_id = ${me} or partner_id = ${me})
    order by id desc
    limit 1
  `;

  const inviteRows = await sql<{ code: string; expires_at: unknown }>`
    select code, expires_at from pair_invites
    where user_id = ${me} and used_at is null and expires_at > now()
    order by created_at desc
    limit 1
  `;
  const invite = inviteRows[0]
    ? {
        code: inviteRows[0].code,
        expiresAt: iso(inviteRows[0].expires_at),
        link: `emigo://pair?code=${inviteRows[0].code}`,
      }
    : null;

  if (!pending[0]) return { link: null, invite, policy: POLICY };

  const row = pending[0];
  const incoming = row.partner_id === me;
  const other = incoming ? row.requester_id : row.partner_id;
  return {
    link: {
      id: num(row.id),
      direction: incoming ? "incoming" : "outgoing",
      since: null,
      daysTogether: 0,
      relationshipName: "",
      partner: await cardFor(sql, me, other, null),
      createdAt: iso(row.created_at),
    },
    invite,
    policy: POLICY,
  };
}

/** Mint a fresh single-use invitation code. Old unredeemed codes are retired. */
export async function createPairInvite(
  sql: Sql,
  me: string,
): Promise<{ code: string; expiresAt: string; link: string }> {
  await ensureProfile(sql, me);
  const active = await sql<{ id: number }>`
    select link_id as id from pair_members where user_id = ${me}
  `;
  if (active[0]) {
    throw new PairError(409, "already_paired", "You are already connected to someone.");
  }
  await sql`
    update pair_invites set expires_at = now()
    where user_id = ${me} and used_at is null and expires_at > now()
  `;
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
  let code = newCode();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await sql`
        insert into pair_invites (code, user_id, expires_at)
        values (${code}, ${me}, ${expiresAt})
      `;
      break;
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!/unique|duplicate/i.test(message)) throw error;
      code = newCode();
    }
  }
  return { code, expiresAt, link: `emigo://pair?code=${code}` };
}

/** Redeem an invitation code into a pending request that the other side accepts. */
export async function requestPair(
  sql: Sql,
  me: string,
  rawCode: string,
): Promise<{ id: number; status: "pending" }> {
  await ensureProfile(sql, me);
  const code = text(rawCode, 16).toUpperCase();
  if (code.length < 4) {
    throw new PairError(400, "invalid", "Enter the pairing code you were given.");
  }

  const mine = await sql<{ id: number }>`select link_id as id from pair_members where user_id = ${me}`;
  if (mine[0]) {
    throw new PairError(409, "already_paired", "You are already connected to someone.");
  }

  const invites = await sql<{ user_id: string; expired: boolean; used: boolean }>`
    select user_id,
      (expires_at <= now()) as expired,
      (used_at is not null) as used
    from pair_invites where code = ${code}
  `;
  const invite = invites[0];
  if (!invite || invite.used) {
    throw new PairError(404, "not_found", "That pairing code is not valid any more.");
  }
  if (invite.expired) {
    throw new PairError(410, "expired", "That pairing code has expired. Ask for a new one.");
  }
  if (invite.user_id === me) {
    throw new PairError(400, "invalid", "That is your own code.");
  }

  const blocked = await sql<{ blocked: boolean }>`
    select exists(
      select 1 from blocks
      where (user_id = ${me} and blocked_id = ${invite.user_id})
         or (user_id = ${invite.user_id} and blocked_id = ${me})
    ) as blocked
  `;
  if (blocked[0]?.blocked) {
    throw new PairError(403, "forbidden", "You cannot connect with that person.");
  }

  const otherActive = await sql<{ id: number }>`
    select link_id as id from pair_members where user_id = ${invite.user_id}
  `;
  if (otherActive[0]) {
    throw new PairError(409, "already_paired", "They are already connected to someone.");
  }

  // The pair index makes this the single place a duplicate can appear, whether
  // the two people typed each other's codes at the same moment or one retried.
  const existing = await sql<{ id: number; requester_id: string; partner_id: string }>`
    select id, requester_id, partner_id from partner_links
    where status = 'pending'
      and ((requester_id = ${me} and partner_id = ${invite.user_id})
        or (requester_id = ${invite.user_id} and partner_id = ${me}))
    limit 1
  `;
  if (existing[0]) {
    if (existing[0].partner_id === me) {
      // They asked us first. Redeeming their code does not silently accept it:
      // the request stays visible so it can be accepted deliberately.
      throw new PairError(
        409,
        "incoming_exists",
        "They already asked you to pair. Accept their request instead.",
      );
    }
    return { id: num(existing[0].id), status: "pending" };
  }

  const inserted = await sql<{ id: number }>`
    insert into partner_links (requester_id, partner_id, status)
    values (${me}, ${invite.user_id}, 'pending')
    returning id
  `;
  const id = num(inserted[0]?.id);
  if (!id) throw new PairError(409, "pending_exists", "A pairing request is already waiting.");

  await sql`update pair_invites set used_at = now(), used_by = ${me} where code = ${code}`;
  await sql`delete from pair_invites where user_id = ${me} and used_at is null`;
  await notify(
    sql,
    invite.user_id,
    "pair",
    "Someone wants to be your person",
    await displayName(sql, me),
    "pair",
  );
  return { id, status: "pending" };
}

/**
 * Accept a pending pairing.
 *
 * The whole accept runs in one transaction: the link row is locked, both
 * memberships are claimed, the link is activated and the surviving side effects
 * (friendship, other pending requests, invites, notification) are written
 * together. If any step fails — a concurrent accept won the primary key, or
 * either person is already paired — nothing at all is committed, so a pairing
 * can never be left half-open.
 */
export async function acceptPair(
  sql: Sql,
  me: string,
  linkId: number,
): Promise<{ ok: true; partnerId: string }> {
  if (!sql.transaction && sql.batch) {
    // D1 has no interactive transactions. Read first for a precise error, then
    // commit every write as one atomic `batch()`. What actually decides the race
    // is the schema: the `pair_not_pending` trigger on partner_links, the
    // pair_members primary key (one partner per account) and the unique open-link
    // index. Any of those aborts the whole batch, so no half-open pairing is
    // possible.
    const rows = await sql<{ requester_id: string; partner_id: string; status: string }>`
      select requester_id, partner_id, status from partner_links
      where id = ${linkId} and partner_id = ${me}
    `;
    const link = rows[0];
    if (!link) throw new PairError(404, "not_found", "That request is gone.");
    if (link.status !== "pending") {
      throw new PairError(409, "already_handled", "That request was already handled.");
    }
    const taken = await sql<{ user_id: string }>`
      select user_id from pair_members
      where user_id in (${me}, ${link.requester_id}) and link_id <> ${linkId}
    `;
    if (taken.length > 0) {
      throw new PairError(
        409,
        "already_paired",
        "One of you is already paired with someone else, so this request can't be accepted.",
      );
    }
    try {
      await sql.batch([
        {
          text: `update partner_links
            set status = 'active', accepted_at = now(), started_on = current_date
            where id = $1 and partner_id = $2`,
          params: [linkId, me],
        },
        {
          text: `insert into pair_members (user_id, link_id)
            values ($1, $3), ($2, $3)`,
          params: [me, link.requester_id, linkId],
        },
        {
          text: `insert into friendships (user_id, friend_id)
            values ($1, $2), ($2, $1) on conflict (user_id, friend_id) do nothing`,
          params: [me, link.requester_id],
        },
        {
          text: `update partner_links set status = 'declined'
            where status = 'pending' and (requester_id = $1 or partner_id = $1
              or requester_id = $2 or partner_id = $2)`,
          params: [me, link.requester_id],
        },
        {
          text: `delete from pair_invites
            where user_id in ($1, $2) and used_at is null`,
          params: [me, link.requester_id],
        },
        {
          text: `insert into notifications (user_id, kind, title, body, href)
            values ($1, 'pair', 'You''re connected', $2, 'pair')`,
          params: [link.requester_id, `${await displayName(sql, me)} said yes.`],
        },
      ]);
    } catch (error) {
      const message = (error as Error).message ?? "";
      if (message.includes("pair_not_pending")) {
        throw new PairError(409, "already_handled", "That request was already handled.");
      }
      if (message.includes("pair_members")) {
        throw new PairError(
          409,
          "already_paired",
          "One of you is already paired with someone else, so this request can't be accepted.",
        );
      }
      throw error;
    }
    return { ok: true as const, partnerId: link.requester_id };
  }

  try {
    return await withTransaction(sql, async (tx) => {
      const rows = await tx<{ requester_id: string; partner_id: string; status: string }>`
        select requester_id, partner_id, status from partner_links
        where id = ${linkId} and partner_id = ${me}
        for update
      `;
      const link = rows[0];
      if (!link) throw new PairError(404, "not_found", "That request is gone.");
      if (link.status !== "pending") {
        throw new PairError(409, "already_handled", "That request was already handled.");
      }

      const taken = await tx<{ user_id: string }>`
        select user_id from pair_members
        where user_id in (${me}, ${link.requester_id}) and link_id <> ${linkId}
      `;
      if (taken.length > 0) {
        throw new PairError(
          409,
          "already_paired",
          "One of you is already paired with someone else, so this request can't be accepted.",
        );
      }

      const claimed = await tx<{ user_id: string }>`
        insert into pair_members (user_id, link_id)
        values (${me}, ${linkId}), (${link.requester_id}, ${linkId})
        on conflict (user_id) do nothing
        returning user_id
      `;
      if (claimed.length !== 2) {
        throw new PairError(
          409,
          "already_paired",
          "One of you is already paired with someone else, so this request can't be accepted.",
        );
      }

      await tx`
        update partner_links
        set status = 'active', accepted_at = now(), started_on = current_date
        where id = ${linkId} and status = 'pending'
      `;
      // Pairing implies the connection both people need for moods, moments and
      // messages: one friendship, both directions, idempotent.
      await tx`
        insert into friendships (user_id, friend_id)
        values (${me}, ${link.requester_id}), (${link.requester_id}, ${me})
        on conflict (user_id, friend_id) do nothing
      `;
      // Any other open request either of them had is no longer possible.
      await tx`
        update partner_links set status = 'declined'
        where status = 'pending' and (requester_id = ${me} or partner_id = ${me}
          or requester_id = ${link.requester_id} or partner_id = ${link.requester_id})
      `;
      await tx`
        delete from pair_invites
        where user_id in (${me}, ${link.requester_id}) and used_at is null
      `;
      await notify(
        tx,
        link.requester_id,
        "pair",
        "You're connected",
        `${await displayName(tx, me)} said yes.`,
        "pair",
      );
      return { ok: true as const, partnerId: link.requester_id };
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "23505") {
      throw new PairError(
        409,
        "already_paired",
        "One of you is already paired with someone else, so this request can't be accepted.",
      );
    }
    throw error;
  }
}

export async function declinePair(sql: Sql, me: string, linkId: number): Promise<{ ok: true }> {
  const rows = await sql<{ status: string }>`
    select status from partner_links where id = ${linkId} and partner_id = ${me}
  `;
  if (!rows[0]) throw new PairError(404, "not_found", "That request is gone.");
  if (rows[0].status !== "pending") {
    throw new PairError(409, "already_handled", "That request was already handled.");
  }
  const changed = await sql`
    update partner_links set status = 'declined'
    where id = ${linkId} and partner_id = ${me} and status = 'pending'
    returning id
  `;
  if (!changed.length) throw new PairError(409, "already_handled", "That request was already handled.");
  return { ok: true };
}

/** Cancel an invitation I sent before it was answered. */
export async function cancelPair(sql: Sql, me: string, linkId: number): Promise<{ ok: true }> {
  const rows = await sql<{ status: string }>`
    select status from partner_links where id = ${linkId} and requester_id = ${me}
  `;
  if (!rows[0]) throw new PairError(404, "not_found", "That request is gone.");
  if (rows[0].status !== "pending") {
    throw new PairError(409, "already_handled", "That request was already handled.");
  }
  const changed = await sql`
    update partner_links set status = 'cancelled'
    where id = ${linkId} and requester_id = ${me} and status = 'pending'
    returning id
  `;
  if (!changed.length) throw new PairError(409, "already_handled", "That request was already handled.");
  return { ok: true };
}

/**
 * Voluntary disconnection. Frees both accounts (the pair_members rows are the
 * slot), retires the link's shared details, and drops the friendship so private
 * media stops resolving. Personal data is untouched.
 */
export async function endPair(
  sql: Sql,
  me: string,
  reason = "voluntary",
): Promise<{ ok: true; policy: string }> {
  return withTransaction(sql, async (tx) => {
    const rows = await tx<{ id: number; other: string }>`
      select l.id,
        case when l.requester_id = ${me} then l.partner_id else l.requester_id end as other
      from partner_links l
      join pair_members pm on pm.link_id = l.id and pm.user_id = ${me}
      where l.status = 'active'
      limit 1
      for update
    `;
    const link = rows[0];
    if (!link) throw new PairError(404, "not_found", "You are not connected to anyone.");
    const message = `${await displayName(tx, me)} disconnected. Your own photos and messages are still yours.`;
    if (!tx.batch) throw new Error("Atomic pairing revocation requires database batch support.");
    // Keep the link active until the final statement so a concurrent D1
    // revocation that already won makes every statement in this batch a no-op.
    const results = await tx.batch([
      {
        text: `delete from pair_members where link_id = $1
          and exists (select 1 from partner_links where id = $1 and status = 'active')`,
        params: [link.id],
      },
      {
        text: `delete from friendships
          where ((user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1))
            and exists (select 1 from partner_links where id = $3 and status = 'active')`,
        params: [me, link.other, link.id],
      },
      {
        text: `delete from pair_invites where user_id in ($1, $2) and used_at is null
          and exists (select 1 from partner_links where id = $3 and status = 'active')`,
        params: [me, link.other, link.id],
      },
      {
        text: `insert into notifications (user_id, kind, title, body, href)
          select $1, 'pair', 'Your connection ended', $2, 'pair'
          where exists (select 1 from partner_links where id = $3 and status = 'active')`,
        params: [link.other, message, link.id],
      },
      {
        text: `update partner_links set status = 'ended', ended_at = now(), ended_by = $1,
            end_reason = $2, relationship_name = ''
          where id = $3 and status = 'active' returning id`,
        params: [me, text(reason, 40), link.id],
      },
    ]);
    if (!results.at(-1)?.length) {
      throw new PairError(404, "not_found", "You are not connected to anyone.");
    }
    return { ok: true, policy: POLICY };
  });
}

/** Rename the relationship, or the pet name I use for my partner. */
export async function updatePair(
  sql: Sql,
  me: string,
  input: { relationshipName?: string; nickname?: string; startedOn?: string },
): Promise<PairState> {
  const rows = await sql<{ id: number }>`
    select link_id as id from pair_members where user_id = ${me}
  `;
  const linkId = num(rows[0]?.id);
  if (!linkId) throw new PairError(404, "not_found", "You are not connected to anyone.");

  if (input.relationshipName !== undefined) {
    await sql`
      update partner_links set relationship_name = ${text(input.relationshipName, 60)}
      where id = ${linkId}
    `;
  }
  if (input.nickname !== undefined) {
    await sql`
      update pair_members set nickname = ${text(input.nickname, 40)}
      where user_id = ${me} and link_id = ${linkId}
    `;
  }
  if (input.startedOn !== undefined) {
    const raw = text(input.startedOn, 10);
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00Z`) : null;
    if (!parsed || !Number.isFinite(parsed.getTime())) {
      throw new PairError(400, "invalid", "Use a date like 2024-02-14.");
    }
    const today = new Date().toISOString().slice(0, 10);
    if (raw > today) {
      throw new PairError(400, "invalid", "That date is in the future.");
    }
    await sql`update partner_links set started_on = ${raw} where id = ${linkId}`;
  }
  return pairState(sql, me);
}

/** The caller's active partner id, or null. Used for relationship-scoped reads. */
export async function partnerIdOf(sql: Sql, me: string): Promise<string | null> {
  const rows = await sql<{ other: string }>`
    select case when requester_id = ${me} then partner_id else requester_id end as other
    from partner_links
    where status = 'active' and (requester_id = ${me} or partner_id = ${me})
    limit 1
  `;
  return rows[0]?.other ?? null;
}
