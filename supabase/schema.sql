-- VANTAGE Habit Arena — Hardened Supabase Postgres Schema
-- Run this in your Supabase SQL Editor when connecting or upgrading cloud auth & sync.
-- Every statement is idempotent so re-running safely updates constraints, triggers, and RLS.

create extension if not exists "pgcrypto";

-- 1. User Profiles & Preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default 'Challenger',
  handle text unique,
  bio text default '',
  oath text default 'Focused, intentional, and relentlessly consistent.',
  avatar_url text default '',
  theme_mode text not null default 'hybrid', -- 'hybrid' | 'obsidian' | 'alabaster'
  accent_tint text not null default 'sage',  -- 'sage' | 'slate' | 'stone' | 'ochre'
  quote_intensity text not null default 'no_mercy',
  subscription_tier text not null default 'free',
  is_public boolean not null default false,
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Challenges (N-Day Challenges)
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  total_days integer not null check (total_days >= 1 and total_days <= 3650),
  start_date date not null,
  win_threshold integer not null default 80 check (win_threshold >= 10 and win_threshold <= 100),
  strict_mode boolean not null default false,
  rest_weekdays integer[] not null default '{}',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Habits within a Challenge
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Productivity',
  target_goal integer not null default 30,
  exempt_rest_days boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Daily Check-off Logs
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_index integer not null,
  date_str date not null,
  completed boolean not null default true,
  updated_at timestamptz not null default now(),
  unique(habit_id, day_index)
);

-- 5. Lock-In Timer Focus Sessions
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  habit_id uuid references public.habits(id) on delete set null,
  habit_name text,
  mode text not null,
  target_seconds integer not null,
  actual_seconds integer not null,
  overtime_seconds integer not null default 0,
  status text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now()
);

-- 6. Social Layer Tables
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id)
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- 7. Standalone Daily Challenge Calendar Tasks
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_date date not null,
  title text not null,
  completed boolean not null default false,
  tag text not null default 'Focus',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.daily_tasks
  add column if not exists updated_at timestamptz not null default now();

-- 8. Security & Audit Telemetry Log (Append-Only per Authenticated User)
create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  severity text not null default 'info',
  platform text not null default 'web',
  message text not null,
  meta_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ─── Defense-in-Depth Input & Payload Size Constraints ────────────────────────
do $$
begin
  alter table public.profiles add constraint chk_profiles_display_name_len check (char_length(display_name) <= 100);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.profiles add constraint chk_profiles_bio_len check (char_length(coalesce(bio, '')) <= 1000);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.profiles add constraint chk_profiles_oath_len check (char_length(coalesce(oath, '')) <= 500);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.profiles add constraint chk_profiles_settings_size check (pg_column_size(settings_json) <= 65536);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.challenges add constraint chk_challenges_title_len check (char_length(title) between 1 and 200);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.challenges add constraint chk_challenges_status check (status in ('active', 'completed', 'archived'));
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.habits add constraint chk_habits_name_len check (char_length(name) between 1 and 150);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.habits add constraint chk_habits_category_len check (char_length(category) between 1 and 80);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.habits add constraint chk_habits_target_goal check (target_goal >= 1 and target_goal <= 3650);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.daily_logs add constraint chk_daily_logs_day_index check (day_index >= 1 and day_index <= 3650);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.daily_tasks add constraint chk_daily_tasks_title_len check (char_length(title) between 1 and 250);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.daily_tasks add constraint chk_daily_tasks_tag_len check (char_length(tag) between 1 and 80);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.focus_sessions add constraint chk_focus_seconds check (
    target_seconds >= 0 and target_seconds <= 86400 and
    actual_seconds >= 0 and actual_seconds <= 86400 and
    overtime_seconds >= 0 and overtime_seconds <= 86400
  );
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.focus_sessions add constraint chk_focus_status check (status in ('conquered', 'surrendered'));
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.direct_messages add constraint chk_dm_body_len check (char_length(body) between 1 and 2000);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.security_events add constraint chk_sec_msg_len check (char_length(message) between 1 and 500);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.security_events add constraint chk_sec_meta_size check (pg_column_size(meta_json) <= 4096);
exception when duplicate_object then null;
end $$;

