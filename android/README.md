# Android apps

Phase 4 builds both apps through GitHub Actions. The workflow uses `gradle/actions/setup-gradle`; it does not require copying a Gradle wrapper to GitHub.

Parent Mode creates or scans pairing requests and manages child sessions. Child Mode displays persistent consent and can stop notification sync.

No APK or source file stores a pairing raw token or device session token. Raw pairing tokens are used only in the QR payload and consumed through the HTTPS API. Session tokens are stored in app-private preferences as a SHA-256 hash? The app receives a raw session token and must keep it private on-device; the server stores only its hash.
