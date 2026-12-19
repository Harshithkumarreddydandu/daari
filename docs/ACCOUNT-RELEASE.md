# Account implementation and remaining live release work

Latest live progress is recorded in [LIVE-ACCOUNT-SETUP.md](LIVE-ACCOUNT-SETUP.md): the Supabase schema is now applied and public Expo configuration saved; SMTP and live acceptance remain pending. Earlier implementation notes below describe the state when originally recorded.

## Implemented in this continuation

- Branded account UI: create account, password login, email OTP, forgot password, numeric recovery code, new password, password visibility, OS autofill hints, accessible status and loading states, resend cooldown and immutable verification target.
- First-run account onboarding when managed auth is configured, optional guest continuation, and a persistent account shortcut. Ongoing alarms and urgent SOS bypass onboarding.
- Supabase password sign-up requires email confirmation. Passwords are transmitted over HTTPS directly to Supabase Auth; no raw password is stored in Daari's local library, secure session or application database. Supabase handles password storage and verification.
- Only session credentials and minimal identity are persisted in chunked SecureStore. Refresh operations are serialized. Recovery sessions cannot be used by the app's cloud adapter until the password update succeeds; unfinished recovery resumes after restart.
- Phone OTP sign-in and verified phone linking to an existing account. The country selector and phone validation reuse the app's international-number model. Backend accepts remotely verified email **or** phone identities; anonymous and unverified accounts remain rejected. RLS continues to use the authenticated user ID.
- Apple native sign-in on iOS with state and hashed nonce; system-browser Apple sign-in on Android using PKCE and a per-attempt callback marker. A callback must match the exact scheme/host/path and flow, with one authorization code and no token fragment. The verifier stays in memory; interruption requires starting over.
- Three branded Supabase email templates including the existing Daari logo.
- Manual cloud backup/restore remains explicit. Signing in on a second device opens the same provider account; restore brings its saved destinations onto that device. Active alarms, GPS history and emergency contacts do not sync.

## Configure before a connected build

1. Create/select the intended Supabase project, apply `supabase/migrations/202612180001_managed_cloud.sql`, and configure backend and native public URLs/keys as in `MANAGED-ACCOUNTS.md`.
2. Enable email/password authentication, signups and **Confirm email**. Configure a production SMTP sender and install all three templates from `supabase/templates/README.md`.
3. Enable phone auth and configure a supported SMS provider, sender registration required for the target countries, spending/rate limits and abuse protection. Set `EXPO_PUBLIC_DAARI_PHONE_AUTH_ENABLED=true` in the native build only after verification. Set `DAARI_PHONE_AUTH_ENABLED=true` on the backend to expose the SMS option on the external account-deletion page. These switches do not configure an SMS provider themselves.
4. Enable Apple in Supabase. For native iOS, register `com.daari.journey` with Sign in with Apple in the developer account and configure the correct audience. For Android/browser flow, configure Apple's Services ID, approved domain, Supabase callback URL, and provider credentials. Allow `daari://auth/callback` with its flow query in Supabase redirect URLs. Verify the exact redirect matching configuration against a staging build. Apple browser credentials require lifecycle/rotation monitoring. Set `EXPO_PUBLIC_DAARI_APPLE_AUTH_ENABLED=true` after real-provider acceptance tests.
5. Use the same sign-in method on every device. Link a phone **from the existing signed-in account** before using it as an alternative. Independently creating phone/email accounts does not merge their data. Apple Hide My Email may produce a separate identity; never promise identity merging based on a display email. Existing distinct accounts require a separate verified account-migration process.
6. Keep `EXPO_PUBLIC_DAARI_PRIVATE_BETA=false` in public builds. An unconfigured app displays the new account design with disabled server actions and explains the missing connection; local journey features remain available.
7. Rebuild with Node 22.13+ after changing public environment variables or native plugins. This continuation adds Apple Authentication/Web Browser native modules; an old APK cannot exercise them.

## Required live acceptance evidence

- New verified signup; returning password and email-code login; incorrect/expired/resent codes; unknown-email recovery response; successful recovery and old-password rejection. Confirm provider behavior for other existing sessions after reset/deletion.
- Same account on two physical devices; back up on one, restore on the other; stale revision handling and cross-account isolation through the real Supabase REST gateway.
- SMS delivery, throttling, verified phone linking, phone-only login, number-conflict rejection and in-app/external deletion of phone accounts.
- Native Apple sign-in including repeat sign-in and Hide My Email; Android browser PKCE, cancellation, interruption and forged callback rejection; cross-device identity behavior.
- Full account deletion through every enabled identity, including the Apple-only support/deletion path. The web deletion page supports email and configured phone OTP; Apple-only users can delete in the app. Provide a verified operator support path for external Apple-only deletion requests before public release.
- Provider outage, SecureStore failures, offline sign-out, refresh rotation, session revocation and restored/reinstalled device behavior.
- Physical-device background GPS, locked-screen sound/haptics, battery saver, Android notification/background-location permission review, accessibility/font scaling and small-screen/keyboard layout.
- Accurate privacy and Play Data Safety disclosures, operator/retention details, external deletion URL, production signing, store account setup, internal-track testing and applicable Play Console testing requirements.

No live Supabase project, SMTP/SMS delivery, Apple credentials, public host or store submission was configured by editing this code. Do not claim store readiness until the deployment and physical acceptance evidence exists. `npm run release:check --prefix mobile` intentionally retains the release gates.

## References

- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/phone-login
- https://supabase.com/docs/guides/auth/social-sign-in/auth-apple
- https://supabase.com/docs/guides/auth/sessions/pkce-flow
- https://docs.expo.dev/versions/latest/sdk/apple-authentication/

## Verification recorded for this continuation

- 69 native unit tests, 42 backend/database tests, 7 web unit tests and 52 browser checks passed (170 total). Auth-provider responses are mocked; database checks use local PostgreSQL/PGlite. These do not demonstrate live email/SMS/Apple delivery or physical-device behavior.
- TypeScript passed. Updated Android ARM64 Release APK assembled from clean dependencies; final app/config/src match the build checkout. APK v2 signature and 16 KiB alignment passed. Development signing only.
- Final iOS Hermes export passed. The previously built iOS Simulator app was not rebuilt with these new native modules; it is not evidence for the new Apple native sign-in flow.
- APK: `mobile/builds/daari-android-test.apk`, 41491741 bytes. SHA-256: `161cdbd4f0c82a4668fda3a9236df8569ee7c7a69f7628e10c74721a8bd5e1bf`.
- Live configuration and release checks remain blocked as documented above. No physical device was connected.
