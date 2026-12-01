/**
 * Emigo 3.0 — the shared dashboard (ported from the Twofold dashboard).
 *
 * This module is the single source of truth for both transports: the web server
 * functions in `./together.ts` and the REST routes in `/api/v1/together/*`.
 *
 * Security model:
 *   • every read and write first resolves the caller's *active* pairing through
 *     `activePairFor()` — a `partner_links` row with `status = 'active'` that
 *     has exactly two `pair_members` rows, one of them the caller;
 *   • every statement is then scoped by that `link_id`, never by a user id or a
 *     friend id supplied by the client;
 *   • migration 0006 repeats the same membership + active check in a database
 *     trigger, so a stale session or a future caller cannot write for a former
 *     partner, a third participant or an unrelated account.
 */
import type { Sql } from "@/lib/db";
import { iso, num, text } from "./shared.server";
import type {
  MoodId,
  TogetherDate,
  TogetherMemory,
  TogetherState,
  TogetherTask,
} from "./types";

export class TogetherError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "TogetherError";
  }
}

import { MOODS, MOOD_LABELS, PROMPTS } from "./moods";

export { MOODS, MOOD_LABELS, PROMPTS };

const DAY_MS = 86_400_000;
const MAX_OPEN_TASKS = 24;

export type ActivePair = {
  linkId: number;
  partnerId: string;
  requesterId: string;
  startedOn: string | null;
  daysTogether: number | null;
  nextMeetingAt: string | null;
  nextMeetingTitle: string;
  occasionAt: string | null;
  occasionTitle: string;
};

/* ── pure helpers (unit tested) ──────────────────────────────────────────── */

