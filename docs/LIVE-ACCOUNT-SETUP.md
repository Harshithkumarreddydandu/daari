# Live account setup — December 18, 2026

## Subsequent live verification — December 19, 2026

This supersedes the older SMTP-blocked status below. The existing Chrome profile now has a signed-in Brevo account with a verified Daari sender. Supabase SMTP is enabled with the Brevo relay on port 587, sender name Daari and a stored hidden password. No credential was revealed, changed or copied into source during this verification.

The signup subject is branded and its preview instructs the recipient to enter a verification code in the app. Login and password-recovery previews both contain `{{ .Token }}` and their respective Daari subjects. These templates were already saved; they were inspected without modification. Configuration does not establish inbox delivery or successful account recovery.

The authenticated Expo CLI confirmed the existing production project has its project ID, Supabase origin and publishable key. Read-only live checks returned HTTP 200 for Auth settings (email enabled, signup allowed, phone/Apple disabled) and HTTP 401 for anonymous backup access. See `live-identity-readiness.json`. No email was sent, account created or password reset performed.

Remaining live gates: email delivery and full account acceptance, hosted Node API/server credentials, production map/search providers, published operator/support/retention details, physical-device tests and store signing/submission. The Render dashboard currently requires sign-in; no hosting service or billing commitment has been created.

## Confirmed live changes

- Opened the existing signed-in Supabase account in Chrome. Its sole project had no public tables before the Daari migration.
- Project reference: `xfdrszbjucgrevgcxwqi`; region: West EU / Ireland. Project origin: `https://xfdrszbjucgrevgcxwqi.supabase.co`.
- Applied the contents of `supabase/migrations/202612180001_managed_cloud.sql` through the SQL editor, within a transaction. The dashboard reported success.
- A subsequent catalog query returned `daari_ai_daily_usage`, `daari_ai_user_usage` and `daari_place_backups`, each with row-level security enabled.
- Dashboard confirmed new-user signup ON, email confirmation ON, Email provider ENABLED; Phone and Apple providers DISABLED. Anonymous sign-in remains OFF.
- Saved the matching `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the existing Expo project's production environment. Only public app values were used; no database password or service secret was placed in Expo.
- Existing companion Site was confirmed public and owned by the user: `https://daari-india-journeys.rightfield32.chatgpt.site`. Source access was opened read-only for deployment inspection. No new website version was published in this continuation.

## Current concrete blocker

Supabase's live Emails dashboard says **“Set up custom SMTP to edit templates”** and **“Emails will be sent using the default templates. Set up custom SMTP to edit their subject and body.”** The alternative shown is a Pro upgrade or a custom Send Email hook. No upgrade, billing commitment, email hook or SMTP credentials were configured.

The prepared native flows expect numeric email codes; do not distribute a connected build until the signup, OTP and recovery templates are installed and delivery is verified. Templates are in `supabase/templates/`.

The owner needs to identify their sender domain and email provider, or complete sender-provider onboarding. Secrets must be entered privately in the provider/Supabase configuration, not posted in chat. Phone OTP additionally needs an SMS provider; Apple needs its developer/provider configuration. Backend hosting still needs the managed service configuration, with its secret kept server-side.

The existing Android APK is still the previously verified development-signed, unconfigured test build. Saving Expo production values does not modify that APK. No new physical-device, live-email/SMS/Apple or cross-device acceptance results are claimed.

## Additional live checks and sender onboarding

- Supabase `/auth/v1/settings` returned HTTP 200: Email enabled, phone/Apple disabled, signups allowed.
- Anonymous REST access to `daari_place_backups` returned HTTP 401; no backup records were exposed by this check.
- Owner confirmed they do not have a sender service/domain and requested setup help.
- Opened Brevo's official free registration page in Chrome. The page states no credit card is required and that signing up accepts Brevo's Terms of Use and Privacy Policy. No account was created and no terms were accepted; action-time owner confirmation is required before proceeding with Google signup.
- Brevo offers temporary provider-domain sender rewriting for unauthenticated/free sender addresses. This can support initial setup, but a user-owned authenticated sending domain remains the professional production path. No delivery guarantee is claimed.
