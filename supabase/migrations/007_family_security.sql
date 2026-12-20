-- 007_family_security.sql
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  auth_user_id uuid references auth.users(id) on delete set null,
  name text not null,
  role text not null default 'viewer' check (role in ('owner','guardian','viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.family_members enable row level security;

drop policy if exists family_members_own on public.family_members;
create policy family_members_own on public.family_members for all
using (parent_id = auth.uid()) with check (parent_id = auth.uid());

create or replace function public.fnm_audit_summary(p_parent_id uuid)
returns table(action text, event_count bigint, last_event timestamptz)
language sql stable security definer set search_path = public as $$
  select a.action, count(*)::bigint, max(a.created_at)
  from public.audit_logs a
  where a.parent_id = p_parent_id
  group by a.action
  order by last_event desc;
$$;
revoke all on function public.fnm_audit_summary(uuid) from public;
