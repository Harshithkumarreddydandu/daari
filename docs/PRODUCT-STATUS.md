# Product iteration — December 14, 2026

The web app now uses a forest-green, limestone and lime visual system with larger controls, clearer text, rounded cards and a responsive community feedback section. Native Android/iPhone source now separates Journey, Places, History and Settings with an accessible bottom tab bar. Destination selection returns to Journey; choosing a place still requires explicit alarm setup.

## Backend

Run `npm start` (Node 20+). Default address is http://localhost:4173. `PORT` and `HOST` configure the listener. Use a reverse proxy with HTTPS for a public deployment.

- `GET /api/health`: process health.
- `GET /api/places?q=Hyderabad`: case-insensitive search over 37 built-in city shortcuts, not street-address geocoding.
- `GET /api/coverage`: explicit capabilities and zero verified transit feeds.
- `POST /api/feedback`: JSON `{ "category": "idea", "message": "At least ten characters" }`. Categories: idea, issue, coverage. Messages: 10–2000 characters. Maximum body: 8 KB. Five attempts per minute per socket IP, same-origin browser submission, no CORS permission.

Feedback is appended to `data/private/feedback.jsonl`, excluded from version control and inaccessible through the static server allowlist. No email, account, IP or location is stored in feedback records. Feedback is stored on the local server only; there is no staff notification or dashboard. Back up the directory if needed and define retention before public launch. Rate limits are process-local; a multi-instance public deployment needs a shared limiter, durable database, monitoring and operational controls. Behind a proxy, the socket-based limit applies to the proxy; forwarded headers are intentionally not trusted.

`npm run test:api` checks coverage, search, validation, origin rejection and unknown endpoints. Existing web and native test suites remain available.

## Work still required for a public product

Street-address search and production maps need a chosen provider. Verified bus routes need current licensed feeds and an import/routing service. User accounts and cloud sync are not implemented. Physical Android/iPhone background-alert validation, iOS signing/build, production Android signing, accessibility testing with assistive technology, privacy/retention policy, hosting and store distribution remain release work. UI changes are not proof of alarm reliability. No live nationwide bus service is claimed.

## Verification of this iteration

Web build, TypeScript, seven web unit checks, seven native unit checks, API tests and all 24 desktop/mobile Chromium checks passed. Desktop and phone web layouts were visually inspected. A browser feedback submission was confirmed on disk and its test record removed. Android ARM64 standalone APK rebuilt successfully and passed APK signature verification; installed and launched in the API 37 emulator. The refreshed native Journey screen was visually inspected. These checks do not establish physical-device alarm reliability. The Expo build emitted a Node 20 support warning; use Node 22.13+ for subsequent native builds.

## India-first destination selection and emergency help

The website now opens the India map by default. Select any coordinates on the map, including places outside city shortcuts; open that point in native Daari for explicit alarm setup. The old Hyderabad stop planner remains a clearly named Sample bus demo (`?sample=1`), separate from destination selection. Arbitrary place-name/address search and verified transit routing are still not connected.

Web SOS dialog and native SOS tab support a locally saved trusted contact, deletion, call handoff, editable SMS preview, a one-time permission-based location snapshot with timestamp, and external nearby-hospital search in Google Maps. Native also supports the system share sheet. No contact/location is sent to the Daari backend. Location appears only in the editable message draft until the user sends it through another app. A prepared draft can become stale; refresh it when needed. SOS actions never claim message delivery, ambulance dispatch or hospital acknowledgement.

112 is the India emergency calling shortcut, verified against the Ministry of Home Affairs ERSS page: https://www.mha.gov.in/emergency-response-support-system-erss . Calls and SMS require a capable device and network; actual handoff/delivery must be checked on physical devices. Hospital search is external and does not establish emergency capacity, opening hours or a verified contact channel. Automated hospital messaging requires partner onboarding, verified receiving endpoints, consent, delivery/acknowledgement handling and an operational escalation service; it is not implemented.

## Emergency safety expansion — December 14, 2026

This section supersedes the earlier single-contact/basic-SOS boundary. Web/native now implement multiple contacts, primary/edit/remove actions, optional medical profiles with explicit sharing choices, persisted cancellable manual SOS and incident history. Native emergency records/tokens use SecureStore; web storage remains local browser storage. Native global SOS banner keeps cancellation and Call 112 available while location is pending.

Added encrypted single-process safety backend with private device enrollment, contact-verification gateway adapter, durable/idempotent alert jobs, signed delivery callbacks, resolution notices, account deletion, expiring live-journey capability links and viewer acknowledgement. Native publishing is tied to active journey fixes; expiry and stale labels remain explicit. Gateway credentials and verified contacts are required for actual automatic messages. No production gateway is bundled or connected.

Opt-in native possible-accident monitoring is experimental and foreground-only. It uses motion/rotation and recent GPS movement/stopping signals; unanswered 30-second countdowns attempt backend contact escalation only with prior backend consent. Background sensors, validated crash detection and agency dispatch are not implemented. Local notification delivery/audibility and physical-device behavior remain unverified.

