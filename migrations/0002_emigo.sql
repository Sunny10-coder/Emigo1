-- Emigo private moments: profiles, friendships, photos, chat, widgets.

create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  username text not null,
  bio text not null default '',
  avatar_data text,
  invite_code text not null,
  discoverable boolean not null default true,
  requests_mode text not null default 'everyone',
  needs_setup boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_idx on profiles (lower(username));
create unique index if not exists profiles_invite_idx on profiles (invite_code);

create table if not exists user_settings (
  user_id text primary key references profiles (user_id) on delete cascade,
  notifications boolean not null default true,
  theme text not null default 'ember'
);

create table if not exists friend_requests (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique (from_user_id, to_user_id)
);

create table if not exists friendships (
  user_id text not null,
  friend_id text not null,
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

create table if not exists blocks (
  user_id text not null,
  blocked_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id)
);

create table if not exists moments (
  id serial primary key,
  author_id text not null,
  image_data text not null,
  thumb_data text not null,
  caption text not null default '',
  kind text not null default 'photo',
  together_id integer,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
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
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);

create table if not exists moment_reads (
  user_id text not null,
  moment_id integer not null references moments (id) on delete cascade,
  primary key (user_id, moment_id)
);

create table if not exists saved_memories (
  id serial primary key,
  user_id text not null,
  image_data text not null,
  thumb_data text not null,
  caption text not null default '',
  source_moment_id integer,
  created_at timestamptz not null default now()
);
create index if not exists memories_user_idx on saved_memories (user_id, created_at desc);

create table if not exists messages (
  id serial primary key,
  sender_id text not null,
  recipient_id text not null,
  body text not null default '',
  image_data text,
  reply_to integer,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_pair_idx on messages (sender_id, recipient_id, id desc);

create table if not exists typing (
  user_id text not null,
  peer_id text not null,
  at timestamptz not null default now(),
  primary key (user_id, peer_id)
);

create table if not exists photo_requests (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  prompt text not null,
  status text not null default 'pending',
  moment_id integer,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists pings (
  id serial primary key,
  from_user_id text not null,
  to_user_id text not null,
  message text not null,
  seen boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists polls (
  id serial primary key,
  author_id text not null,
  recipient_id text not null,
  prompt text not null,
  option_a text not null,
  option_b text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists poll_responses (
  poll_id integer not null references polls (id) on delete cascade,
  user_id text not null,
  choice text not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create table if not exists together_moments (
  id serial primary key,
  initiator_id text not null,
  partner_id text not null,
  prompt text not null default '',
  image_a text,
  image_b text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists widget_slots (
  id serial primary key,
  user_id text not null,
  label text not null default 'Latest',
  mode text not null default 'any',
  friend_id text,
  favorites_only boolean not null default false,
  fit text not null default 'fill',
  show_name boolean not null default true,
  show_time boolean not null default true,
  size text not null default 'medium'
);

create table if not exists widget_devices (
  id text primary key,
  user_id text not null,
  label text not null default 'This browser',
  updated_at timestamptz not null default now()
);

create table if not exists notifications (
  id serial primary key,
  user_id text not null,
  kind text not null,
  title text not null,
  body text not null default '',
  href text not null default '/',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists feedback (
  id serial primary key,
  user_id text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id serial primary key,
  reporter_id text not null,
  target_id text not null,
  reason text not null,
  created_at timestamptz not null default now()
);
