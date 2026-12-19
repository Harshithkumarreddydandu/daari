# Daari emergency and journey safety implementation

December 14, 2026. Development implementation; not a validated emergency response product. No real emergency service or trusted contact was called or messaged during validation.

## Available in source

- Web and native: up to ten trusted contacts, one primary, editing/removal, phone/SMS handoff, editable SOS, English/Telugu SOS message text, optional user-provided medical profile and separate medical/location sharing choices.
- Manual SOS: five-second cancellable countdown, persisted incident ID/type/timestamps, activation/resolution history, location timestamp/accuracy, immediate independent Call 112. Native also has a global countdown banner, send-now action and a last-known-location fallback. Web location failure keeps an existing timestamped preview; it does not fabricate a fresh fix.
- Native nearby lookup: after an SOS activates, if the user has already enabled location sharing, Daari automatically requests a fresh location and searches available nearby directories (Google Places hospitals when configured; map-directory police/ambulance and other listings). Results appear under Nearby Help. These are unverified listings, not dispatch recipients; the user must choose a number and place the call. Location permission, connectivity, provider coverage and app execution are required.
- Native emergency data uses chunked SecureStore records with a manifest committed after chunks; the old single contact is migrated and removed after successful persistence. Web uses local browser storage, which is readable by anyone with access to that browser profile. Neither platform uploads emergency profiles automatically.
- Connected alerts: device capability sessions, consented profile/contact upload, gateway-backed contact verification, durable alert jobs, idempotency, three maximum attempts, distinct queued/provider-accepted/delivered/failed/unknown/acknowledged states, signed callbacks, and resolution updates. A separate opt-in can automatically queue alerts to verified trusted contacts when an SOS is activated (native and web); this never calls or dispatches police, ambulance, or hospitals. Provider acceptance does not establish delivery or dispatch.
- Native journey sharing: explicit consent, 60-minute capability link, upload on native journey fixes at most every 30 seconds, 30-minute local check-in notification request, viewer acknowledgement, revocation and expiry. The share page refreshes every 15 seconds and labels stale locations. Acknowledgement identifies a link holder, not a verified person. Notification permission/settings control reminders.
- Experimental native possible-accident heuristic: opt-in accelerometer + gyroscope + recent accurate GPS movement/stopping signals, 30-second response countdown and optional previously authorized backend contact escalation. A phone drop or braking alone does not meet the implemented heuristic. This is not a validated crash classifier.
- Provider adapters: Mapbox address search/road ETA, Google Maps hospital directory, configurable source-verified regional ambulance contacts, licensed raster tile configuration, existing hospital receipt protocol, and a separate authorized police/ambulance receiving adapter.

## Explicit boundaries

Accident sensors run only while the app is visible. Backgrounding stops sensor monitoring and requires explicit restart; this is not locked-screen crash detection. JavaScript countdown progress resumes from timestamps, but execution while suspended is not promised. Countdown alerts resumed over two minutes late are cancelled rather than newly escalated. Automatic trusted-contact escalation requires a verified backend contact, a connected gateway and separate explicit enablement. It does not notify emergency agencies. No detection, audible notification, rescue or dispatch guarantee is made.

## Vehicle airbag and crash-event integration — not implemented

Daari does not connect to vehicle buses, airbag control units, OEM connected-car accounts, or third-party telematics services. It cannot detect airbag deployment. The phone-sensor heuristic described above is not a substitute for an authenticated vehicle crash event. There is no generic interface that works with every make/model, and no vehicle-provider or authorized Indian emergency-dispatch partner is currently configured. Nearby directory listings are not dispatch recipients.

Do not enable unattended responder alerts until a specific vehicle-data source and a receiving service are approved and operational. A future implementation must use provider-specific adapters behind a provider-neutral event boundary; authenticate and freshness-check provider events; bind each vehicle to its owner's explicit consent and emergency profile; deduplicate events by provider event ID; validate event time and location; and record separate states for received, queued, accepted, delivered, and acknowledged. It must route only to a contracted, authorized dispatch endpoint—not call every nearby listing—and must provide a truthful fallback when a provider, signal, network, or receiver is unavailable. Any recipient calling or contact sharing requires its own consent and must not be inferred from vehicle pairing. Test with provider sandboxes and consenting test recipients; never test against live emergency numbers or agencies.

Until those prerequisites are met, the app must describe vehicle-airbag detection and automatic police/ambulance dispatch as unavailable. The existing experimental foreground phone heuristic and manual SOS/112 actions remain separate features and do not imply vehicle integration or dispatched help.