Added optional licensed-provider adapters for address search, road route estimates, hospital directory, production raster tiles and verified regional ambulance records. Source registries ship empty; directory listings do not establish emergency capability. Authorized police/ambulance receiving adapters exist separately from the manual 112 handoff and require operational onboarding.

Setup, API contract, data migration/retention, integration dependencies and release boundaries: [Emergency safety implementation](EMERGENCY-SAFETY.md). These Node routes have not been deployed to the separate hosted Worker website. No real emergency calls/messages were made during checks.

Expansion verification: 7 web unit + 21 backend + 16 native unit + 34 desktop/mobile browser checks passed; TypeScript passed. Android ARM64 clean build/signature verification passed, with 26 native source/config files matching the clean checkout. API 37 emulator confirmed startup, SOS lifecycle/global cancellation and secure contact persistence across relaunch; test contact removed. iOS JavaScript export passed; signed iPhone build remains outstanding. New test APK: `mobile/builds/daari-android-test.apk` (development signing). No live service notification or dispatch was tested.

## Native iOS build continued after Xcode installation

December 14, 2026: regenerated the iOS workspace with the current emergency modules and installed pods. Xcode 27.2 Release simulator build passed for arm64/x86_64; installed and launched on iPhone 18 Pro / iOS 27.2 without Metro. Map tiles and an address-search result UI were observed. Artifact: `mobile/builds/ios-simulator/Daari.app`. TypeScript and 16 native unit checks passed. Interactive iOS SOS/contact tests remain unverified because UI automation access was blocked. The user selected simulator-only testing; physical signing/device validation remains outstanding. See [iPhone setup and simulator commands](IPHONE-SETUP.md).


## Dataset-backed destination search — December 18, 2026

The web app and `/api/places` now search 3,788 India populated places imported from the original GeoNames cities15000 archive. Search handles alternate names, local scripts, accents and bounded typos using deterministic lexical-ranking-v1, with population tie-breaking. It is not a trained ML model. Results show at most 24 city buttons on the web, retain the original default shortcuts, and announce result counts. Dataset attribution and licence links appear next to search. The bundled index works offline after app-shell installation.

`/api/coverage` exposes searchablePlaces, dataset provenance and searchModel alongside the existing city-shortcut count. `/api/places` now identifies its source as geonames-india. The import tool records the original archive hash and transformations. City coordinates may differ from the previous hand-written shortcuts. Native Photon search, experimental accident detection and zero verified transit feeds remain as described above. No native binary or hosted deployment was produced for this change.


## Native AI and cloud preparation — December 18, 2026

Native Journey now includes a consent-based AI trip draft card, backed by a server-side OpenAI Responses adapter with JSON-schema validation and GeoNames coordinate retrieval. Native Settings includes private cloud enrollment, encrypted manual saved-place backup/restore with revision checks, account deletion and privacy information. AI does not start alarms; the map and notification test remain required. Added persistent AI attempt quotas and a 12-case synthetic live evaluation harness. Real inference is not verified without credentials.

Added EAS production AAB/iOS profiles, public-provider configuration guards, a Render Docker/disk Blueprint, CI checks and release evidence checks. No accounts exist yet, no cloud deployment or store submission occurred, and public signup is not implemented. This is private-beta infrastructure preparation. See [AI and cloud release guide](AI-CLOUD-RELEASE.md) for exact setup, limitations and remaining gates.


## Managed-account continuation — December 18, 2026

Added optional Supabase email-code signup/sign-in, serialized secure-session refresh, account deletion, and per-user Postgres destination backups with cross-device restore. Native managed requests use the API origin embedded at build time; managed tokens are kept separate from private-beta safety tokens. Added an actual-migration PostgreSQL test using PGlite, in addition to mocked provider/auth tests. Public-account source now exists, but no Supabase project, SMTP sender or live deployment is configured. Details and acceptance gates: [MANAGED-ACCOUNTS.md](MANAGED-ACCOUNTS.md).


Managed-account verification: 138 backend/native/web/browser tests passed, TypeScript passed, both JS platforms exported, and the updated development-signed Android ARM64 APK passed signature/alignment checks and API 37 emulator cold startup. Source/checksum details and live-service limits are recorded in [MANAGED-ACCOUNTS.md](MANAGED-ACCOUNTS.md). No real provider account, production deployment or store submission was created.


## External account controls and operational hardening — December 18, 2026

Added email-verified managed-account deletion at `/delete-account`, public privacy/support resources with explicit development-state notices, an allowlisted public-configuration endpoint and a read-only deployment diagnostic. Added server request limits/graceful shutdown and a shared cloud-provider timeout budget. Backend/database/runtime tests (41) and desktop/mobile browser checks (50) passed. Native source/APK is unchanged in this continuation. No live provider or store deployment was made. See [RELEASE-HARDENING.md](RELEASE-HARDENING.md).
