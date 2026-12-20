-- 005_phase2_indexes.sql
create index if not exists notification_events_parent_created_idx
  on public.notification_events(parent_id, created_at desc);
create index if not exists notification_events_device_package_created_idx
  on public.notification_events(device_id, package_name, created_at desc);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'notification_events_no_suspicious_otp_content'
      and conrelid = 'public.notification_events'::regclass
  ) then
    alter table public.notification_events
      add constraint notification_events_no_suspicious_otp_content
      check (
        title is null or title !~* '(otp|verification|security).{0,20}[0-9]{4,8}'
      );
  end;
end $$;
