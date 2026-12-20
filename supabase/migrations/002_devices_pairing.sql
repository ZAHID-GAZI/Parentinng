-- 002_devices_pairing.sql
create table if not exists public.child_devices (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  name text not null default 'Child device',
  display_id text not null unique,
  labels text[] not null default '{}',
  active boolean not null default true,
  notification_permission_missing boolean not null default false,
  session_expired boolean not null default false,
  sync_in_progress boolean not null default false,
  last_heartbeat_at timestamptz,
  last_sync_at timestamptz,
  retention_days integer not null default 30,
  content_storage_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.device_pairings (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  device_id uuid references public.child_devices(id) on delete set null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.device_sessions (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.child_devices(id) on delete cascade,
  parent_id uuid not null references public.users(id) on delete cascade,
  session_token_hash text not null unique,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pairing_rate_limits (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.users(id) on delete cascade,
  ip_address text,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists child_devices_parent_idx on public.child_devices(parent_id);
create index if not exists device_sessions_device_idx on public.device_sessions(device_id);
create index if not exists device_pairings_parent_idx on public.device_pairings(parent_id);

create or replace function public.fnm_generate_display_id()
returns text language plpgsql as $$
declare
  result text;
begin
  loop
    result := 'CD-' || upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 4));
    exit when not exists (select 1 from public.child_devices where display_id = result);
  end loop;
  return result;
end;
$$;

create or replace function public.fnm_consume_pairing(p_token_hash text, p_used_at timestamptz)
returns table(id uuid, parent_id uuid) language plpgsql security definer set search_path = public as $$
begin
  return query
  update public.device_pairings p
  set used_at = p_used_at, updated_at = p_used_at
  where p.token_hash = p_token_hash
    and p.used_at is null
    and p.expires_at > p_used_at
  returning p.id, p.parent_id;
end;
$$;

create or replace function public.fnm_check_pairing_rate_limit(p_parent_id uuid, p_ip text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  row record;
begin
  select * into row
  from public.pairing_rate_limits
  where parent_id = p_parent_id and ip_address = p_ip
    and window_started_at > now() - interval '10 minutes'
  order by window_started_at desc limit 1 for update;

  if row is null then
    insert into public.pairing_rate_limits(parent_id, ip_address) values (p_parent_id, p_ip);
    return true;
  end if;
  if row.request_count >= 10 then return false; end if;

  update public.pairing_rate_limits
  set request_count = request_count + 1, updated_at = now()
  where id = row.id;
  return true;
end;
$$;

alter table public.child_devices enable row level security;
alter table public.device_pairings enable row level security;
alter table public.device_sessions enable row level security;
alter table public.pairing_rate_limits enable row level security;

drop policy if exists child_devices_own on public.child_devices;
create policy child_devices_own on public.child_devices for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

drop policy if exists pairings_own on public.device_pairings;
create policy pairings_own on public.device_pairings for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

drop policy if exists sessions_own on public.device_sessions;
create policy sessions_own on public.device_sessions for select
using (parent_id = auth.uid());
