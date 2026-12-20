-- 004_retention.sql
-- Preview: select * from public.fnm_notification_retention_preview();
create or replace function public.fnm_notification_retention_preview()
returns table(id uuid, device_id uuid, package_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, e.device_id, e.package_name, e.created_at
  from public.notification_events e
  join public.child_devices d on d.id = e.device_id
  where d.active = true
    and e.created_at < now() - make_interval(days => d.retention_days)
  order by e.created_at;
$$;

create or replace function public.fnm_purge_expired_notifications()
returns integer
language plpgsql security definer set search_path = public as $$
declare
  deleted_count integer;
begin
  delete from public.notification_events e
  using public.child_devices d
  where e.device_id = d.id
    and e.created_at < now() - make_interval(days => d.retention_days);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.fnm_notification_retention_preview() from public;
revoke all on function public.fnm_purge_expired_notifications() from public;
