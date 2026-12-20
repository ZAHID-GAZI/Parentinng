-- 006_device_groups.sql
create table if not exists public.device_groups (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(parent_id, name)
);

create table if not exists public.device_group_members (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  group_id uuid not null references public.device_groups(id) on delete cascade,
  device_id uuid not null references public.child_devices(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(group_id, device_id)
);

create index if not exists device_groups_parent_idx on public.device_groups(parent_id);
create index if not exists device_group_members_parent_idx on public.device_group_members(parent_id);
create index if not exists device_group_members_device_idx on public.device_group_members(device_id);

alter table public.device_groups enable row level security;
alter table public.device_group_members enable row level security;

drop policy if exists device_groups_own on public.device_groups;
create policy device_groups_own on public.device_groups for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

drop policy if exists device_group_members_own on public.device_group_members;
create policy device_group_members_own on public.device_group_members for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());
