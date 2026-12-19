# Managed Daari accounts and cross-device backups

Latest live progress is recorded in [LIVE-ACCOUNT-SETUP.md](LIVE-ACCOUNT-SETUP.md): the Supabase schema is now applied and public Expo configuration saved; SMTP and live acceptance remain pending. Earlier implementation notes below describe the state when originally recorded.

December 18, 2026. The native app now includes a managed-account integration in addition to the earlier private-device beta. **No Supabase project, email delivery service or public deployment has been created.** Configuration and live acceptance tests are still required.

The expanded password, phone and Apple account implementation and live-release work are documented in [ACCOUNT-RELEASE.md](ACCOUNT-RELEASE.md). Branded email templates are in `supabase/templates/`.

## Implemented behavior

With managed-auth build variables present, Settings shows email-code sign-up/sign-in, account status, saved-place backup/restore, device sign-out and account deletion. A new user signs up by verifying the code sent to their email; an existing user can use the same email on another phone to restore their latest backup. No password or private invitation is required in this mode. Backup and restore are explicit actions, not background sync.

The phone stores access and refresh credentials in Expo SecureStore, split into small chunks. A generation pointer commits after every chunk is written, so a failed write preserves the prior session. Refresh operations are serialized and rotated refresh tokens are persisted. Local credentials are removed on sign-out even when remote revocation cannot be confirmed. Existing access tokens can remain usable until provider expiry; tune session settings in Supabase.

The cloud API validates the user through Supabase Auth's `/auth/v1/user`. It does not trust decoded JWT claims, user IDs supplied in a request body or the mobile UI. Backup reads use the user's JWT and database row-level security. A validated database function writes backups with a revision check and strips unrelated fields. Backend-only secret-key requests reserve AI quotas and delete the verified user's account. Publishable/secret API keys go in `apikey`; only user JWTs go in `Authorization: Bearer`.

Postgres stores saved places and AI usage counters. Each backup is owned by one `auth.users` identity. Account deletion cascades to their backup and user-linked counters. Non-identifying deployment quota totals are retained for at most seven days and cleaned during quota reservations. This managed mode does not impose the earlier 30-day private-device expiry. Define actual retention, provider backup deletion windows and support handling before release. This is not end-to-end encryption.

Managed accounts cover AI and saved places. **Emergency contact messaging and live sharing still use the separate private-beta safety service.** They are not migrated into public accounts. Their tokens are kept separate, and managed JWTs are not passed to safety endpoints. The app explains the separate deletion paths. Test and review those beta features before making them publicly available.

## Activate with your own accounts

1. Create a Supabase project and choose its region. Use its current **publishable** and **secret** API keys. Never paste the secret into chat or put it in an Expo public variable.
2. Apply `supabase/migrations/202612180001_managed_cloud.sql` using Supabase's SQL editor, or link this project with the Supabase CLI and run `supabase db push`. Do not run it against an unrelated database. It creates three tables, row-level policies and two functions.
3. Enable email sign-in and signups. Configure a production SMTP sender and provider abuse/rate-limit controls. Edit **both** the “Magic link or OTP” and “Confirm sign up” email templates to include `{{ .Token }}`. The app expects a numeric email code, not a magic-link redirect. Confirm code length/expiry and verified-email behavior in staging. If you enable CAPTCHA, first add and test a compatible native CAPTCHA flow; this client does not yet submit CAPTCHA tokens.
4. Set server secrets in your hosting provider:

   ```text
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...
   ```

   The prepared Render Blueprint includes these variables. Configuring all three switches cloud/AI endpoints to managed accounts; old private-device tokens no longer authenticate those endpoints. The separate `/api/safety/*` endpoints retain their old behavior. Omitting managed configuration keeps the private beta available for development.
5. Set these **public** native build variables using the same Supabase project:

   ```text
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   EXPO_PUBLIC_DAARI_API_URL=https://your-daari-api-host
   ```

   Managed cloud requests use the trusted API origin baked into the app, rather than the editable private-beta safety server. Rebuild after changing public values. Production app config now requires managed-account variables and rejects a secret key in the publishable-key field.
