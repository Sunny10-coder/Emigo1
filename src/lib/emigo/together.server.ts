import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { assertFriends, displayName, iso, num, notify, text } from "./shared.server";
import type {
  MoodId,
  TogetherCandidate,
  TogetherData,
  TogetherTask,
} from "./types";

const MOODS: MoodId[] = ["radiant", "good", "steady", "tired", "low"];
const MAX_TASKS = 24;

const PROMPTS = [
  "What made you smile today?",
  "Where would we go tomorrow if distance didn't exist?",
  "One small thing you'd have liked to share today.",
  "A song that felt like us this week.",
  "What are you looking forward to this month?",
  "Something you're carrying that I could help with.",
  "Describe our next reunion in one sentence.",
  "A memory of us you replayed today.",
  "What do you need a little more of from me lately?",
  "The best part of your morning.",
  "Something new you noticed about yourself.",
  "A tiny plan for our next call.",
  "What would make this week gentler for you?",
  "A photo you'd send me right now, described in words.",
];

const DAY_MS = 86_400_000;

function dayNumber(value: unknown): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(date.getTime())) return null;
  return Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / DAY_MS,
  );
}

function daysUntil(targetIso: string | null): number | null {
  const target = dayNumber(targetIso);
  const today = dayNumber(new Date());
  if (target == null || today == null) return null;
  return target - today;
}

function startOfDayIso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function nextAnniversary(startedOn: unknown): string | null {
  if (!startedOn || typeof startedOn !== "string") return null;
  const [year, month, day] = startedOn.split("-").map(Number);
  if (!year || !month || !day) return null;
  const now = new Date();
  let candidate = Date.UTC(now.getUTCFullYear(), month - 1, day);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (candidate < today) candidate = Date.UTC(now.getUTCFullYear() + 1, month - 1, day);
  return new Date(candidate).toISOString();
}

function promptForToday(): string {
  const day = dayNumber(new Date()) ?? 0;
  return PROMPTS[day % PROMPTS.length] ?? PROMPTS[0]!;
}

function asMood(value: unknown): MoodId | null {
  return MOODS.includes(value as MoodId) ? (value as MoodId) : null;
}

type LinkRow = {
  id: number;
  requester_id: string;
  partner_id: string;
  status: string;
  started_on: string | null;
  next_meeting_at: unknown;
  next_meeting_title: string | null;
  occasion_at: unknown;
  occasion_title: string | null;
  created_at: unknown;
};

async function activeLink(sql: Sql, me: string): Promise<LinkRow | null> {
  const rows = await sql<LinkRow>`
    select id, requester_id, partner_id, status, started_on,
           next_meeting_at, next_meeting_title, occasion_at, occasion_title, created_at
    from partner_links
    where (requester_id = ${me} or partner_id = ${me})
      and status in ('pending', 'active')
      and ended_at is null
    order by id desc
    limit 1
  `;
  return rows[0] ?? null;
}

function pairingOf(link: LinkRow | null, me: string) {
  if (!link) return null;
  const other = link.requester_id === me ? link.partner_id : link.requester_id;
  if (link.status === "active") return { status: "active" as const, otherId: other };
  if (link.requester_id === me) return { status: "pending_out" as const, otherId: other };
  return { status: "pending_in" as const, otherId: other };
}

async function profileOf(sql: Sql, userId: string) {
  const rows = await sql<{
    user_id: string;
    display_name: string;
    username: string;
    avatar_data: string | null;
  }>`
    select user_id, display_name, username, avatar_data from profiles where user_id = ${userId}
  `;
  return rows[0] ?? null;
}

async function tasksFor(sql: Sql, me: string, partner: string): Promise<TogetherTask[]> {
  const rows = await sql<{
    id: number;
    title: string;
    done_at: unknown;
    done_by: string | null;
    created_at: unknown;
  }>`
    select id, title, done_at, done_by, created_at
    from together_tasks
    where (owner_id = ${me} and partner_id = ${partner})
       or (owner_id = ${partner} and partner_id = ${me})
    order by (done_at is not null), created_at desc
    limit ${MAX_TASKS}
  `;
  return rows.map((row) => ({
    id: num(row.id),
    title: row.title,
    done: Boolean(row.done_at),
    doneBy: row.done_by,
    createdAt: iso(row.created_at),
  }));
}

