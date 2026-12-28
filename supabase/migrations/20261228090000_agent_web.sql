-- Dades de la web Agent. Comparteix projecte de Supabase amb altres aplicacions: per això tot porta el prefix «agent_».
-- Només hi té accés l'usuari apuntat a agent_private.owner; cap altre compte del projecte no hi pot llegir ni escriure.

create schema if not exists agent_private;
revoke all on schema agent_private from public;

create table agent_private.owner (
  only_one boolean primary key default true check (only_one),
  user_id uuid not null references auth.users (id) on delete cascade
);
alter table agent_private.owner enable row level security;

create function agent_private.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from agent_private.owner where user_id = (select auth.uid())) $$;
revoke all on function agent_private.is_owner() from public;
grant usage on schema agent_private to authenticated;
grant execute on function agent_private.is_owner() to authenticated;

-- Guanya el canvi més recent. Si qui escriu no toca updated_at (per exemple, un UPDATE fet a mà), es posa l'hora actual.
create function agent_private.touch() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.updated_at = old.updated_at then new.updated_at := now();
  elsif new.updated_at < old.updated_at then return old;
  end if;
  return new;
end $$;

create table public.agent_notes (
  id text primary key default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]+$'),
  title text,
  body text not null check (body <> ''),
  tags text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.agent_tasks (
  id text primary key default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]+$'),
  title text not null check (title <> ''),
  details text,
  due_date date,
  due_time time,
  repeat text not null default 'NONE' check (repeat in ('NONE', 'DAILY', 'WEEKLY')),
  remind_minutes_before integer check (remind_minutes_before >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint agent_tasks_time_needs_date check (due_time is null or due_date is not null),
  constraint agent_tasks_repeat_needs_date check (repeat = 'NONE' or due_date is not null),
  constraint agent_tasks_remind_needs_time check (remind_minutes_before is null or due_time is not null)
);

create table public.agent_events (
  id text primary key default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]+$'),
  title text not null check (title <> ''),
  starts_at timestamp not null,
  ends_at timestamp not null,
  time_zone text not null default 'Europe/Madrid',
  all_day boolean not null default false,
  location text,
  details text,
  repeat text not null default 'NONE' check (repeat in ('NONE', 'DAILY', 'WEEKLY')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint agent_events_end_after_start check (ends_at > starts_at)
);

create table public.agent_workouts (
  id text primary key default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]+$'),
  day date not null,
  title text not null check (title <> ''),
  minutes integer check (minutes > 0),
  exercises jsonb check (jsonb_typeof(exercises) = 'array'),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.agent_body (
  id text primary key default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]+$'),
  day date not null,
  weight_kg numeric check (weight_kg > 0),
  waist_cm numeric check (waist_cm > 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Aquests comentaris també són la guia de qui hi escrigui per SQL, com un xat de Claude.
comment on table public.agent_notes is 'Web Agent, pestanya Idees. tags en minúscules. Per esborrar, posa deleted_at = now().';
comment on table public.agent_tasks is 'Web Agent, pestanya Tasques. completed_at buit = pendent. Per esborrar, posa deleted_at = now().';
comment on column public.agent_tasks.repeat is 'Una tasca DAILY o WEEKLY no es completa: es passa due_date a la propera data.';
comment on table public.agent_events is 'Web Agent, pestanya Calendari. Per esborrar, posa deleted_at = now().';
comment on column public.agent_events.starts_at is 'Hora local de time_zone, sense desplaçament.';
comment on column public.agent_events.ends_at is 'Hora local, exclosa. Si all_day, és les 00:00 de l''endemà de l''últim dia.';
comment on table public.agent_workouts is 'Web Agent, pestanya Cos: sessions. Per esborrar, posa deleted_at = now().';
comment on column public.agent_workouts.exercises is '[{"name": "Press de banca", "sets": 4, "reps": 8, "kg": 60}]; només name és obligatori.';
comment on table public.agent_body is 'Web Agent, pestanya Cos: pes i cintura. Per esborrar, posa deleted_at = now().';

do $$
declare t text;
begin
  foreach t in array array['agent_notes', 'agent_tasks', 'agent_events', 'agent_workouts', 'agent_body'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy owner_only on public.%I for all to authenticated using ((select agent_private.is_owner())) with check ((select agent_private.is_owner()))', t);
    execute format('create trigger touch before update on public.%I for each row execute function agent_private.touch()', t);
  end loop;
end $$;
