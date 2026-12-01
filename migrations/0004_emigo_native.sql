-- Emigo 2.0: native clients, private media objects, emotional features, safety.

-- ── Registered native devices ────────────────────────────────────────────────
create table if not exists devices (
  id text primary key,
  user_id text not null,
  platform text not null default 'android',
  label text not null default 'Android device',
  app_version text not null default '',
  push_token text,
  push_provider text not null default 'fcm',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists devices_user_idx on devices (user_id, last_seen_at desc);

-- ── Private media objects (files live outside Postgres) ──────────────────────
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
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists media_owner_idx on media_objects (owner_id, created_at desc);

-- Link native uploads to the rows that share them.
alter table moments add column if not exists media_id text;
alter table messages add column if not exists media_id text;
-- Client-generated id gives retries an idempotency key.
alter table messages add column if not exists client_id text;
create unique index if not exists messages_client_idx
  on messages (sender_id, client_id) where client_id is not null;

-- ── Moods (voluntary, expiring emotional status) ─────────────────────────────
create table if not exists moods (
  user_id text primary key,
  mood text not null,
  note text not null default '',
  audience text not null default 'friends',
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
create table if not exists mood_history (
  id serial primary key,
  user_id text not null,
  mood text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists mood_history_user_idx on mood_history (user_id, created_at desc);

-- ── Pulses (virtual hugs, taps, hearts) ──────────────────────────────────────
create table if not exists pulses (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  kind text not null,
  note text not null default '',
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists pulses_inbox_idx on pulses (to_user_id, id desc);

-- ── Partner links (Emigo Together, mutually accepted) ────────────────────────
create table if not exists partner_links (
  id serial primary key,
  requester_id text not null,
  partner_id text not null,
  status text not null default 'pending',
  started_on date,
  timezone text not null default '',
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by text
);
create unique index if not exists partner_links_pair_idx
  on partner_links (least(requester_id, partner_id), greatest(requester_id, partner_id))
  where status in ('pending', 'active');

-- ── Private circles (friends / family groups) ────────────────────────────────
create table if not exists circles (
  id serial primary key,
  owner_id text not null,
  name text not null,
  kind text not null default 'friends',
  created_at timestamptz not null default now()
);
create table if not exists circle_members (
  circle_id integer not null references circles (id) on delete cascade,
  user_id text not null,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

-- ── Love notes and scheduled letters (time capsules) ─────────────────────────
create table if not exists love_notes (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  body text not null default '',
  background text not null default 'ember',
  media_id text,
  favorite boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists love_notes_inbox_idx on love_notes (to_user_id, id desc);

create table if not exists time_capsules (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  kind text not null default 'letter',
  body text not null default '',
  media_id text,
  deliver_at timestamptz not null,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists capsules_due_idx on time_capsules (deliver_at)
  where delivered_at is null and cancelled_at is null;

create table if not exists countdowns (
  id serial primary key,
  owner_id text not null,
  shared_with text,
  title text not null,
  emoji text not null default '✨',
  target_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists countdowns_owner_idx on countdowns (owner_id, target_at);

-- ── Idempotency for retryable API writes ─────────────────────────────────────
create table if not exists api_idempotency (
  user_id text not null,
  idem_key text not null,
  route text not null,
  status integer not null default 200,
  response text not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, idem_key)
);

-- ── Security audit trail (no message contents, ever) ─────────────────────────
create table if not exists security_events (
  id serial primary key,
  user_id text,
  kind text not null,
  detail text not null default '',
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists security_events_user_idx on security_events (user_id, created_at desc);
