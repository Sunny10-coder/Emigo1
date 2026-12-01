-- Emigo Together: the two-person dashboard's own signals.
-- Partner links, moods, pulses and countdowns already exist (0002/0004).

-- ── Shared to-dos ────────────────────────────────────────────────────────────
create table if not exists together_tasks (
  id serial primary key,
  owner_id text not null,
  partner_id text not null,
  title text not null,
  done_at timestamptz,
  done_by text,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists together_tasks_pair_idx
  on together_tasks (owner_id, partner_id, created_at desc);

-- ── Daily check-ins (voluntary, visible to the partner) ──────────────────────
create table if not exists check_ins (
  user_id text not null,
  day date not null,
  mood text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists check_ins_day_idx on check_ins (day desc);

-- ── Shared dates that belong to the pair, not to one phone ───────────────────
alter table partner_links add column if not exists next_meeting_at timestamptz;
alter table partner_links add column if not exists next_meeting_title text not null default 'Next reunion';
alter table partner_links add column if not exists occasion_at timestamptz;
alter table partner_links add column if not exists occasion_title text not null default '';

-- The private world opens on warm paper: new accounts start on the light theme.
alter table user_settings alter column theme set default 'light';
