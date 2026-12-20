# Family Notification Monitor (FNM)

FNM is a consent-first family device dashboard. Child Mode must clearly show when sync is active, what is collected, and how to stop it. FNM does not support stealth monitoring or collecting passwords, authentication codes, banking details, or SMS verification codes.

> **Hosting:** Vercel Hobby is intended for non-commercial use. Do not use this deployment for commercial activity.

## Phone-only setup

Wait until all Phase 1 files are added before deploying. Add files from the repository page using **Add file → Create new file**. Enter each path as shown in the file heading, paste its complete contents, then select **Commit changes**.

### 1. Supabase

1. Create a Supabase project.
2. Open **Project Settings → API** and copy the Project URL, anon/public key, and service-role key. Never put the service-role key in browser code or the Android app.
3. Open **SQL Editor → New query**. Run migrations in this order:
   1. `supabase/migrations/001_core.sql`
   2. `supabase/migrations/002_devices_pairing.sql`
   3. `supabase/migrations/003_notification_activity.sql`
   4. `supabase/migrations/004_retention.sql`
   5. `supabase/migrations/005_phase2_indexes.sql`
   6. `supabase/migrations/006_device_groups.sql`
   7. `supabase/migrations/007_family_security.sql`
   8. `supabase/migrations/008_phase4_security.sql`
4. Do not run `supabase/seed.sql` in production. It is development-only and off by default.

### 2. Vercel

1. In Vercel, select **Add New → Project**, then import this private GitHub repository.
2. Set **Root Directory** to `web`.
3. Under **Settings → Environment Variables**, add these names for the Production and Preview environments:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`
   - `APP_VERSION`
4. Use the values copied from Supabase for its URL and keys. Set `NEXT_PUBLIC_APP_URL` to the deployed HTTPS origin and `APP_VERSION` to the release version. Do not commit real keys or create `.env` files.
5. Select **Deploy**. Check `https://YOUR-DOMAIN/api/health` on your phone.

### 3. Android (Phase 4)
1. On GitHub, open **Actions** and select **Build Android APK artifacts**.
2. Run **Run workflow** from `main`, or wait for the workflow to run after the next push.
3. Open the completed run and download `parent-app-debug` and `child-app-debug`.
4. On the phone, open the downloaded `app-debug.apk`; allow installation from this source if Android asks.
5. Install the Parent APK on the parent's phone and the Child APK on the monitored child device.
6. In Child Mode, scan the QR shown in the dashboard **Add Device** dialog.
7. Open **Notification Access**, enable FNM Child, return to the app, and verify that the visible sync status is active.

## Privacy and consent

Parents must explain the monitoring and obtain appropriate consent. Children can see the active sync notice and stop sync on their device. Data collection must follow the visible per-device settings and server-enforced exclusions.