Destination alarms retain existing native background-location logic and platform limits. Powered-off devices cannot operate. iOS sound obeys Silent/Focus; no Critical Alerts entitlement is supplied. Physical-device sound, screen-lock behavior, false-alarm rates and battery consumption remain release gates.

Live sharing is limited by native journey location delivery. Ending/triggering a journey stops publishing and attempts remote revocation. If offline, the link can retain the last recorded location until server revocation or expiry; its timestamp remains visible. Reopen Journey to retry revoking a retained reference. Previously viewed locations or messages cannot be recalled.

Backend profile/contacts and local profile/contacts are separate, explicit copies. Upload edits/deletions to update the backend, or delete backend records separately. Current local medical/location choices can narrow the backend choices on an alert. Deleting an uploaded contact cancels its queued jobs; an already in-flight or delivered request cannot be recalled. Disabling automatic escalation prevents future automatic incidents; resolve existing incidents separately.

No production provider credentials, verified hospital/agency receiving partners, or regional ambulance records are included. “Not connected” is a real unavailable state. Nearby directory hospitals are not verified emergency receivers. No emergency agency dispatch API is assumed, and no dispatch confirmation UI is fabricated. Police, ambulance and hospital calls use platform call handoffs; simultaneous unattended calls are not implemented.

Verified nationwide transit feeds, bus/train/motorcycle routing, live vehicle feeds, public account recovery, production-scale infrastructure, complete app-wide translation/voice selection and physical-device validation remain outstanding. Existing native device geocoding remains available. Configurable provider integrations need their licences and credentials before live validation.

## Node deployment and data migration

Use Node 20+ for the server and Node 22.13+ for Expo builds. Copy `.env.example` to a private environment configuration and inject it through your process manager, or run Node with `--env-file=.env`. `npm start` alone does not load `.env`. The native build reads Expo public environment variables; use `mobile/.env.example` and rebuild. No secret key belongs in an `EXPO_PUBLIC_*` variable.

Configure `SAFETY_ENCRYPTION_KEY` as 32 random bytes encoded in 64 hex characters and a private `SAFETY_ENROLLMENT_CODE` of at least 16 characters. Generate and manage these outside logs. Without a valid encryption key, safety persistence and enrollment remain disabled; manual SOS works. Configure `SAFETY_PUBLIC_ORIGIN` to the exact HTTPS origin behind a trusted TLS reverse proxy. No forwarded-protocol header is trusted. Restrict direct access to the Node listener. Do not publish the enrollment code: this is private device enrollment, not public registration.

The first write automatically creates schema 1 at `data/private/safety-v1.enc`. It is an AES-256-GCM encrypted document database with atomic rename and serialized transactions. There are no existing cloud profile tables to migrate. Keep the key separately from encrypted backups; a missing or incorrect key fails closed. Startup does not overwrite unreadable encrypted data. Web/native local v2 formats migrate the legacy contact. Generated data is outside the static server allowlist.

Run exactly one Node process per data directory. The transaction queue and rate limiter are process-local. Multiple instances need a transactional database/shared limiter and an external worker. The five-second worker resumes persisted jobs, uses expiring claims and retries ambiguous gateway requests with the SAME idempotency key. Configure only gateways that guarantee idempotent sends for at least 24 hours. Do not add automatic retries to non-idempotent agency endpoints.

Sessions expire after 30 days. Incidents, message payloads, jobs and callback replay references are removed after 24 hours; shares expire in 5–240 minutes; account profiles/contacts expire with their session or explicit deletion. Cleanup runs with worker transactions even when messaging is disabled. Local history keeps 20 incidents until deletion. Historical backups require their own retention schedule. In-flight external requests may finish after deletion; delivered external records are outside Daari's deletion controls.

Native bearer tokens live in SecureStore; web tokens live in sessionStorage where available, otherwise memory. Closing a browser session may lose backend access; private deployments must account for this, and automatic 30-day deletion bounds abandoned records. No cross-device account recovery or identity verification is claimed. Content security policy, dependency review, abuse monitoring, at-rest backup controls and assisted-technology audits remain production work.

## Contact gateway contract

Enable only an authorized messaging gateway with `SAFETY_GATEWAY_ENABLED=true`, HTTPS `SAFETY_GATEWAY_URL`, token of at least 24 characters, and webhook secret of at least 32 characters. Relative endpoints under the configured base:

