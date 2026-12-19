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

-- =====================================================================
-- Connections: Moodle, Gmail, Google Tasks, Google Calendar (one-way, into Plan It)
-- =====================================================================

-- imported tasks remember where they came from
alter table public.tasks add column if not exists source text check (source in ('moodle', 'gmail', 'gtasks'));
alter table public.tasks add column if not exists external_id text;
alter table public.tasks add column if not exists source_url text;
alter table public.tasks add column if not exists source_account text;
alter table public.tasks add column if not exists source_fingerprint text;  -- what the source last said; edits you make win until the source changes
create unique index if not exists tasks_source_uid on public.tasks (user_id, source, external_id);

-- an imported task you delete never comes back
create table if not exists public.import_tombstones (
  user_id      uuid not null references auth.users (id) on delete cascade,
  source       text not null,
  external_id  text not null,
  deleted_at   timestamptz not null default now(),
  primary key (user_id, source, external_id)
);
alter table public.import_tombstones enable row level security;  -- no policies: only the functions below touch it

create or replace function public.remember_deleted_import() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' and old.source is not null and old.external_id is not null then
    insert into public.import_tombstones (user_id, source, external_id)
    values (old.user_id, old.source, old.external_id) on conflict do nothing;
    return old;
  end if;
  if tg_op = 'INSERT' and new.source is not null then  -- "Undo" after deleting
    delete from public.import_tombstones
    where user_id = new.user_id and source = new.source and external_id = new.external_id;
  end if;
  return new;
end $$;

drop trigger if exists tasks_remember_deleted on public.tasks;
create trigger tasks_remember_deleted after insert or delete on public.tasks
  for each row execute function public.remember_deleted_import();

-- calendar events (read-only copies, refreshed by the Google script)
create table if not exists public.events (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source_account  text not null,   -- the label you gave the Google account, e.g. "Uni"
  external_id     text not null,
  title           text not null,
  start_date      date not null,
  start_time      time,            -- null = all day
  end_time        time,
  location        text,
  url             text,
  primary key (user_id, source_account, external_id)
);
create index if not exists events_user_date_idx on public.events (user_id, start_date);
alter table public.events enable row level security;
grant select on public.events to authenticated;
drop policy if exists "own events" on public.events;
create policy "own events" on public.events for select to authenticated using ((select auth.uid()) = user_id);

