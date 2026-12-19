# Daari 0.2.0 friend-test build — December 15, 2026

APK: `mobile/builds/Daari-v0.2.0-Android.apk` (Android ARM64, Android 7.0+, approximately 33 MiB). Package `com.daari.journey`, versionCode 2, signed with the existing development/test key so compatible earlier installations can upgrade. This is a test distribution, not a validated production release.

## Changes

- Destination notifications and ending a journey no longer wait behind slow optional live-sharing network requests. Local alert/stop work is serialized separately from remote sharing work.
- Live journey sharing is now reachable from the active journey's **Trip details & sharing** section.
- **SOS → Connected alert services** can save a trusted HTTPS server origin in secure device storage. Hosting can be connected later without rebuilding this APK. Changing servers is blocked while an access token or share reference exists, preventing accidental reuse of credentials or share records against another server. Delete the old backend account/revoke sharing first.
- Added private service setup, generated secrets without printing them, a persistent encrypted volume, Docker Compose configuration and a Caddy HTTPS proxy. See [deployment steps and missing provider requirements](../deploy/README.md).

## Verification

47 native tests, 22 backend tests, seven web unit tests and TypeScript pass. A regression test stalls a sharing upload and checks that arrival notifications and ending the journey still finish. Server-origin tests reject HTTP, credentials, paths, queries and fragments.

Clean Android Gradle `assembleRelease` succeeded (644 tasks). All 49 current app source/config files matched the clean checkout used to build the APK. APK v2 signature and 16 KiB zip alignment checks passed. The emulator reported versionName 0.2.0 and versionCode 2 after installation.

Android API 37 emulator smoke check: installed/launched without Metro, map displayed, simulated GPS at Ongole was labelled explicitly, selected a destination via deep link, exercised the test/confirmation/start flow, and tracked a 2 km destination zone. With the emulator dozing, simulated GPS entered the zone and the system contained the `Destination nearby · wake up` notification. Stop ended the journey; a subsequent notification dump showed zero active arrival records. The confirmation button was exercised by automation; actual sound/vibration was not validated. No real contact call or SMS was made. A previous local emulator SOS fixture was resolved before testing. The server-address form was visually inspected. Evidence is under `mobile/test-results/friends-review/`.

Deployment Compose configuration validation passed. An isolated staging directory installed production dependencies, built the web bundle, started the Node server, enrolled a temporary account and verified encrypted persistence and the expected disconnected messaging capability. The setup script generated private 0600 configuration and refused to overwrite it. The Docker daemon was unavailable, so an actual container image build, TLS certificate issuance and public-host operation were not tested.

## Remaining dependencies

No hosting/domain/SMS provider account exists in this session. Automatic messages are not live. Deployment requires a server/domain and an authorized gateway implementing the documented OTP, durable-idempotency and signed-callback contract. A raw SMS-provider API is not that adapter. Contacts must be verified and explicitly opted into backend alerts. Live journey links need the hosted backend; manual trip status sharing remains available through other apps.

Physical Android GPS, audible/vibration alerts while locked, battery restrictions, calling/SMS handoffs and power consumption still need real-phone tests with consenting participants. Accident detection remains experimental and foreground only. Automatic police/hospital/ambulance dispatch and vehicle airbag integration remain unavailable. Search/maps use external development services whose availability is not guaranteed. Use a backup alarm during friend testing.