async function checkInStreak(sql: Sql, me: string, partner: string | null): Promise<number> {
  const ids = partner ? [me, partner] : [me];
  const rows = await sql<{ day: string }>`
    select day::text as day from check_ins
    where user_id = any(${ids})
    order by day desc
    limit 60
  `;
  const days = new Set(rows.map((row) => row.day));
  let streak = 0;
  const cursor = new Date();
  for (let index = 0; index < 60; index += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (!days.has(key)) {
      if (index === 0) {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }
      break;
    }
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export const loadTogether = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<TogetherData> => {
    const sql = await getSql();
    const me = context.userId;

    const meRow = await sql<{
      display_name: string;
      username: string;
      invite_code: string;
    }>`select display_name, username, invite_code from profiles where user_id = ${me}`;
    const myProfile = meRow[0];

    const myToday = await sql<{ mood: string; note: string }>`
      select mood, note from check_ins where user_id = ${me} and day = current_date
    `;
    const myCheckIn = myToday[0];

    const link = await activeLink(sql, me);
    const pairing = pairingOf(link, me);

    const base: TogetherData = {
      partner: null,
      pairing: { status: "none", inviteCode: myProfile?.invite_code ?? "", candidates: [] },
      me: {
        mood: asMood(myCheckIn?.mood),
        moodNote: myCheckIn?.note ?? "",
        checkedInToday: Boolean(myCheckIn),
      },
      startedOn: null,
      daysTogether: null,
      nextMeeting: null,
      occasion: null,
      tasks: [],
      stats: { moments: 0, pulses7d: 0, checkInStreak: 0 },
      prompt: promptForToday(),
      partnerToday: null,
    };

    if (!link) {
      const friends = await sql<{
        user_id: string;
        display_name: string;
        username: string;
        avatar_data: string | null;
      }>`
        select p.user_id, p.display_name, p.username, p.avatar_data
        from friendships f
        join profiles p on p.user_id = f.friend_id
        where f.user_id = ${me}
        order by p.display_name
        limit 6
      `;
      const candidates: TogetherCandidate[] = friends.map((row) => ({
        userId: row.user_id,
        displayName: row.display_name,
        username: row.username,
        avatarData: row.avatar_data,
      }));
      return { ...base, pairing: { status: "none", inviteCode: myProfile?.invite_code ?? "", candidates } };
    }

    if (!pairing) return base;

    const partnerProfile = await profileOf(sql, pairing.otherId);
    if (!partnerProfile) return base;

    if (pairing.status !== "active") {
      return {
        ...base,
        pairing:
          pairing.status === "pending_out"
            ? { status: "pending_out", name: partnerProfile.display_name }
            : { status: "pending_in", name: partnerProfile.display_name, userId: partnerProfile.user_id },
      };
    }

    const partnerId = pairing.otherId;
    const startedOn = link.started_on ? String(link.started_on).slice(0, 10) : null;

    const partnerCheck = await sql<{ mood: string; note: string; day: string }>`
      select mood, note, day::text as day from check_ins
      where user_id = ${partnerId} and day >= current_date - 3
      order by day desc
      limit 1
    `;
    const partnerMood = asMood(partnerCheck[0]?.mood);
    const partnerDay = partnerCheck[0]?.day ?? null;
    const daysAgo = partnerDay ? Math.abs((dayNumber(new Date()) ?? 0) - (dayNumber(partnerDay) ?? 0)) : null;
    const lastCheckIn =
      daysAgo == null ? null : daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : "earlier";

    const unreadRows = await sql<{ count: number }>`
      select count(*) as count from messages
      where recipient_id = ${me} and sender_id = ${partnerId} and read_at is null
    `;

    const momentRows = await sql<{ count: number }>`
      select count(*) as count
      from moments m
      join moment_recipients r on r.moment_id = m.id
      where m.deleted_at is null
        and ((m.author_id = ${me} and r.user_id = ${partnerId})
          or (m.author_id = ${partnerId} and r.user_id = ${me}))
    `;
    const pulseRows = await sql<{ count: number }>`
      select count(*) as count from pulses
      where created_at > now() - interval '7 days'
        and ((from_user_id = ${me} and to_user_id = ${partnerId})
          or (from_user_id = ${partnerId} and to_user_id = ${me}))
    `;

    const nextMeetingAt = startOfDayIso(link.next_meeting_at);
    const occasionAt = startOfDayIso(link.occasion_at) ?? nextAnniversary(startedOn);
    const nextMeetingDays = daysUntil(nextMeetingAt);

    return {
      ...base,
      partner: {
        userId: partnerProfile.user_id,
        displayName: partnerProfile.display_name,
        username: partnerProfile.username,
        avatarData: partnerProfile.avatar_data,
        mood: partnerMood,
        moodNote: partnerCheck[0]?.note ?? "",
        checkedInAt: null,
        lastCheckIn,
        checkInNote: partnerCheck[0]?.note ?? "",
        unreadMessages: num(unreadRows[0]?.count),
      },
      pairing: { status: "none", inviteCode: "", candidates: [] },
      startedOn,
      daysTogether: startedOn ? Math.max(0, (daysUntil(startedOn) ?? 0) * -1) : null,
      nextMeeting:
        nextMeetingAt && nextMeetingDays != null
          ? {
              title: link.next_meeting_title || "Next reunion",
              at: nextMeetingAt,
              daysAway: nextMeetingDays,
            }
          : null,
      occasion:
        occasionAt && nextMeetingDays != null
          ? {
              title: link.occasion_title || (link.occasion_at ? "Something to celebrate" : "Your anniversary"),
              at: occasionAt,
              daysAway: daysUntil(occasionAt) ?? 0,
            }
          : null,
      tasks: await tasksFor(sql, me, partnerId),
      stats: {
        moments: num(momentRows[0]?.count),
        pulses7d: num(pulseRows[0]?.count),
        checkInStreak: await checkInStreak(sql, me, partnerId),
      },
      partnerToday:
        partnerMood && lastCheckIn === "today"
          ? { mood: partnerMood, note: partnerCheck[0]?.note ?? "" }
          : null,
    };
  });

export const saveCheckIn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { mood: string; note: string }) => ({
    mood: text(input?.mood, 20),
    note: text(input?.note, 140),
  }))
  .handler(async ({ context, data }) => {
    const mood = asMood(data.mood);
    if (!mood) throw new Error("Pick how today feels.");
    const sql = await getSql();
    const rows = await sql<{ mood: string; note: string; updated_at: unknown }>`
      insert into check_ins (user_id, day, mood, note, updated_at)
      values (${context.userId}, current_date, ${mood}, ${data.note}, now())
      on conflict (user_id, day) do update
        set mood = excluded.mood, note = excluded.note, updated_at = now()
      returning mood, note, updated_at
    `;
    const saved = rows[0];
    if (!saved) throw new Error("Your check-in didn't save. Try again.");
    // Native clients read the same daily signal from `moods`.
    await sql`
      insert into moods (user_id, mood, note, audience, expires_at, updated_at)
      values (${context.userId}, ${mood}, ${data.note}, 'partner', now() + interval '24 hours', now())
      on conflict (user_id) do update
        set mood = excluded.mood, note = excluded.note, audience = excluded.audience,
            expires_at = excluded.expires_at, updated_at = now()
    `;
    return { mood: saved.mood as MoodId, note: saved.note, at: iso(saved.updated_at) };
  });

