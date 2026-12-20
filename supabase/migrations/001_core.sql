-- 001_core.sql
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.parent_profiles (
  id uuid primary key references public.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(parent_id)
);

create table if not exists public.plan_limits (
  id uuid primary key references public.users(id) on delete cascade,
  max_active_devices integer not null default 10 check (max_active_devices >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  device_id uuid,
  actor_id uuid,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  device_id uuid,
  consented_by text not null,
  consent_text_version text not null,
  consented_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.fnm_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.fnm_create_parent_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users(id) values (new.id) on conflict do nothing;
  insert into public.parent_profiles(id) values (new.id) on conflict do nothing;
  insert into public.plan_limits(id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists fnm_create_parent_profile on auth.users;
create trigger fnm_create_parent_profile
after insert on auth.users
for each row execute function public.fnm_create_parent_profile();

alter table public.users enable row level security;
alter table public.parent_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.plan_limits enable row level security;
alter table public.audit_logs enable row level security;
alter table public.consent_records enable row level security;

drop policy if exists users_own on public.users;
create policy users_own on public.users for all
using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists parent_profiles_own on public.parent_profiles;
create policy parent_profiles_own on public.parent_profiles for all
using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists preferences_own on public.user_preferences;
create policy preferences_own on public.user_preferences for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

drop policy if exists plan_limits_own on public.plan_limits;
create policy plan_limits_own on public.plan_limits for select
using (id = auth.uid());

drop policy if exists audit_append_own on public.audit_logs;
create policy audit_append_own on public.audit_logs for insert
with check (parent_id = auth.uid());

drop policy if exists audit_read_own on public.audit_logs;
create policy audit_read_own on public.audit_logs for select
using (parent_id = auth.uid());

drop policy if exists consent_own on public.consent_records;
create policy consent_own on public.consent_records for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());
