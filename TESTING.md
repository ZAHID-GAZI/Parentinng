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
