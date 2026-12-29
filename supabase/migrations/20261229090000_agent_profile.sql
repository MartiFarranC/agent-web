-- Dades del propietari per comparar els rècords amb gent de la mateixa edat, sexe i alçada. Una sola fila, amb id «me».
create table public.agent_profile (
  id text primary key default 'me' check (id = 'me'),
  birth_date date check (birth_date > '1900-01-01'),
  sex text check (sex in ('home', 'dona')),
  height_cm numeric check (height_cm between 100 and 250),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table public.agent_profile is 'Web Agent, pestanya Cos: naixement, sexe i alçada del propietari. Una sola fila, id = me.';

alter table public.agent_profile enable row level security;
revoke all on public.agent_profile from public, anon, authenticated;
grant select, insert, update, delete on public.agent_profile to authenticated;
create policy owner_only on public.agent_profile for all to authenticated using ((select agent_private.is_owner())) with check ((select agent_private.is_owner()));
create trigger touch before update on public.agent_profile for each row execute function agent_private.touch();