| Endpoint | Request | Required response |
| --- | --- | --- |
| `POST verification/start` | `{id, phone}` | `{challengeId}` after requesting a contact verification code |
| `POST verification/check` | `{id, phone, challengeId, code}` | `{verified:true}` only after successful verification |
| `POST messages` | `{id, phone, message, incidentId, kind}` | `{accepted:true, receiptId}` or explicit `{accepted:false}` |

Requests carry `Authorization: Bearer <gateway-token>` and `Idempotency-Key: <id>`. The gateway must authenticate requests, limit OTP abuse, obtain contact authorization, enforce provider rules and deduplicate message IDs for 24 hours. This is an adapter contract, not a bundled SMS vendor service. Local OTP attempts are limited to five per ten-minute challenge; challenge requests have a one-minute cooldown. No OTP is exposed in client responses or application logs.

For confirmed delivery or acknowledgement, POST JSON `{eventId,jobId,status}` to `/api/safety/webhook`. Status must be `provider-accepted`, `delivered`, `failed`, or `acknowledged`. Include `X-Daari-Timestamp` as Unix milliseconds and `X-Daari-Signature` as hex HMAC-SHA256 of `timestamp + '.' + exactRawBody` using the webhook secret. Five-minute freshness and replay protection apply. Acknowledged/delivered states do not regress because of late acceptance/failure callbacks.

The gateway's `id` is the job ID for callbacks. Provider-accepted is not delivered; delivered is not acknowledged; neither is ambulance dispatch. Unknown remains unknown after maximum retry attempts. Resolve an incident to cancel unsent jobs and queue one resolution notice per potentially alerted contact.

## API inventory

All safety endpoints return no-store JSON. Device routes require the enrollment-issued Bearer token. Share viewing uses its separate expiring capability token.

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/safety/capabilities` | GET | Honest configured capability states |
| `/api/safety/sessions` | POST | Private enrollment |
| `/api/safety/account` | GET, DELETE | Inspect/delete device backend data |
| `/api/safety/profile` | PUT | Explicit profile/contact sync |
| `/api/safety/contacts/:id/challenge`, `/verify` | POST | Gateway verification |
| `/api/safety/automatic` | PUT | Separate automatic-escalation consent |
| `/api/safety/incidents` | POST, GET | Idempotent alert creation/history |
| `/api/safety/incidents/:id` | GET, PUT | Delivery status / resolve |
| `/api/safety/shares` | POST | Consented expiring share creation |
| `/api/safety/shares/:id` | GET, PUT, DELETE | Owner status, fresh location update, revoke |
| `/api/safety/shared` | GET, POST | Capability viewer / viewer acknowledgement |
| `/api/safety/webhook` | POST | Signed gateway delivery events |

Share URLs use `/share.html#<capability>`. The browser removes the fragment after reading it, sends the capability in a header, and suppresses referrers. Anyone possessing the link can view/acknowledge; share only with trusted people. The public share page contains no third-party scripts or map embeds.

## Maps, routing and directory configuration

`MAPBOX_ACCESS_TOKEN` enables driving/walking/cycling road estimates. Address lookup additionally requires `MAPBOX_PERMANENT_GEOCODING=true` and an account licensed for permanently retaining geocoding results, because selected destinations can be saved. Validate the provider's current licence, permitted map display and billing before enabling. Route ETA is a provider estimate, never the distance-alarm trigger. No estimated bus/train service is invented.

`GOOGLE_PLACES_API_KEY` enables Nearby Search for hospitals within 20 km. Results include source, supplied address/phone, straight-line distance and explicit unverified emergency capacity. Google Maps attribution is displayed; links open Google Maps, and results are not plotted on the OSM map or stored by Daari. Comply with Google Maps Platform terms, billing, attribution and permitted content use before enabling.

`PUBLIC_MAP_TILE_URL` / `PUBLIC_MAP_ATTRIBUTION` configure a licensed HTTPS raster tile template for the web. Native equivalents are `EXPO_PUBLIC_MAP_TILE_URL` / `EXPO_PUBLIC_MAP_ATTRIBUTION`. The OSM development fallback remains; do not use the public OSM service as a production-scale hosting guarantee. No bulk offline tiles are downloaded.

