# Assumptions

1. **Authentication:** Supabase Auth is the identity provider. `auth.users.id` identifies a parent; `parent_profiles` stores parent-specific fields. The dashboard uses Supabase's public anon key with user-scoped sessions.
2. **Server credentials:** The service-role key is server-only and used only for operations that cannot safely run under the authenticated parent's RLS identity.
3. **Ownership:** Every device belongs to one authenticated parent. Group membership never grants access.
4. **Account limits:** The default device limit is configuration data, not a hard-coded product rule. A database plan-limit row can override it.
5. **Pairing:** Pairing secrets are cryptographically random, stored as hashes, expire after five minutes, and are consumed once. The raw secret is not returned as readable text or logged.
6. **Device identity:** `display_id` is a server-generated, non-sensitive label. The app does not collect IMEI, serial number, or Android ID.
7. **Initial sign-in:** Parent accounts are created through Supabase Auth; the app does not provide password storage of its own.
8. **Deployment:** The project is non-commercial on Vercel Hobby. Production secrets are configured in Vercel Environment Variables.
9. **Phase boundaries:** Phase 1 delivers authentication, pairing foundation, and device management. Notification activity, broader dashboard sections, and Android apps are later phases; they are not represented as complete before delivery.
10. **Android pairing:** Child Mode scans the dashboard QR and exchanges the one-time token for a private session token over HTTPS.
11. **Session storage:** Android stores the raw session token only in app-private shared preferences. The server stores only a SHA-256 hash.
12. **Heartbeat scheduling:** Android uses an AlarmManager broadcast scheduled every 60 seconds because Vercel does not support persistent Android-connected sockets or background workers.
13. **Parent APK:** The initial Parent APK opens a pairing-guidance screen; the dashboard remains the primary pairing and device-management interface.