/** UTC calendar day as `YYYY-MM-DD`. */
export function dayKey(value: Date | string | unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/** Whole days from today to `target` (negative once it is in the past). */
export function daysUntil(target: string | null, today = new Date()): number | null {
  if (!target) return null;
  const end = Date.parse(`${target.slice(0, 10)}T00:00:00Z`);
  const start = Date.parse(`${dayKey(today)}T00:00:00Z`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return null;
  return Math.round((end - start) / DAY_MS);
}

/** Days since the pairing started (0 on the first day). */
export function daysSince(startedOn: string | null, today = new Date()): number | null {
  if (!startedOn) return null;
  const start = Date.parse(`${startedOn.slice(0, 10)}T00:00:00Z`);
  const now = Date.parse(`${dayKey(today)}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((now - start) / DAY_MS));
}

/**
 * The daily question is a pure function of the pairing and the day, so both
 * people always see the same prompt and answers stay attached to it.
 */
export function promptFor(linkId: number, day: string): string {
  const digits = day.replace(/\D/g, "");
  const seed = (Number(digits.slice(-4)) || 0) + linkId * 7;
  return PROMPTS[seed % PROMPTS.length] ?? PROMPTS[0]!;
}

/** Consecutive days (ending today or yesterday) where both people checked in. */
export function checkInStreak(bothDays: string[], today = new Date()): number {
  const set = new Set(bothDays);
  const todayKey = dayKey(today);
  let cursor = new Date(`${todayKey}T00:00:00Z`);
  if (!set.has(todayKey)) {
    cursor = new Date(cursor.getTime() - DAY_MS);
    if (!set.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(dayKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  return streak;
}

/** The next anniversary of the day the pairing started. */
export function nextAnniversary(startedOn: string | null, today = new Date()): string | null {
  if (!startedOn) return null;
  const [year, month, day] = startedOn.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  const now = new Date(dayKey(today) + "T00:00:00Z");
  let candidate = Date.UTC(now.getUTCFullYear(), month - 1, day);
  if (candidate < now.getTime()) candidate = Date.UTC(now.getUTCFullYear() + 1, month - 1, day);
  return new Date(candidate).toISOString();
}

export function asMood(value: unknown): MoodId | null {
  return MOODS.includes(value as MoodId) ? (value as MoodId) : null;
}

/* ── pair resolution ─────────────────────────────────────────────────────── */

/**
 * The caller's verified pairing. Requires an active link, two memberships, and
 * (belt and braces) that the caller really is one of the two sides.
 */
export async function activePairFor(sql: Sql, me: string): Promise<ActivePair> {
  const rows = await sql<{
    id: number;
    requester_id: string;
    partner_id: string;
    started_on: unknown;
    next_meeting_at: unknown;
    next_meeting_title: string;
    occasion_at: unknown;
    occasion_title: string;
    members: number;
  }>`
    select l.id, l.requester_id, l.partner_id, l.started_on,
           l.next_meeting_at, l.next_meeting_title,
           l.occasion_at, l.occasion_title,
           (select count(*) from pair_members m2 where m2.link_id = l.id) as members
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = ${me}
    where l.status = 'active'
    limit 1
  `;
  const link = rows[0];
  if (!link || num(link.members) !== 2) {
    throw new TogetherError(409, "not_paired", "Connect with your person to open your shared space.");
  }
  if (link.requester_id !== me && link.partner_id !== me) {
    throw new TogetherError(403, "forbidden", "You are not part of this pairing.");
  }
  const requesterId = link.requester_id;
  const partnerId = requesterId === me ? link.partner_id : link.requester_id;
  const startedOn = link.started_on ? String(link.started_on).slice(0, 10) : null;
  return {
    linkId: num(link.id),
    partnerId,
    requesterId,
    startedOn,
    daysTogether: daysSince(startedOn),
    nextMeetingAt: link.next_meeting_at ? iso(link.next_meeting_at) : null,
    nextMeetingTitle: link.next_meeting_title ?? "",
    occasionAt: link.occasion_at ? iso(link.occasion_at) : null,
    occasionTitle: link.occasion_title ?? "",
  };
}

/* ── reads ───────────────────────────────────────────────────────────────── */

type CheckInRow = {
  user_id: string;
  day: string;
  mood: string;
  note: string;
  updated_at: unknown;
};

function dateField(
  at: string | null,
  title: string,
  fallbackToday = new Date(),
): TogetherDate | null {
  if (!at) return null;
  const days = daysUntil(at, fallbackToday);
  if (days == null) return null;
  return { at, title, days };
}

export async function loadTogether(sql: Sql, me: string): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const today = dayKey(new Date());

  const profiles = await sql<{
    user_id: string;
    display_name: string;
    username: string;
    avatar_data: string | null;
  }>`
    select user_id, display_name, username, avatar_data
    from profiles
    where user_id in (${me}, ${pair.partnerId})
  `;
  const profileOf = (id: string) => profiles.find((row) => row.user_id === id) ?? null;
  const partnerProfile = profileOf(pair.partnerId);
  if (!partnerProfile) {
    throw new TogetherError(404, "not_found", "Your person's profile is no longer available.");
  }

  const recentCheckIns = await sql<CheckInRow>`
    select user_id, day::text as day, mood, note, updated_at
    from together_checkins
    where link_id = ${pair.linkId} and day >= current_date - 2
    order by day desc, updated_at desc
  `;
  const mineCheckIn = recentCheckIns.find((row) => row.user_id === me) ?? null;
  const theirCheckIn = recentCheckIns.find((row) => row.user_id === pair.partnerId) ?? null;

  const bothDays = await sql<{ day: string }>`
    select day::text as day from together_checkins
    where link_id = ${pair.linkId} and day >= current_date - 400
    group by day
    having count(distinct user_id) = 2
    order by day desc
  `;

  const tasks = await sql<{
    id: number;
    title: string;
    user_id: string;
    done_at: unknown;
  }>`
    select id, title, user_id, done_at
    from together_tasks
    where link_id = ${pair.linkId}
    order by (done_at is not null), created_at desc
    limit 60
  `;

  const answers = await sql<{ user_id: string; answer: string }>`
    select user_id, answer from together_answers
    where link_id = ${pair.linkId} and day = ${today}
  `;

  const memories = await sql<{
    id: number;
    caption: string;
    thumb_data: string | null;
    created_at: unknown;
  }>`
    select m.id, m.caption, m.thumb_data, m.created_at
    from moments m
    join moment_recipients r on r.moment_id = m.id
    where m.deleted_at is null
      and m.created_at >= now() - interval '120 days'
      and ((m.author_id = ${me} and r.user_id = ${pair.partnerId})
        or (m.author_id = ${pair.partnerId} and r.user_id = ${me}))
    order by m.created_at desc
    limit 8
  `;

  const unread = await sql<{ count: number }>`
    select count(*) as count from messages
    where recipient_id = ${me} and sender_id = ${pair.partnerId} and read_at is null
  `;

  const checkInView = (row: CheckInRow | null) => {
    const mood = asMood(row?.mood);
    if (!row || !mood) return null;
    return { mood, note: row.note ?? "", day: row.day, at: iso(row.updated_at) };
  };

  const occasionAt = pair.occasionAt ?? nextAnniversary(pair.startedOn);

  return {
    partner: {
      userId: partnerProfile.user_id,
      displayName: partnerProfile.display_name,
      username: partnerProfile.username,
      avatarData: partnerProfile.avatar_data,
      mood: asMood(theirCheckIn?.mood),
      moodNote: theirCheckIn?.note ?? "",
      lastCheckInAt: theirCheckIn ? iso(theirCheckIn.updated_at) : null,
    },
    startedOn: pair.startedOn,
    daysTogether: pair.daysTogether,
    checkIn: {
      mine: checkInView(mineCheckIn),
      theirs: checkInView(theirCheckIn),
      streak: checkInStreak(bothDays.map((row) => row.day)),
      checkedInToday: mineCheckIn?.day === today,
    },
    nextMeeting: dateField(pair.nextMeetingAt, pair.nextMeetingTitle || "Next reunion"),
    occasion: dateField(
      occasionAt,
      pair.occasionTitle || (pair.occasionAt ? "Special occasion" : "Our anniversary"),
    ),
    tasks: tasks.map(
      (row): TogetherTask => ({
        id: num(row.id),
        title: row.title,
        done: Boolean(row.done_at),
        doneAt: row.done_at ? iso(row.done_at) : null,
        mine: row.user_id === me,
      }),
    ),
    question: (() => {
      const mine = answers.find((row) => row.user_id === me)?.answer ?? null;
      const theirs = answers.find((row) => row.user_id === pair.partnerId)?.answer ?? null;
      return {
        day: today,
        prompt: promptFor(pair.linkId, today),
        mine,
        theirs: mine === null ? null : theirs,
      };
    })(),
    memories: memories.map(
      (row): TogetherMemory => ({
        id: num(row.id),
        caption: row.caption,
        thumb: row.thumb_data,
        createdAt: iso(row.created_at),
      }),
    ),
    unreadMessages: num(unread[0]?.count),
  };
}

/* ── writes ──────────────────────────────────────────────────────────────── */

export async function saveCheckIn(
  sql: Sql,
  me: string,
  input: { mood?: unknown; note?: unknown },
): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const mood = asMood(input?.mood);
  if (!mood) throw new TogetherError(400, "invalid", "Pick how today feels.");
  const note = text(input?.note, 140);
  const today = dayKey(new Date());
  await sql`
    insert into together_checkins (link_id, user_id, day, mood, note)
    values (${pair.linkId}, ${me}, ${today}, ${mood}, ${note})
    on conflict (link_id, user_id, day) do update
      set mood = excluded.mood, note = excluded.note, updated_at = now()
  `;
  return loadTogether(sql, me);
}

export async function addTask(
  sql: Sql,
  me: string,
  input: { title?: unknown },
): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const title = text(input?.title, 80);
  if (title.length < 2) throw new TogetherError(400, "invalid", "Give the to-do a name.");
  const open = await sql<{ count: number }>`
    select count(*) as count from together_tasks
    where link_id = ${pair.linkId} and done_at is null
  `;
  if (num(open[0]?.count) >= MAX_OPEN_TASKS) {
    throw new TogetherError(409, "too_many", "Finish a few of these before adding more.");
  }
  await sql`
    insert into together_tasks (link_id, user_id, title)
    values (${pair.linkId}, ${me}, ${title})
  `;
  return loadTogether(sql, me);
}

export async function setTaskDone(
  sql: Sql,
  me: string,
  taskId: number,
  done: boolean,
): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const rows = await sql<{ id: number }>`
    update together_tasks
    set done_at = case when ${done} then now() else null end,
        done_by = case when ${done} then ${me} else null end
    where id = ${taskId} and link_id = ${pair.linkId}
    returning id
  `;
  if (!rows[0]) throw new TogetherError(404, "not_found", "That to-do is gone.");
  return loadTogether(sql, me);
}

export async function removeTask(sql: Sql, me: string, taskId: number): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const rows = await sql<{ id: number }>`
    delete from together_tasks
    where id = ${taskId} and link_id = ${pair.linkId}
    returning id
  `;
  if (!rows[0]) throw new TogetherError(404, "not_found", "That to-do is gone.");
  return loadTogether(sql, me);
}

function dateInput(value: unknown, field: string): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw new TogetherError(400, "invalid", `Use a date for ${field}.`);
  const at = new Date(value);
  const limit = Date.now() + 3 * 365 * DAY_MS;
  if (!Number.isFinite(at.getTime())) {
    throw new TogetherError(400, "invalid", `Use a date for ${field}.`);
  }
  if (at.getTime() > limit) {
    throw new TogetherError(400, "invalid", "Pick something within the next three years.");
  }
  return at.toISOString();
}

export async function saveDates(
  sql: Sql,
  me: string,
  input: {
    meetingAt?: unknown;
    meetingTitle?: unknown;
    occasionAt?: unknown;
    occasionTitle?: unknown;
  },
): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const meetingAt = dateInput(input?.meetingAt, "the reunion");
  const occasionAt = dateInput(input?.occasionAt, "the occasion");
  const meetingTitle = text(input?.meetingTitle, 60);
  const occasionTitle = text(input?.occasionTitle, 60);
  await sql`
    update partner_links
    set next_meeting_at = ${meetingAt},
        next_meeting_title = ${meetingTitle},
        occasion_at = ${occasionAt},
        occasion_title = ${occasionTitle}
    where id = ${pair.linkId} and status = 'active'
  `;
  return loadTogether(sql, me);
}

export async function answerQuestion(
  sql: Sql,
  me: string,
  input: { answer?: unknown },
): Promise<TogetherState> {
  const pair = await activePairFor(sql, me);
  const answer = text(input?.answer, 280);
  if (answer.length < 1) throw new TogetherError(400, "invalid", "Write a line before saving.");
  const today = dayKey(new Date());
  const prompt = promptFor(pair.linkId, today);
  await sql`
    insert into together_answers (link_id, user_id, day, prompt, answer)
    values (${pair.linkId}, ${me}, ${today}, ${prompt}, ${answer})
    on conflict (link_id, user_id, day) do update
      set answer = excluded.answer, prompt = excluded.prompt
  `;
  return loadTogether(sql, me);
}
