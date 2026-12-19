# Daari native AI and cloud release

December 18, 2026. The product is the React Native Android/iPhone app in `mobile/`. The website is a companion. This iteration adds working native UI, authenticated API code, deployment configuration and store build profiles. It includes private-beta and managed-account setup paths, and has not been approved for either public store. See [managed accounts](MANAGED-ACCOUNTS.md) for the newer Supabase/Postgres implementation.

## What the AI does

The native Journey screen includes an AI trip card. Example: “I’m going to Hyderabad by train. Alert me 2 km before.” A server-side OpenAI Responses API request extracts destination search terms, travel mode and an explicit alert distance. Default model: **gpt-6.1-terra**, configurable through `OPENAI_TRIP_MODEL`. A replacement must support Responses JSON-schema output and `reasoning.effort=none`; rerun live evaluation after changing it. Strict JSON-schema output is validated again against app rules. Refusals, incomplete results, errors and malformed responses fail without creating a trip.

Destination coordinates are retrieved from the bundled 3,788-place GeoNames India dataset. The model does not supply coordinates. This is a language model plus grounded geographic retrieval, not a custom trained crash detector. City results are labelled as city centres. The user reviews a result in the native map, chooses the exact stop, reviews distance, tests the notification and explicitly starts tracking. Cancelling the map discards the AI draft. AI never arms an alarm, dispatches help, estimates arrival from minutes, or invents transit services.

The first version of AI retrieval covers Indian cities. Existing native Photon search and map pins still support worldwide destinations. Exact station/house/street search is done in the map picker. No verified transit feed is connected.

## Architecture and data

```mermaid
flowchart LR
  Phone[React Native Android / iOS] -->|HTTPS + device bearer token| API[Node cloud API]
  API -->|Text only, store false| AI[OpenAI Responses API]
  API --> Geo[GeoNames city index]
  Phone -->|Email code| Auth[Supabase Auth]
  API -->|Per-user access| DB[Postgres saved places + quotas]
  API --> Store[Private-beta encrypted safety store]
  Phone --> GPS[On-device GPS alarm engine]
  Phone --> Maps[Configured maps and place search]
```

API keys and encryption secrets are server-only. Native credentials use SecureStore. Optional encrypted backup stores up to 50 saved destination labels, coordinates and alert settings; arbitrary extra fields are stripped. Backup writes require explicit consent and the current revision. Concurrent edits receive HTTP 409. Restore merges into local saved places and leaves history and an active alarm intact. This is manual backup/restore for one device session, not cross-device account sync.

The earlier private-beta safety accounts use invitations and expire after 30 days. The newer managed cloud path uses Supabase email OTP, recoverable user accounts and a per-user Postgres backup store. It includes sign-out, token rotation, revision checks, database quotas and account deletion; it has not been activated or validated against a real project yet. See [managed-account setup and acceptance tests](MANAGED-ACCOUNTS.md). Managed accounts cover AI and destinations; emergency alerts and live sharing remain separate private-beta services.

The encrypted private-beta file store still requires one process and one durable disk. Managed destination backups and AI quotas use Postgres and do not depend on the file store. Scaling the complete application also requires replacing the remaining file-based emergency/feedback stores, shared rate limiting and operational validation.

`POST /api/ai/trip` requires an authenticated managed-user JWT or, in private-beta mode, an unexpired device bearer token, explicit per-request consent and 3–500 characters. Only submitted text goes to OpenAI. Local contacts, GPS fixes, history and backups are not included in AI calls. Daari does not persist prompt text or raw model responses. `store:false` does not override provider abuse-monitoring or retention policies. Configure those policies and explain them in the published privacy policy.

Persistent quotas reserve requests before provider calls: 20 attempts per device/day, one attempt per 3 seconds, and 200 attempts per deployment/day by default (`AI_DAILY_REQUEST_LIMIT`). Failed provider calls count. Output is capped at 500 tokens, input at 500 characters and provider timeout at 12 seconds. Also set provider-side billing caps. No live inference or model accuracy evaluation has been run without a key.

## Local verification

Use Node 22.13+ (the local Homebrew Node 22 is available).

```sh
npm ci
npm run build
npm test
npm run test:api
npm ci --prefix mobile
npm run typecheck --prefix mobile
npm test --prefix mobile
cd mobile
npx expo export --platform all --max-workers 2 --output-dir /tmp/daari-export
```

CI repeats these checks plus browser tests. Mocked provider tests establish schema, consent, authentication, quotas, rejection and grounding behavior; they do not establish real model quality. `data/evaluations/trip-intents.json` contains 12 synthetic, manually labelled cases, including Telugu, missing information, bounds, station ambiguity and instruction injection. It is an evaluation set, not training data. After setting a restricted server-side key and a billing cap, explicitly run:

```sh
node --env-file=.env tools/evaluate_trip_ai.mjs --live
```

This makes 12 billable requests. Review failures and expand the evaluation set before enabling AI. Do not report the mocked tests as an AI accuracy score.

## Cloud deployment once an account exists

The prepared `render.yaml` uses a Docker web service with a persistent disk and one instance. Render is an example deployment target; no Render account, hosted service or cost commitment was created. The existing Docker Compose/Caddy setup remains an alternative. Docker image build was not verified in this session because the local Docker daemon is stopped.

