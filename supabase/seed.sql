-- DEV ONLY. This file does not create real users or notifications.
-- Do not run in production. Enable seeding only in an isolated development project.
do $$
begin
  if current_setting('app.fnm_allow_dev_seed', true) <> 'true' then
    raise notice 'DEV seed skipped. Set app.fnm_allow_dev_seed=true only in a development project.';
    return;
  end if;
  raise notice 'DEV DATA seeding reserved for an isolated development project.';
end;
$$;