-- Prevent users from self-escalating subscription_tier or spoofing id via REST API
create or replace function public.protect_profile_immutable_fields()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.subscription_tier := old.subscription_tier;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_immutable on public.profiles;
create trigger trg_protect_profile_immutable
  before update on public.profiles
  for each row execute procedure public.protect_profile_immutable_fields();

-- ─── Strict Row Level Security & IDOR Parent Ownership Enforcement ────────────
alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.habits enable row level security;
alter table public.daily_logs enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.follows enable row level security;
alter table public.direct_messages enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.security_events enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users manage own challenges" on public.challenges;
create policy "Users manage own challenges" on public.challenges
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits" on public.habits
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Users manage own daily_logs" on public.daily_logs;
create policy "Users manage own daily_logs" on public.daily_logs
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_id and c.user_id = auth.uid()
    )
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid() and h.challenge_id = challenge_id
    )
  );

drop policy if exists "Users manage own focus_sessions" on public.focus_sessions;
create policy "Users manage own focus_sessions" on public.focus_sessions
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      challenge_id is null
      or exists (
        select 1 from public.challenges c
        where c.id = challenge_id and c.user_id = auth.uid()
      )
    )
    and (
      habit_id is null
      or exists (
        select 1 from public.habits h
        where h.id = habit_id and h.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Users view own follows" on public.follows;
drop policy if exists "Users select own follows" on public.follows;
drop policy if exists "Users insert own follows" on public.follows;
drop policy if exists "Users delete own follows" on public.follows;
create policy "Users select own follows" on public.follows
  for select
  using (auth.uid() = follower_id or auth.uid() = following_id);
create policy "Users insert own follows" on public.follows
  for insert
  with check (auth.uid() = follower_id and follower_id <> following_id);
create policy "Users delete own follows" on public.follows
  for delete
  using (auth.uid() = follower_id);

drop policy if exists "Users manage own direct_messages" on public.direct_messages;
drop policy if exists "Users select own direct_messages" on public.direct_messages;
drop policy if exists "Users send own direct_messages" on public.direct_messages;
drop policy if exists "Users delete own sent direct_messages" on public.direct_messages;
create policy "Users select own direct_messages" on public.direct_messages
  for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "Users send own direct_messages" on public.direct_messages
  for insert
  with check (auth.uid() = sender_id and sender_id <> recipient_id);
create policy "Users delete own sent direct_messages" on public.direct_messages
  for delete
  using (auth.uid() = sender_id);

drop policy if exists "Users manage own daily_tasks" on public.daily_tasks;
create policy "Users manage own daily_tasks" on public.daily_tasks
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Security audit logs: authenticated user can insert & read own events, never modify/erase
drop policy if exists "Users insert own security_events" on public.security_events;
drop policy if exists "Users select own security_events" on public.security_events;
create policy "Users insert own security_events" on public.security_events
  for insert
  with check (auth.uid() = user_id);
create policy "Users select own security_events" on public.security_events
  for select
  using (auth.uid() = user_id);

-- Auto-create profile row when a new user signs up via Email or Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base_handle text;
begin
  base_handle := lower(regexp_replace(split_part(coalesce(new.email, 'challenger'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if base_handle = '' then
    base_handle := 'challenger';
  end if;

  insert into public.profiles (id, email, display_name, handle, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'Challenger'), '@', 1)), 80),
    left(base_handle, 24) || '_' || substr(new.id::text, 1, 4),
    left(coalesce(new.raw_user_meta_data->>'avatar_url', ''), 500)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable Supabase Realtime replication for instant multi-device sync
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object or undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.challenges;
exception when duplicate_object or undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.habits;
exception when duplicate_object or undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.daily_logs;
exception when duplicate_object or undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.daily_tasks;
exception when duplicate_object or undefined_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.focus_sessions;
exception when duplicate_object or undefined_object then null;
end $$;