6. Configure the model key, provider billing limits and live AI evaluation as described in [AI-CLOUD-RELEASE.md](AI-CLOUD-RELEASE.md). Account setup alone does not enable the model.
7. Publish an accurate privacy policy and a support page. Review email collection, geographic destination data, provider processing, account deletion and backup retention in store disclosures. Sign, test on physical devices, and use internal tracks/TestFlight before public rollout.

## Local verification and acceptance tests

`npm run test:api` runs the actual migration in PGlite, a local PostgreSQL runtime. It checks cross-user row isolation, rejected direct/anonymous writes, malformed backup rejection, revision conflicts, server-only AI quotas and cascading deletion. This is stronger than checking SQL text, but it is not a deployed Supabase gateway or email-delivery test.

`npm test --prefix mobile` checks mocked OTP verification, refresh rotation under concurrent calls, rejected/transient refresh handling, sign-out while offline, rejection of secret keys and crash-safe secure-session writes. HTTP adapter tests check remote identity validation, secret separation, deletion target ownership and quota/error handling.

Before marking public authentication ready, record staging results for:

- New email verification and returning-user sign-in, expired/wrong codes, resend limits and production SMTP delivery.
- Expired access tokens, refresh rotation, offline/reconnect, sign-out and session revocation.
- Two physical phones signing in as the same user, backup/restore and a stale-revision conflict.
- Two different accounts unable to access each other's rows through direct REST requests.
- Account deletion from the app removing auth identity, backup and per-user quota records, including behavior on another signed-in phone.
- Provider outage, missing migration, quotas, secret rotation, database backups and tested restoration.

## Official references

- Email OTP and both email templates: https://supabase.com/docs/guides/auth/auth-email-passwordless
- Row-level security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Publishable versus secret keys: https://supabase.com/docs/guides/getting-started/api-keys
- Session lifecycle: https://supabase.com/docs/guides/auth/sessions
- User deletion: https://supabase.com/docs/reference/javascript/auth-admin-deleteuser


## Verification recorded on December 18, 2026

- Passed: 37 backend/database tests, 56 native unit tests, 7 web unit tests and 38 browser checks (138 tests total), plus TypeScript.
- Passed: Android and iOS Hermes JavaScript exports.
- Passed: clean Android ARM64 release assembly using development signing, followed by a fresh bundle/package pass for the final source. All 63 native source/config files match the clean checkout.
- Passed: APK v2 signature verification and `zipalign` with 16 KiB native-library page alignment. Artifact: `mobile/builds/daari-android-test.apk` (34,583,763 bytes). SHA-256: `c9802e8dfb94c88167742da5a8b343d6cfeb4ceffae10fe2f05aa13793febd97`.
- Passed: installation and cold startup in the API 37 ARM64 emulator; AI form rendered and submission remained disabled without a request and consent. No real emergency actions, messages or AI calls were made. Preview: `mobile/builds/managed-journey-preview.png`.
- Passed: updated Render Blueprint validation against Render’s official schema.
- Still unverified: live Supabase/SMTP, live AI inference, cross-device cloud acceptance tests, production hosting/signing, physical-device background alerts and App Store review. No iPhone IPA was produced; the previously recorded Xcode/CoreSimulator mismatch remains unresolved.

The APK has no provider credentials baked in. The managed-account screen appears when the public Supabase build variables are configured and the app is rebuilt. Without them, the test app keeps the private-beta setup path. Do not distribute this development-signed APK as a public production release.


## External deletion and release resources

The companion now provides `/delete-account` for managed-account deletion after uninstalling the app, plus `/privacy` and `/support`. A read-only deployment diagnostic and operator/retention configuration are documented in [RELEASE-HARDENING.md](RELEASE-HARDENING.md). Live service configuration and acceptance tests remain required.