export const pairWithFriend = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { friendId: string; accept?: boolean }) => ({
    friendId: text(input?.friendId, 80),
    accept: Boolean(input?.accept),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await assertFriends(sql, context.userId, data.friendId);
    const existing = await activeLink(sql, context.userId);
    if (existing && existing.status === "active") return { ok: true };
    if (existing && existing.status === "pending") {
      if (existing.requester_id === context.userId) return { ok: true };
      await sql`
        update partner_links set status = 'active' where id = ${existing.id}
      `;
      await notify(
        sql,
        existing.requester_id,
        "together",
        await displayName(sql, context.userId),
        "Your private world is open.",
        "home",
      );
      return { ok: true };
    }
    await sql`
      insert into partner_links (requester_id, partner_id, status)
      values (${context.userId}, ${data.friendId}, ${data.accept ? "active" : "pending"})
    `;
    await notify(
      sql,
      data.friendId,
      "together",
      await displayName(sql, context.userId),
      data.accept ? "Your private world is open." : "wants to start your private world.",
      "home",
    );
    return { ok: true };
  });

export const saveTogetherDates = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      startedOn: string;
      nextMeetingAt: string;
      nextMeetingTitle: string;
      occasionAt: string;
      occasionTitle: string;
    }) => ({
      startedOn: text(input?.startedOn, 10),
      nextMeetingAt: text(input?.nextMeetingAt, 10),
      nextMeetingTitle: text(input?.nextMeetingTitle, 40),
      occasionAt: text(input?.occasionAt, 10),
      occasionTitle: text(input?.occasionTitle, 40),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const link = await activeLink(sql, context.userId);
    if (!link || link.status !== "active") throw new Error("Connect with your person first.");
    const dateOrNull = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);
    await sql`
      update partner_links set
        started_on = ${dateOrNull(data.startedOn)},
        next_meeting_at = ${dateOrNull(data.nextMeetingAt)},
        next_meeting_title = ${data.nextMeetingTitle || "Next reunion"},
        occasion_at = ${dateOrNull(data.occasionAt)},
        occasion_title = ${data.occasionTitle}
      where id = ${link.id}
    `;
    return { ok: true };
  });

export const addTogetherTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { title: string }) => ({ title: text(input?.title, 80) }))
  .handler(async ({ context, data }) => {
    if (!data.title) throw new Error("Write what you want to do together.");
    const sql = await getSql();
    const link = await activeLink(sql, context.userId);
    if (!link || link.status !== "active") throw new Error("Connect with your person first.");
    const partnerId = link.requester_id === context.userId ? link.partner_id : link.requester_id;
    const rows = await sql<{ id: number }>`
      insert into together_tasks (owner_id, partner_id, title, created_by)
      values (${context.userId}, ${partnerId}, ${data.title}, ${context.userId})
      returning id
    `;
    return { id: num(rows[0]?.id) };
  });

export const setTogetherTaskDone = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; done: boolean }) => ({
    id: num(input?.id),
    done: Boolean(input?.done),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const link = await activeLink(sql, context.userId);
    if (!link) throw new Error("Connect with your person first.");
    const partnerId = link.requester_id === context.userId ? link.partner_id : link.requester_id;
    await sql`
      update together_tasks set
        done_at = ${data.done ? new Date().toISOString() : null},
        done_by = ${data.done ? context.userId : null}
      where id = ${data.id}
        and ((owner_id = ${context.userId} and partner_id = ${partnerId})
          or (owner_id = ${partnerId} and partner_id = ${context.userId}))
    `;
    return { ok: true };
  });
