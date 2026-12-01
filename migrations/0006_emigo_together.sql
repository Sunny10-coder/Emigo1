-- Emigo 3.0: shared dashboard signals, ported from the Twofold dashboard.
--
-- Every table below belongs to ONE active pairing (`partner_links.id`), never to
-- a friendship or to a user id typed by the client. The guard trigger at the
-- bottom refuses any row whose link is not active or whose author is not a
-- verified `pair_members` entry for that link, so a former partner, an unrelated
-- account or a third participant cannot write (or keep writing) shared content
-- even if an API check is ever missed.

-- ── Relationship dates ──────────────────────────────────────────────────────
alter table partner_links add column if not exists next_meeting_at timestamptz;
alter table partner_links add column if not exists next_meeting_title text not null default '';
alter table partner_links add column if not exists occasion_at timestamptz;
alter table partner_links add column if not exists occasion_title text not null default '';

-- ── Daily check-ins (one per person per day, per pairing) ───────────────────
create table if not exists together_checkins (
  id bigserial primary key,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  day date not null,
  mood text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (link_id, user_id, day)
);
create index if not exists together_checkins_link_day_idx
  on together_checkins (link_id, day desc);

-- ── Shared to-dos ───────────────────────────────────────────────────────────
create table if not exists together_tasks (
  id bigserial primary key,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  title text not null,
  done_at timestamptz,
  done_by text,
  created_at timestamptz not null default now()
);
create index if not exists together_tasks_link_idx
  on together_tasks (link_id, created_at desc);

-- ── The daily question, answered once per person per day ────────────────────
create table if not exists together_answers (
  id bigserial primary key,
  link_id integer not null references partner_links (id) on delete cascade,
  user_id text not null references profiles (user_id) on delete cascade,
  day date not null,
  prompt text not null,
  answer text not null,
  created_at timestamptz not null default now(),
  unique (link_id, user_id, day)
);
create index if not exists together_answers_link_day_idx
  on together_answers (link_id, day desc);

-- ── Integrity guard ─────────────────────────────────────────────────────────
-- `new.user_id` is the author on all three tables. A row is only allowed when
-- the pairing is still active AND the author is a member of that exact pairing.
create or replace function emigo_together_guard() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1
    from partner_links l
    join pair_members pm on pm.link_id = l.id and pm.user_id = new.user_id
    where l.id = new.link_id and l.status = 'active'
  ) then
    raise exception 'together_link_inactive'
      using errcode = '42501',
            hint = 'Shared content is only writable inside an active, mutually accepted pairing.';
  end if;
  return new;
end;
$$;

drop trigger if exists together_checkins_guard on together_checkins;
create trigger together_checkins_guard
  before insert or update on together_checkins
  for each row execute function emigo_together_guard();

drop trigger if exists together_tasks_guard on together_tasks;
create trigger together_tasks_guard
  before insert or update on together_tasks
  for each row execute function emigo_together_guard();

drop trigger if exists together_answers_guard on together_answers;
create trigger together_answers_guard
  before insert or update on together_answers
  for each row execute function emigo_together_guard();