`POST /api/travel/geocode`, `/route`, `/hospitals`, `/ambulance` use bounded, rate-limited requests; `/api/travel/capabilities` describes configuration. API keys stay on the server. Ambulance contacts come only from `data/emergency-services.json`, initially empty. Each record needs `type:"ambulance"`, exact matching `region`, `name`, `phone`, official HTTPS `source`, ISO `verifiedAt` and future ISO `expiresAt`. Expired/unverified entries are omitted. 112 stays available when no match exists.

Provider references: [Mapbox geocoding](https://docs.mapbox.com/api/search/geocoding/), [Mapbox directions](https://docs.mapbox.com/api/navigation/directions/), [Google Nearby Search](https://developers.google.com/maps/documentation/places/web-service/nearby-search), [Expo sensors](https://docs.expo.dev/versions/latest/sdk/sensors/), [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/).

## Authorized agency/hospital partners

Existing `/api/hospitals/*` requires verified, expiring partner records and `HOSPITAL_ALERTS_ENABLED=true`. The separate `/api/agencies/*` adapter uses `data/agency-partners.json`, `AGENCY_ALERTS_ENABLED=true`, a separate receipt store, and the same search/ticket/alert protocol. Only partner types `police` or `ambulance` are eligible. It is an onboarding API adapter; the consumer UI continues to show agency dispatch as not connected. Enabling a flag alone does not integrate an emergency dispatch authority.

A partner record requires `id`, `name`, valid coordinates, phone, ISO `verifiedAt`/`expiresAt`, an authorized HTTPS `alertEndpoint`, and `tokenEnv` naming a server secret (16+ characters). Obtain the service's operational agreement and independently verify endpoint ownership, receiving scope, acknowledgement semantics and escalation procedures before adding records. A provider response `{accepted:true,receiptId}` establishes only receiving-service acceptance. Ambiguous hospital/agency sends are never blindly retried. Tokens and endpoints are not returned to clients. No fake partner records ship.

## Verification and release work

Automated checks cover countdown cancellation/restoration, duplicate suppression, contact primary/edit/delete behavior, consent, location validation/staleness, simple false-alarm exclusions, owner isolation, enrollment, missing providers, encrypted storage reopening/wrong keys, OTP gating, durable retry bounds, signed/replayed callbacks, resolution notices and share expiry/revocation. They use sandbox fixtures, not emergency recipients.

Run `npm test`, `npm run test:api`, `npm test --prefix mobile`, `npm run typecheck --prefix mobile`, and `npm run test:e2e`. Native dependencies changed: old APK shells cannot be updated by replacing JavaScript. Use `PATH=/opt/homebrew/opt/node@22/bin:$PATH npm run build:android:clean --prefix mobile` or an equivalent supported Node setup.

Before release: install new binaries on physical Android/iPhone, test actual calling/SMS with consenting test contacts, GPS loss and stale fallbacks, lock/Focus/DND/battery modes, accessibility, false positives/negatives, battery consumption, interrupted sends, offline revocation and provider sandbox callbacks. Obtain production signing/iOS provisioning, provider licences/keys, partner agreements, hosting operations and a privacy/retention policy. Never place test calls to 112 or real emergency agencies.

## Validation recorded for this iteration

Seven web unit checks, 21 backend checks, 16 native unit checks, TypeScript, and 34 desktop/mobile Chromium checks passed. Desktop and 390px phone SOS layouts were visually inspected with no page errors or dialog horizontal overflow. Android clean Gradle ARM64 build and APK v2 signature verification passed; 26 native source/config files matched the clean build checkout. iOS JavaScript/Hermes export passed (802 modules); this is not an iOS native build. The Android APK uses development signing and contains no configured production messaging/map-provider credentials. Physical-device tests and external provider sandbox tests remain outstanding.

Android API 37 ARM64 emulator smoke check: new APK installed and launched, SOS activation/resolution and global countdown cancellation were exercised, a local test contact survived force-stop/relaunch in secure storage, and the test contact was removed afterward. Current-process AndroidRuntime/ReactNativeJS logs contained no exercised fatal/TypeError/ReferenceError markers. Automated UI polling initially missed the five-second countdown and tapped before a cold launch was ready; the repeated flow waited for the rendered screen and confirmed the states. No calling, SMS delivery, gateway delivery, hospital receiving endpoint or real accident detection was exercised. Screenshots/XML/runtime evidence are under the local ignored `test-results/safety-review/` directory.

## Subsequent iOS native simulator validation

After Xcode installation, Xcode 27.2 built the current emergency source as a native Release iOS Simulator application (arm64/x86_64), installed and launched on iPhone 18 Pro / iOS 27.2 without Metro. Map tiles and address-search result rendering were observed. This supersedes the earlier JavaScript-export-only iOS status. Interactive SOS/contact UI verification was blocked by local UI automation accessibility access; those flows remain unverified on iOS. The user chose simulator-only testing. No physical-device signing or real emergency delivery test was performed. Artifact and repeatable commands: [iPhone setup](IPHONE-SETUP.md).

## Native contact calling and SOS GPS — December 15, 2026

The app now prompts for a trusted contact on first use, with an explicit location-sharing choice and a separate, default-off contact-calling option. Contacts remain in device secure storage unless the user separately connects/uploads to the safety backend. The prompt can be skipped and reopened from SOS → Add emergency contact. Existing profiles never opt into calling during migration.

Opted-in primary-contact calling is connected to activated SOS incidents (manual five-second countdown or experimental thirty-second possible-accident countdown). Android uses `ACTION_CALL` with runtime `CALL_PHONE` permission while the app is active; iPhone opens a system call confirmation. The app reserves one attempt per incident, rechecks consent/incident/contact before requesting it, and never interprets opening the phone app as pickup or successful delivery. Cancelled, resolved, expired or already-attempted incidents do not create another automatic call. The automatic call window expires two minutes after the countdown. Emulator calling is disabled. This is not background/locked-screen calling or an automatic emergency-service call. Platform references: https://developer.android.com/reference/android/content/Intent#ACTION_CALL and https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/PhoneLinks/PhoneLinks.html .

When location sharing is enabled, SOS requests native background location and records fresh accurate fixes for the active incident, including without a destination journey. Foreground fixes also update SOS. Messages contain coordinates/maps links, timestamps and accuracy; old snapshots remain labelled last known. User-edited drafts are retained instead of being overwritten. Cancellation/resolution, deletion or disabling location sharing stops SOS tracking. Resolving a local incident does not recall previously shared messages or confirm that responders were contacted. Recipient live tracking through a server still requires a configured connected service; recording GPS locally does not transmit it to police/hospitals.

SOS has three views: SOS & contacts, Nearby help, and Accident detection. Nearby lookup filters mapped hospitals, police stations and ambulance stations to ten kilometres, sorted by straight-line distance. Photon nearby searches are bounded to the GPS area, serialized and cached briefly; an optional Overpass-compatible HTTPS provider is configurable via EXPO_PUBLIC_EMERGENCY_DIRECTORY_URL. Missing phone numbers are never invented; Maps handoff remains available. Directory listings are unverified and do not establish emergency capacity, answer times or dispatch. Public demo servers are not production emergency infrastructure. During testing the Overpass endpoints were unavailable and the Photon demo later refused connections; the app displayed its directory-unavailable fallback. Earlier host-side bounded Photon queries returned named Ongole hospitals. Provider policies: https://github.com/komoot/photon#demo-server and https://wiki.openstreetmap.org/wiki/Overpass_API .

Automatic police/hospital/ambulance dispatch remains disconnected: no authorised receiving partners or production dispatch/voice/messaging provider credentials are configured. Existing authenticated backend messaging/partner adapters remain gated behind their configuration and verification requirements. Ordinary Android apps cannot use ACTION_CALL for emergency numbers; iPhone tel links require confirmation. Do not describe this development app as automatically calling all nearby responders.

Possible-accident monitoring is opt-in, foreground-only, experimental sensor logic, and now requires a saved contact. It stops when the app leaves the foreground; it is not validated crash detection or an unattended rescue guarantee. An observed signal creates a cancellable thirty-second SOS check, not a confirmed accident. Physical-device impact testing, false-positive/false-negative analysis, battery testing and reliable phone-call delivery remain release blockers.

Validation: 35 native tests and 21 backend/API tests pass; TypeScript and iOS JS export pass. A new clean Android build includes Expo IntentLauncher and CALL_PHONE permission, followed by incremental UI fixes. Emulator checks exercised the first-run contact prompt, invalid phone validation (no test contact saved), SOS activation/resolution, new SOS views and directory failure fallback. With location consent temporarily enabled, active SOS recorded fresh changed coordinates across a screen-dozing test and updated its message; resolving removed the SOS tracking notification. Restored the original location-sharing preference afterwards. No contact calls, SMS, agency notifications or dispatch were performed. Actual contact-call and physical-device accident/background reliability remain unvalidated.
