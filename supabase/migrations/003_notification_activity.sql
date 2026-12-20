-- 003_notification_activity.sql
create table if not exists public.allowed_apps (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  device_id uuid references public.child_devices(id) on delete cascade,
  package_name text not null,
  authorized boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(device_id, package_name)
);

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  device_id uuid not null references public.child_devices(id) on delete cascade,
  package_name text not null,
  category text,
  title text,
  content text,
  delivered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notification_events_device_created_idx
  on public.notification_events(device_id, created_at desc);
create index if not exists notification_events_parent_idx
  on public.notification_events(parent_id);
create index if not exists notification_events_package_idx
  on public.notification_events(package_name);
create index if not exists allowed_apps_parent_idx
  on public.allowed_apps(parent_id);
create index if not exists allowed_apps_device_idx
  on public.allowed_apps(device_id);

alter table public.allowed_apps enable row level security;
alter table public.notification_events enable row level security;

drop policy if exists allowed_apps_own on public.allowed_apps;
create policy allowed_apps_own on public.allowed_apps for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

drop policy if exists notification_events_own on public.notification_events;
create policy notification_events_own on public.notification_events for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());
