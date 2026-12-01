-- Emigo 3.0 — Cloudflare D1 (SQLite) schema.
--
-- This is the SQLite translation of every applied Postgres migration:
--   0001_auth, 0002_emigo, 0003_emigo_polls, 0004_emigo_native,
--   0005_emigo_pairing, 0006_emigo_together.
--
-- Dialect notes (each one preserves a Postgres guarantee):
--   * `serial` / `bigserial` -> `integer primary key autoincrement`
--   * `timestamptz`          -> `text`, always ISO-8601 UTC
--                               (`2026-12-01T10:00:00.000Z`), so string order is
--                               time order and JS `Date.parse` is unambiguous
--   * `now()`                -> `strftime('%Y-%m-%dT%H:%M:%fZ','now')` (same format)
--   * `date`                 -> `text` `YYYY-MM-DD`
--   * `boolean`              -> `integer` 0/1 with the same defaults
--   * plpgsql trigger        -> SQLite `raise(abort, …)` trigger, same rule
--
-- Applied with `wrangler d1 migrations apply emigo-staging --remote`
-- (local: `--local`). Wrangler records applied files in `d1_migrations`; never
-- edit this file once it has been applied — add `0002_*.sql` instead.

-- ── Better Auth identity tables (columns stay camelCase + quoted) ────────────
create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" integer not null default 0,
  "image" text,
  "createdAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updatedAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" text not null,
  "token" text not null unique,
  "createdAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updatedAt" text not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" text,
  "refreshTokenExpiresAt" text,
  "scope" text,
  "password" text,
  "createdAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updatedAt" text not null
);

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" text not null,
  "createdAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updatedAt" text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- ── Profiles, friendship, moments, chat ────────────────────────────────────
create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  username text not null,
  bio text not null default '',
  avatar_data text,
  invite_code text not null,
  discoverable integer not null default 1,
  requests_mode text not null default 'everyone',
  needs_setup integer not null default 1,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create unique index if not exists profiles_username_idx on profiles (lower(username));
create unique index if not exists profiles_invite_idx on profiles (invite_code);

create table if not exists user_settings (
  user_id text primary key references profiles (user_id) on delete cascade,
  notifications integer not null default 1,
  theme text not null default 'ember'
);

create table if not exists friend_requests (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  status text not null default 'pending',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (from_user_id, to_user_id)
);

create table if not exists friendships (
  user_id text not null,
  friend_id text not null,
  favorite integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (user_id, friend_id)
);

create table if not exists blocks (
  user_id text not null,
  blocked_id text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (user_id, blocked_id)
);

create table if not exists moments (
  id integer primary key autoincrement,
  author_id text not null,
  image_data text not null,
  thumb_data text not null,
  caption text not null default '',
  kind text not null default 'photo',
  together_id integer,
  media_id text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at text
);
create index if not exists moments_author_idx on moments (author_id, created_at desc);

create table if not exists moment_recipients (
  moment_id integer not null references moments (id) on delete cascade,
  user_id text not null,
  primary key (moment_id, user_id)
);
create index if not exists moment_recipients_user_idx on moment_recipients (user_id);

create table if not exists moment_reactions (
  moment_id integer not null references moments (id) on delete cascade,
  user_id text not null,
  reaction text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (moment_id, user_id)
);

create table if not exists moment_reads (
  user_id text not null,
  moment_id integer not null references moments (id) on delete cascade,
  primary key (user_id, moment_id)
);