-- Moodle calendar link
create table if not exists public.integration_settings (
  user_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  moodle_url        text check (moodle_url is null or moodle_url ~ '^https://'),
  moodle_synced_at  timestamptz,
  moodle_error      text
);
alter table public.integration_settings enable row level security;
grant select, insert, update, delete on public.integration_settings to authenticated;
drop policy if exists "own settings" on public.integration_settings;
create policy "own settings" on public.integration_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- one key per Google account script; only its SHA-256 is stored
create table if not exists public.integration_keys (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label         text not null check (length(label) between 1 and 30),
  key_hash      text not null unique,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  last_summary  jsonb,
  unique (user_id, label)
);
alter table public.integration_keys enable row level security;
grant select, insert, delete on public.integration_keys to authenticated;
drop policy if exists "own keys" on public.integration_keys;
create policy "own keys" on public.integration_keys for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Core import. Items: [{ id, title, notes?, due_date?, due_time?, url?, done? }]
create or replace function public._ingest(p_user uuid, p_source text, p_account text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  it jsonb;
  v_ext text;
  v_done boolean;
  v_fp text;
  v_area uuid;
  v_task record;
  v_added int := 0;
  v_updated int := 0;
begin
  if p_source = 'moodle' then  -- Moodle goes straight into University; Gmail/Tasks land in the Inbox
    select id into v_area from public.areas where user_id = p_user and name = 'University';
  end if;

  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_ext := it ->> 'id';
    continue when v_ext is null or coalesce(btrim(it ->> 'title'), '') = '';
    continue when exists (select 1 from public.import_tombstones t
                          where t.user_id = p_user and t.source = p_source and t.external_id = v_ext);
    v_done := coalesce((it ->> 'done')::boolean, false);
    v_fp := md5(concat_ws('|', it ->> 'title', it ->> 'due_date', it ->> 'due_time', v_done));

    select id, source_fingerprint into v_task from public.tasks
    where user_id = p_user and source = p_source and external_id = v_ext;

    if not found then
      continue when v_done;  -- don't import things already finished
      insert into public.tasks (user_id, area_id, title, notes, due_date, due_time,
                                source, external_id, source_url, source_account, source_fingerprint)
      values (p_user, v_area, left(btrim(it ->> 'title'), 500), nullif(it ->> 'notes', ''),
              nullif(it ->> 'due_date', '')::date, nullif(it ->> 'due_time', '')::time,
              p_source, v_ext, nullif(it ->> 'url', ''), p_account, v_fp);
      v_added := v_added + 1;
    elsif v_task.source_fingerprint is distinct from v_fp then
      update public.tasks set
        title = left(btrim(it ->> 'title'), 500),
        due_date = nullif(it ->> 'due_date', '')::date,
        due_time = nullif(it ->> 'due_time', '')::time,
        source_url = coalesce(nullif(it ->> 'url', ''), source_url),
        source_fingerprint = v_fp,
        completed_at = case when v_done and status <> 'done' then now() else completed_at end,
        status = case when v_done then 'done' else status end
      where id = v_task.id;
      v_updated := v_updated + 1;
    end if;
  end loop;

  return jsonb_build_object('added', v_added, 'updated', v_updated);
end $$;

-- Replace one account's calendar events between two dates.
create or replace function public._ingest_events(p_user uuid, p_account text, p_from date, p_to date, p_events jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  delete from public.events
  where user_id = p_user and source_account = p_account
    and (start_date between p_from and p_to or start_date < current_date - 7);

  insert into public.events (user_id, source_account, external_id, title, start_date, start_time, end_time, location, url)
  select p_user, p_account, e.id, left(coalesce(nullif(btrim(e.title), ''), '(busy)'), 500), e.date,
         e.start_time, e.end_time, nullif(e.location, ''), nullif(e.url, '')
  from jsonb_to_recordset(coalesce(p_events, '[]'::jsonb))
       as e(id text, title text, date date, start_time time, end_time time, location text, url text)
  where e.id is not null and e.date is not null
  on conflict (user_id, source_account, external_id) do update set
    title = excluded.title, start_date = excluded.start_date, start_time = excluded.start_time,
    end_time = excluded.end_time, location = excluded.location, url = excluded.url;

  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Called by the Google Apps Script with its Plan It key.
create or replace function public.ingest_with_key(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_key record;
  v_result jsonb;
begin
  select id, user_id, label into v_key from public.integration_keys
  where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex');
  if not found then
    raise exception 'Unknown Plan It key. Make a new one in Plan It → Connections.' using errcode = '28000';
  end if;

  v_result := jsonb_build_object(
    'gmail',  public._ingest(v_key.user_id, 'gmail',  v_key.label, p_payload -> 'gmail'),
    'gtasks', public._ingest(v_key.user_id, 'gtasks', v_key.label, p_payload -> 'gtasks'),
    'events', case when p_payload ? 'events'
                   then public._ingest_events(v_key.user_id, v_key.label,
                          (p_payload ->> 'from')::date, (p_payload ->> 'to')::date, p_payload -> 'events')
              end
  );
  update public.integration_keys set last_used_at = now(), last_summary = v_result where id = v_key.id;
  return v_result;
end $$;

-- Called by the app (signed in) after it reads your Moodle calendar.
create or replace function public.ingest_moodle(p_items jsonb, p_error text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_result jsonb;
begin
  if v_user is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if p_error is not null then
    update public.integration_settings set moodle_error = left(p_error, 500) where user_id = v_user;
    return null;
  end if;
  v_result := public._ingest(v_user, 'moodle', 'Moodle', p_items);
  update public.integration_settings set moodle_synced_at = now(), moodle_error = null where user_id = v_user;
  return v_result;
end $$;

-- Supabase lets anon/authenticated run new functions by default: lock these down.
revoke all on function public._ingest(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public._ingest_events(uuid, text, date, date, jsonb) from public, anon, authenticated;
revoke all on function public.remember_deleted_import() from public, anon, authenticated;
revoke all on function public.ingest_with_key(text, jsonb) from public;
revoke all on function public.ingest_moodle(jsonb, text) from public, anon;
grant execute on function public.ingest_with_key(text, jsonb) to anon, authenticated;
grant execute on function public.ingest_moodle(jsonb, text) to authenticated;
grant execute on function public._ingest(uuid, text, text, jsonb) to service_role;  -- daily Moodle cron
