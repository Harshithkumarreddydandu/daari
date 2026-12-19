# Release hardening and external account controls

December 18, 2026. This continuation prepares the public resources and operational checks needed around the native app. It does not deploy a service or certify store compliance.

## External account deletion

`GET /delete-account` is an external managed-account deletion page. It works without installing Daari. Its flow:

1. Read safe public configuration from `/api/public-config`.
2. Request an email code from Supabase with `create_user:false` so this page does not create a new account.
3. Verify the code and hold the access token only in browser memory. No access/refresh token is written to localStorage, sessionStorage or a URL.
4. Explain the deletion scope and require an explicit confirmation checkbox.
5. Call the existing authenticated `DELETE /api/cloud/account` endpoint. The backend obtains the identity from Supabase and deletes that identity, rather than accepting a requested user ID.

Cancellation, navigation and reload clear browser verification. A timeout, provider error or malformed result is not reported as successful deletion. The page does not delete local phone data or recall sent messages. Provider backups are subject to the operator's published retention terms.

The external page applies to managed accounts. Private-beta safety records remain separate and still use the in-app beta deletion path. Do not present this page as covering all beta data or distribute those beta account features publicly until their release/deletion scope has been reviewed.

Google Play requires an external deletion resource as well as an in-app deletion path for apps that support account creation. Apple requires in-app initiation and a straightforward deletion process. These pages support those workflows; their presence is not an approval guarantee.

## Privacy and support resources

The server now serves:

- `/privacy`: technical privacy notice describing device data, managed accounts, backups, AI, provider processing, feedback, location and private-beta services.
- `/support`: operator contact, account recovery/deletion links and alert troubleshooting.
- `/delete-account`: managed-account verification and deletion.

These pages are outside the offline cache and use `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and a Content Security Policy that disallows inline scripts, framing, arbitrary forms and base URL changes. Public API configuration has a fixed allowlist. It exposes only the intentionally public Supabase publishable key, its origin and operator details; server, model, gateway and encryption secrets are not included.

Pages show an explicit development notice until all public operator fields are set. Required server environment values:

```text
DAARI_OPERATOR_NAME=
DAARI_SUPPORT_EMAIL=
DAARI_POLICY_EFFECTIVE_DATE=YYYY-MM-DD
DAARI_BACKUP_RETENTION_NOTICE=
```

Publish actual active-data retention and provider-backup deletion windows in the retention notice. Do not invent dates or claim immediate deletion from provider backups. Review the deployed providers, logging, operator identity, policy text and support workflow before public release. The app already has manual privacy-review gates.

After deployment, configure the native privacy/support URLs to the hosted `/privacy` and `/support` resources, and put the hosted `/delete-account` URL into the relevant store account-deletion field. Never use localhost or placeholder domains in store metadata.

## Deployment diagnostic

```sh
npm run check:cloud -- https://YOUR-API-HOST
```

The diagnostic checks process health, managed account configuration, operator/retention configuration, privacy/support/deletion resources with CSP headers, and rejection of unauthenticated account requests. To also check an already-created staging account and the backup migration, set `DAARI_SMOKE_ACCESS_TOKEN` privately in your environment and rerun it. Do not paste tokens into chat or pass them in a URL.

All requests are read-only. The diagnostic does not request email, call a model, modify backups, delete an account or send emergency messages. It does not print the token, identity, destinations or raw provider errors. Redirects are rejected, request bodies are bounded to 256 KiB and each response has an eight-second timeout. A passing diagnostic still does not establish email delivery, database isolation, physical-device alert reliability or legal compliance.

Local HTTP is available only with `--allow-local`, for localhost addresses. `docs/cloud-readiness.json` records the current local result. It correctly reports **not ready** because managed credentials, operator details and a staging user are not configured. There is no live deployment.

## Runtime behavior

The Node server now bounds incoming header/body timeouts, supports an ephemeral port for smoke tests and drains HTTP requests on SIGTERM/SIGINT. It stops claiming new background safety jobs and waits for the current job batch, with a 25-second shutdown deadline. If that deadline is reached, the existing persisted leases and gateway idempotency contract remain necessary for safe recovery on restart. This is not exactly-once delivery or proof of messaging-provider reliability.

Cloud provider requests share a 14-second request budget, in addition to individual auth/model timeouts. This prevents sequential provider timeouts from accumulating indefinitely. Existing consent, quota, authentication and response validation checks remain in force.

## Verification

- 41 backend/database/runtime tests passed, including public-configuration secret exclusion, read-only/redacted diagnostics and graceful SIGTERM shutdown.
- 50 browser checks passed across desktop and mobile viewports. New checks cover unconfigured service behavior, OTP verification, disabled deletion before confirmation, cancellation/reload, provider failure, safe text rendering and viewport overflow.
- Existing native source and Android APK are unchanged in this continuation. The earlier native tests, Android build/signature/emulator checks and Android/iOS JS exports remain the recorded evidence for those files.
- No live email, model inference, production deletion, cloud deployment or store submission occurred.

## Official references

- Google Play external/in-app deletion requirement: https://support.google.com/googleplay/android-developer/answer/13327111
- Apple account deletion guidance: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion
- Managed accounts, migration and staging acceptance: [MANAGED-ACCOUNTS.md](MANAGED-ACCOUNTS.md)
