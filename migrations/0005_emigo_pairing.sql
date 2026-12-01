-- Emigo 2.0: the two-person connection ("Your person").
--
-- Product rule: one account can be actively paired with exactly one other
-- account. That limit is enforced by the database, not only by the API:
--   * pair_members.user_id is the primary key, so a second active pairing for
--     the same person cannot be inserted, even by two concurrent accepts;
--   * the partial unique indexes below allow at most one pending invitation in
--     each direction, so a burst of pairing requests cannot stack up.
-- Ended pairings stay in partner_links as a private history row and free the
-- slot again.

-- One row per person in an active pairing. `nickname` is *this* person's pet
-- name for their partner, so each side can choose their own.
create table if not exists pair_members (
  user_id text primary key references profiles (user_id) on delete cascade,
  link_id integer not null references partner_links (id) on delete cascade,
  nickname text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists pair_members_link_idx on pair_members (link_id);

-- Single-use, expiring pairing invitations. Codes are generated server-side and
-- are separate from the public friend invite code so revoking one cannot affect
-- the other.
create table if not exists pair_invites (
  code text primary key,
  user_id text not null references profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by text
);
create index if not exists pair_invites_user_idx on pair_invites (user_id, created_at desc);

-- Relationship-level details live on the link itself.
alter table partner_links add column if not exists relationship_name text not null default '';
alter table partner_links add column if not exists accepted_at timestamptz;
alter table partner_links add column if not exists end_reason text not null default '';

-- At most one open request per requester and one per recipient.
create unique index if not exists partner_links_pending_out_idx
  on partner_links (requester_id) where status = 'pending';
create unique index if not exists partner_links_pending_in_idx
  on partner_links (partner_id) where status = 'pending';
