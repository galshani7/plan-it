-- Plan It database schema.
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run: it only creates what is missing.

-- ---------- areas ----------
create table if not exists public.areas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(name) between 1 and 50),
  color       text not null default '#71717A',
  icon        text not null default 'folder',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- ---------- tasks ----------
create table if not exists public.tasks (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id           uuid references public.areas (id) on delete set null,  -- null = Inbox
  title             text not null check (length(title) between 1 and 500),
  notes             text,
  due_date          date,
  due_time          time,
  priority          text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  urgent            boolean not null default false,
  status            text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  estimate_minutes  int check (estimate_minutes > 0),
  created_at        timestamptz not null default now(),
  completed_at      timestamptz
);

-- (for databases created before the Inbox existed)
alter table public.tasks alter column area_id drop not null;

-- ---------- daily plans: the "top 3" picked each morning ----------
create table if not exists public.daily_plans (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_date   date not null,
  task_ids    uuid[] not null default '{}' check (cardinality(task_ids) <= 3),
  created_at  timestamptz not null default now(),
  primary key (user_id, plan_date)
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_area_idx on public.tasks (area_id);

-- ---------- access: each user sees only their own rows ----------
alter table public.areas enable row level security;
alter table public.tasks enable row level security;
alter table public.daily_plans enable row level security;

grant select, insert, update, delete on public.areas, public.tasks, public.daily_plans to authenticated;

drop policy if exists "own areas" on public.areas;
create policy "own areas" on public.areas
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    -- a task is either in the Inbox or in one of your own areas
    and (area_id is null or exists (select 1 from public.areas a where a.id = area_id and a.user_id = (select auth.uid())))
  );

drop policy if exists "own plans" on public.daily_plans;
create policy "own plans" on public.daily_plans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
