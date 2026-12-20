# Phone testing

Do not mark a check as passed until you have observed the result on your own deployment. These checks are not yet run.

## Phase 1 phone checklist

- [ ] Open the Vercel deployment on a phone and sign in as a parent.
- [ ] Open `/api/health`; confirm the page reports the deployed version and database connectivity.
- [ ] Create a pairing request and confirm its QR expires after five minutes.
- [ ] Confirm an invalid or expired pairing request is rejected.
- [ ] Confirm a successfully paired device appears only in its owning parent's device list.
- [ ] Rename a device and edit its labels; reload the page and confirm the changes persist.
- [ ] Revoke a device and confirm its next API request is rejected.
- [ ] Remove a device and confirm it no longer appears in the active device list.

## RLS isolation SQL

Create two temporary parent accounts using **Supabase → Authentication → Users → Add user**. Copy their user UUIDs, replace `PARENT_A_UUID` and `PARENT_B_UUID` below, then paste the entire script into **SQL Editor → New query → Run**. The final result must be `true` and `0`.

```sql
begin;

insert into public.child_devices (parent_id, name)
values
  ('PARENT_A_UUID', 'RLS test device A'),
  ('PARENT_B_UUID', 'RLS test device B');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'PARENT_A_UUID', true);

select
  count(*) = 0 as isolation_pass,
  count(*) as rows_visible_from_parent_a
from public.child_devices
where parent_id = 'PARENT_B_UUID';

rollback;
```

The SQL Editor runs as an administrator for setup, then switches to the `authenticated` role for the ownership check. The transaction is rolled back, so test rows are not retained.

## Pairing and revocation

Pairing cannot be fully verified until the child app is delivered in Phase 4. At that point, this document will include the phone-browser steps for valid, expired, and reused tokens, plus the revoked-device `401` check.

## Phase 2 phone checklist

- [ ] Open `/activity` on a phone-width browser and confirm no fake or seeded events are displayed.
- [ ] Confirm the device filter accepts a real paired device UUID and only its events are shown.
- [ ] Confirm the app filter matches the exact Android package name.
- [ ] Type a search term and wait 300 ms; confirm results update without a full page reload.
- [ ] Switch between newest and oldest; confirm both orders are database-backed.
- [ ] Load the next page and confirm existing rows remain without duplicate entries.
- [ ] Open exclusion settings and confirm authentication codes, SMS verification, banking information, passwords, and the default excluded package list are visible.
- [ ] Delete one device's history and confirm a reload shows that device's rows removed.
- [ ] Delete all history and confirm a reload shows no notification rows.
- [ ] Open the retention preview in Supabase; confirm it lists only rows older than each device's configured retention period.

```sql
select
  e.id,
  e.device_id,
  e.created_at,
  d.retention_days
from public.notification_events e
join public.child_devices d on d.id = e.device_id
where e.created_at < now() - make_interval(days => d.retention_days)
order by e.created_at;
```

Run this preview only after migrations 003 and 004. The retention cron is idempotent: rows that remain expired are deleted once, and repeated runs delete no additional rows.

## Phase 3 phone checklist

- [ ] Open `/overview` on the phone and confirm it shows real database counts, not seed values.
- [ ] Confirm online, syncing, offline and needs-attention totals add logically across connected devices.
- [ ] Open `/groups`, create a group, and reload; confirm the group persists.
- [ ] Rename and delete a group and confirm membership is removed safely.
- [ ] Move a real device into a group and confirm the group summary updates.
- [ ] Confirm group membership does not expose a device that belongs to another parent.
- [ ] Open `/health` and compare status with the device heartbeat and last sync timestamps.
- [ ] Open `/family`, add a family member, reload, and confirm the role persists.
- [ ] Open `/security` and confirm only security-relevant audit entries for the signed-in parent are visible.
- [ ] Open `/settings` and confirm account, privacy and hosting information render on a phone.
- [ ] Confirm no fake DEV DATA label or sample numbers appear in production.

## Phase 4 phone checklist

- [ ] Open **GitHub → Actions** on the phone and confirm `Build Android APK artifacts` completed for both parent and child apps.
- [ ] Download `parent-app-debug` and install it.
- [ ] Download `child-app-debug` and install it on a separate child device or test profile.
- [ ] In the dashboard, open **Add Device** and confirm the QR contains only the pairing token and API HTTPS URL.
- [ ] Scan the QR in Child Mode; confirm valid pairing succeeds once.
- [ ] Scan or reuse the same QR again and confirm it is rejected.
- [ ] Confirm the visible consent screen says notification sync status is active or stopped.
- [ ] Open Android Notification Access settings and enable FNM Child.
- [ ] Confirm the child sends a heartbeat at about 60-second intervals and the dashboard status becomes Online.
- [ ] Trigger a notification and confirm no OTP, password, banking or authentication-app content is stored.
- [ ] Tap **Stop sync** in Child Mode and confirm sync stops visibly and the server audit contains `child_sync_stopped`.
- [ ] Revoke the child from the dashboard and confirm the next heartbeat or notification request returns `401`.