create table if not exists saved_memories (
  id integer primary key autoincrement,
  user_id text not null,
  image_data text not null,
  thumb_data text not null,
  caption text not null default '',
  source_moment_id integer,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists memories_user_idx on saved_memories (user_id, created_at desc);

create table if not exists messages (
  id integer primary key autoincrement,
  sender_id text not null,
  recipient_id text not null,
  body text not null default '',
  image_data text,
  reply_to integer,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at text,
  media_id text,
  client_id text
);
create index if not exists messages_pair_idx on messages (sender_id, recipient_id, id desc);
create unique index if not exists messages_client_idx
  on messages (sender_id, client_id) where client_id is not null;

create table if not exists typing (
  user_id text not null,
  peer_id text not null,
  at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (user_id, peer_id)
);

create table if not exists photo_requests (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  prompt text not null,
  status text not null default 'pending',
  moment_id integer,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at text not null
);

create table if not exists pings (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  message text not null,
  seen integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table if not exists polls (
  id integer primary key autoincrement,
  author_id text not null,
  recipient_id text not null,
  prompt text not null,
  option_a text not null,
  option_b text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at text not null,
  image_a text,
  image_b text
);

create table if not exists poll_responses (
  poll_id integer not null references polls (id) on delete cascade,
  user_id text not null,
  choice text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (poll_id, user_id)
);

create table if not exists together_moments (
  id integer primary key autoincrement,
  initiator_id text not null,
  partner_id text not null,
  prompt text not null default '',
  image_a text,
  image_b text,
  status text not null default 'pending',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at text not null
);

create table if not exists widget_slots (
  id integer primary key autoincrement,
  user_id text not null,
  label text not null default 'Latest',
  mode text not null default 'any',
  friend_id text,
  favorites_only integer not null default 0,
  fit text not null default 'fill',
  show_name integer not null default 1,
  show_time integer not null default 1,
  size text not null default 'medium'
);

create table if not exists widget_devices (
  id text primary key,
  user_id text not null,
  label text not null default 'This browser',
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table if not exists notifications (
  id integer primary key autoincrement,
  user_id text not null,
  kind text not null,
  title text not null,
  body text not null default '',
  href text not null default '/',
  read integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists feedback (
  id integer primary key autoincrement,
  user_id text not null,
  message text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table if not exists reports (
  id integer primary key autoincrement,
  reporter_id text not null,
  target_id text not null,
  reason text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- ── Native devices, private media, moods, pulses ───────────────────────────
create table if not exists devices (
  id text primary key,
  user_id text not null,
  platform text not null default 'android',
  label text not null default 'Android device',
  app_version text not null default '',
  push_token text,
  push_provider text not null default 'fcm',
  last_seen_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  revoked_at text
);
create index if not exists devices_user_idx on devices (user_id, last_seen_at desc);

create table if not exists media_objects (
  id text primary key,
  owner_id text not null,
  kind text not null default 'image',
  mime text not null default 'image/jpeg',
  byte_size integer not null default 0,
  storage text not null default 'local',
  storage_key text not null,
  width integer,
  height integer,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at text
);
create index if not exists media_owner_idx on media_objects (owner_id, created_at desc);

create table if not exists moods (
  user_id text primary key,
  mood text not null,
  note text not null default '',
  audience text not null default 'friends',
  expires_at text,
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

create table if not exists mood_history (
  id integer primary key autoincrement,
  user_id text not null,
  mood text not null,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists mood_history_user_idx on mood_history (user_id, created_at desc);

create table if not exists pulses (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  kind text not null,
  note text not null default '',
  seen_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists pulses_inbox_idx on pulses (to_user_id, id desc);

-- ── The two-person pairing ─────────────────────────────────────────────────
-- Product rule: one account is actively paired with exactly one other account.
-- Enforced here, not only in the API:
--   * `pair_members.user_id` is the primary key, so a second active pairing for
--     the same person cannot be inserted even by two concurrent accepts;
--   * partial unique indexes allow at most one pending invitation each way;
--   * `partner_links_pair_idx` keeps one open link per unordered pair.
create table if not exists partner_links (
  id integer primary key autoincrement,
  requester_id text not null,
  partner_id text not null,
  status text not null default 'pending',
  started_on text,
  timezone text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ended_at text,
  ended_by text,
  relationship_name text not null default '',
  accepted_at text,
  end_reason text not null default '',
  next_meeting_at text,
  next_meeting_title text not null default '',
  occasion_at text,
  occasion_title text not null default ''
);
create unique index if not exists partner_links_pair_idx
  on partner_links (min(requester_id, partner_id), max(requester_id, partner_id))
  where status in ('pending', 'active');
create unique index if not exists partner_links_pending_out_idx
  on partner_links (requester_id) where status = 'pending';
create unique index if not exists partner_links_pending_in_idx
  on partner_links (partner_id) where status = 'pending';

create table if not exists pair_members (
  user_id text primary key references profiles (user_id) on delete cascade,
  link_id integer not null references partner_links (id) on delete cascade,
  nickname text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists pair_members_link_idx on pair_members (link_id);

create table if not exists pair_invites (
  code text primary key,
  user_id text not null references profiles (user_id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at text not null,
  used_at text,
  used_by text
);
create index if not exists pair_invites_user_idx on pair_invites (user_id, created_at desc);

-- ── Private circles ────────────────────────────────────────────────────────
create table if not exists circles (
  id integer primary key autoincrement,
  owner_id text not null,
  name text not null,
  kind text not null default 'friends',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create table if not exists circle_members (
  circle_id integer not null references circles (id) on delete cascade,
  user_id text not null,
  role text not null default 'member',
  joined_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (circle_id, user_id)
);

-- ── Love notes, time capsules, countdowns ──────────────────────────────────
create table if not exists love_notes (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  body text not null default '',
  background text not null default 'ember',
  media_id text,
  favorite integer not null default 0,
  read_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists love_notes_inbox_idx on love_notes (to_user_id, id desc);

create table if not exists time_capsules (
  id integer primary key autoincrement,
  from_user_id text not null,
  to_user_id text not null,
  kind text not null default 'letter',
  body text not null default '',
  media_id text,
  deliver_at text not null,
  delivered_at text,
  cancelled_at text,
  attempts integer not null default 0,
  last_error text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists capsules_due_idx on time_capsules (deliver_at)
  where delivered_at is null and cancelled_at is null;

create table if not exists countdowns (
  id integer primary key autoincrement,
  owner_id text not null,
  shared_with text,
  title text not null,
  emoji text not null default '✨',
  target_at text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists countdowns_owner_idx on countdowns (owner_id, target_at);

-- ── Idempotency + audit ────────────────────────────────────────────────────
create table if not exists api_idempotency (
  user_id text not null,
  idem_key text not null,
  route text not null,
  status integer not null default 200,
  response text not null default '{}',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  primary key (user_id, idem_key)
);

create table if not exists security_events (
  id integer primary key autoincrement,
  user_id text,
  kind text not null,
  detail text not null default '',
  ip_hash text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists security_events_user_idx on security_events (user_id, created_at desc);

-- ── Together dashboard, scoped to one active pairing ───────────────────────
create table if not exists together_checkins (
  id integer primary key autoincrement,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  day text not null,
  mood text not null,
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (link_id, user_id, day)
);
create index if not exists together_checkins_link_day_idx
  on together_checkins (link_id, day desc);

create table if not exists together_tasks (
  id integer primary key autoincrement,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  title text not null,
  done_at text,
  done_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index if not exists together_tasks_link_idx
  on together_tasks (link_id, created_at desc);

create table if not exists together_answers (
  id integer primary key autoincrement,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  day text not null,
  prompt text not null,
  answer text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (link_id, user_id, day)
);
create index if not exists together_answers_link_day_idx
  on together_answers (link_id, day desc);

-- The integrity guard: a shared row is only writable inside an active,
-- mutually accepted pairing, by a verified member of it. Same rule as the
-- Postgres plpgsql trigger in 0006_emigo_together.sql.
create trigger if not exists together_checkins_guard_ins
before insert on together_checkins
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

create trigger if not exists together_checkins_guard_upd
before update on together_checkins
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

create trigger if not exists together_tasks_guard_ins
before insert on together_tasks
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

create trigger if not exists together_tasks_guard_upd
before update on together_tasks
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

create trigger if not exists together_answers_guard_ins
before insert on together_answers
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

create trigger if not exists together_answers_guard_upd
before update on together_answers
begin
  select raise(abort, 'together_link_inactive')
  where not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  );
end;

-- Accepting must be a compare-and-set: turning a link active only if it is still
-- pending. SQLite has no `for update`, so the guard is a trigger that aborts the
-- statement (and with it the whole D1 batch) when the precondition no longer
-- holds — the equivalent of the locked read the Postgres path takes.
create trigger if not exists partner_links_accept_guard
before update on partner_links
when new.status = 'active' and old.status not in ('pending', 'active')
begin
  select raise(abort, 'pair_not_pending');
end;
