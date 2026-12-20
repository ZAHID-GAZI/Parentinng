-- 008_phase4_security.sql
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'consent_records_device_fk'
      and conrelid = 'public.consent_records'::regclass
  ) then
    alter table public.consent_records
      add constraint consent_records_device_fk
      foreign key (device_id) references public.child_devices(id) on delete cascade;
  end if;
end $$;

create index if not exists consent_records_device_idx
  on public.consent_records(device_id);
create index if not exists consent_records_parent_idx
  on public.consent_records(parent_id);
create index if not exists family_members_parent_idx
  on public.family_members(parent_id);
create index if not exists audit_logs_parent_created_idx
  on public.audit_logs(parent_id, created_at desc);
create index if not exists audit_logs_device_idx
  on public.audit_logs(device_id);

create or replace function public.fnm_revoke_device_sessions(p_device_id uuid)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  updated_count integer;
begin
  update public.device_sessions
  set revoked_at = now(), updated_at = now()
  where device_id = p_device_id and revoked_at is null;
  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;
revoke all on function public.fnm_revoke_device_sessions(uuid) from public;