1. Put the project in a private Git repository. Create a Render account and import its Blueprint. Review its instance and disk costs before provisioning.
2. Set `SAFETY_PUBLIC_ORIGIN` to the exact hosted HTTPS origin, `SAFETY_ENCRYPTION_KEY` to 32 cryptographically random bytes encoded as 64 hex characters, and `SAFETY_ENROLLMENT_CODE` to a strong private invitation code of at least 16 characters. Use a secret manager; never put values in source or the mobile app. Back up the encryption key separately and securely.
3. Add a restricted `OPENAI_API_KEY`, run live evaluation, then set `AI_TRIP_ENABLED=true`. The Blueprint starts with AI off. Contact messaging and emergency dispatch remain disabled without their separate integrations.
4. Verify `/api/health`, `/api/cloud/capabilities`, device enrollment, unauthorized access rejection, encrypted backup persistence after restart, deletion and recovery from encrypted disk backups. Configure uptime alerts, billing alerts, log retention, incident response and disk monitoring. Health checks establish process health, not provider availability.
5. Configure `EXPO_PUBLIC_DAARI_API_URL` to the hosted origin and select licensed production map tiles and Photon-compatible search. Device Settings → Your Daari cloud can connect an invited test device. Keep beta invitations private.

The Render plugin can help provision this later, but no plugin connection is required to edit or run this code.

## Native store builds

`mobile/eas.json` has development, preview APK, iOS simulator and production store profiles. Production builds use Android App Bundles and physical-iOS archives with remotely incremented build numbers. `.easignore` omits generated native folders so EAS runs a fresh prebuild. Existing local native build folders are still usable for development. Package version is 0.3.0; production signing is not configured yet.

After creating Expo and store accounts:

1. Use the pinned EAS CLI (`npx eas-cli@28.5.0 login`, then `npx eas-cli@28.5.0 init` from `mobile/`) and set the real `EAS_PROJECT_ID`.
2. Set the public build variables in Expo’s production environment: HTTPS API origin, licensed map template and attribution, production Photon-compatible search endpoint, published privacy policy and support URLs. `mobile/app.config.js` rejects missing values, credential-bearing URLs, public demo map/search endpoints and an invalid Expo project ID for production builds. This validates configuration shape; it does not prove a provider licence or service availability.
3. Run `npm run release:check` in `mobile/`. It intentionally fails until configuration and manual evidence gates are satisfied. The `DAARI_*` flags are owner attestations, not automated proof. Collect physical-device results before setting them.
4. Run `npm run build:store:android` and `npm run build:store:ios`. Complete the provider signing steps in your own accounts. Review identifiers and signing ownership before uploading.
5. Use Play internal testing and TestFlight first. Complete screenshots, support details, age rating, privacy disclosures, Google Data Safety, location-permission declarations and review notes. Upload with `npx eas-cli@28.5.0 submit --platform android --profile production` and the iOS equivalent only when ready. No submission command has been executed here.

## Release evidence still required

- Real Android and iPhone tests: foreground/background, screen lock, force-close recovery, poor GPS, tunnels, battery saver, notification denial, Silent/Focus/DND, false arrivals, offline/reconnect and deletion. Simulator exports do not establish alarm reliability.
- Production cloud deployment, restricted API key, successful live AI evaluation, provider licences, published privacy/support pages and an operator contact.
- Live acceptance testing of managed authentication, the Postgres migration and cross-device recovery before general public rollout. The separate emergency-service invitation flow is for a controlled beta.
- Google background-location declaration, demonstration video and prominent disclosure; the native Start flow now shows an explicit location disclosure before OS permission requests. Review all SOS location-permission paths too.
- Apple/Google developer accounts, signing, store metadata and privacy review. Audit privacy manifests for included native SDKs; do not invent collected-data declarations.
- Keep experimental foreground accident monitoring out of validated crash-detection marketing. Emergency dispatch and medical capacity are not connected.

## Official references

- OpenAI model: https://developers.openai.com/api/docs/models/gpt-6.1-terra
- Structured outputs and error handling: https://developers.openai.com/api/docs/guides/structured-outputs
- Expo build profiles: https://docs.expo.dev/build/eas-json/
- Store submission: https://docs.expo.dev/deploy/submit-to-app-stores
- Version management: https://docs.expo.dev/build-reference/app-versions/
- Render Blueprint: https://render.com/docs/blueprint-spec
- Google background location: https://support.google.com/googleplay/android-developer/answer/9799150
- Apple review: https://developer.apple.com/app-store/review/guidelines/


## Verification recorded for this iteration

- Passed: TypeScript, 28 backend tests, 50 native unit tests, 7 web unit tests and 38 desktop/mobile browser checks (123 checks total).
- Passed: fresh Android and iOS Hermes JavaScript exports using Homebrew Node 22.23.1. These are bundles, not signed AAB/IPA files.
- Passed: Render Blueprint validation against Render’s official JSON schema. CI YAML parsed successfully. No cloud resources were created.
- Expected blocked status: production release preflight, because real provider URLs, accounts, public authentication and manual device evidence are missing.
- Blocked: full local iOS simulator build. Xcode reported CoreSimulator 1174.21.0 running against required build 1215.3.0; the stuck build was stopped. No newly built simulator app is claimed.
- Not run: live AI evaluation, real cloud restart/backup tests, Docker image build (daemon stopped), store signing/submission or physical-device tests.


## Managed-account continuation

A Supabase email-code account adapter, native sign-in/sign-out UI, secure token refresh, per-user Postgres migration, cross-device destination restore and account deletion are now implemented. This supersedes the earlier statement that public authentication had no implementation. The integration is still inactive without project credentials and requires live staging acceptance tests. Full details: [MANAGED-ACCOUNTS.md](MANAGED-ACCOUNTS.md).
