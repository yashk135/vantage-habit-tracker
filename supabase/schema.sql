-- VANTAGE Habit Arena — Supabase Postgres Schema
-- Run this in your Supabase SQL Editor when connecting cloud auth & sync.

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
  accent_tint text not null default 'sage',  -- 'sage' | 'sky' | 'rose' | 'lavender' | 'stone'
  quote_intensity text not null default 'no_mercy', -- 'all' | 'no_mercy' | 'rage' | 'stoic'
  subscription_tier text not null default 'free',   -- future: 'free' | 'pro'
  is_public boolean not null default false,         -- future: social leaderboard visibility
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
  rest_weekdays integer[] not null default '{}', -- e.g., {0} for Sunday
  status text not null default 'active', -- 'active' | 'completed' | 'archived'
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
  mode text not null, -- 'ghost_duel' | 'no_mercy' | 'overtime'
  target_seconds integer not null,
  actual_seconds integer not null,
  overtime_seconds integer not null default 0,
  status text not null, -- 'conquered' | 'surrendered'
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now()
);

-- 6. Future Pro / Social Layer Tables (Ready for Subscriptions & Friendly Competition)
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

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.habits enable row level security;
alter table public.daily_logs enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.follows enable row level security;
alter table public.direct_messages enable row level security;

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own challenges" on public.challenges;
create policy "Users manage own challenges" on public.challenges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own daily_logs" on public.daily_logs;
create policy "Users manage own daily_logs" on public.daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own focus_sessions" on public.focus_sessions;
create policy "Users manage own focus_sessions" on public.focus_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users view own follows" on public.follows;
create policy "Users view own follows" on public.follows
  for all using (auth.uid() = follower_id or auth.uid() = following_id)
  with check (auth.uid() = follower_id);

drop policy if exists "Users manage own direct_messages" on public.direct_messages;
create policy "Users manage own direct_messages" on public.direct_messages
  for all using (auth.uid() = sender_id or auth.uid() = recipient_id)
  with check (auth.uid() = sender_id);

-- 7. Standalone Daily Challenge Calendar Tasks (Separate from N-Day Challenges)
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_date date not null,
  title text not null,
  completed boolean not null default false,
  tag text not null default 'Focus',
  created_at timestamptz not null default now()
);

alter table public.daily_tasks enable row level security;

drop policy if exists "Users manage own daily_tasks" on public.daily_tasks;
create policy "Users manage own daily_tasks" on public.daily_tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Ensure updated_at exists on daily_tasks for multi-device LWW sync
alter table public.daily_tasks
  add column if not exists updated_at timestamptz not null default now();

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
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'Challenger'), '@', 1)),
    base_handle || '_' || substr(new.id::text, 1, 4),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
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
