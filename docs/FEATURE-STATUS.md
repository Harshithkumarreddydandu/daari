# Daari feature verification — December 21, 2026

Subsequent Android alarm work is recorded in [ANDROID-ALARM-FIX.md](ANDROID-ALARM-FIX.md): version 0.3.1/build 5 adds direct sound diagnostics and volume controls, with 100 mobile tests and native emulator acceptance. The initial review below predates that emulator run; Samsung physical-device acceptance and cloud/provider configuration remain pending.

The owner subsequently reported that the features are working after the build 5 delivery. Detailed physical-device background acceptance and the live cloud/provider configuration checks below remain separate from that report.

The latest Render deployment (`2606c95`, `dep-dck27049v7es73b4rj4g`) is live. The earlier `294fced` deployment built successfully but timed out during port discovery and health checks. No current deploy failure was reproduced.

## Verified in this review

- Web unit tests: 7 passed.
- Backend/database tests: 42 passed, including local PostgreSQL migration, account isolation, backup conflicts, and emergency provider mocks.
- Mobile logic tests: 94 passed.
- Browser tests: 52 passed across desktop and mobile browser layouts.
- Mobile TypeScript and web production build passed.
- Live `/api/health`: HTTP 200, `status: ok`.
- Live privacy, support, and account-deletion pages return HTML with a Content Security Policy.

These 195 automated tests do not establish physical-device behavior or real provider delivery. No Android device was attached and no iOS Simulator was booted during this review. Earlier emulator/build evidence is recorded in `mobile/builds/build-info.json`.

## Confirmed live configuration gaps

| Feature | Observed state | Required next action |
| --- | --- | --- |
| Managed saved-place backup/restore and account deletion | Cloud capabilities report `storage: false`, `savedPlaceBackup: false`, `authentication: private-device-session`. | Replace the invalid Render `SUPABASE_SECRET_KEY` value with the existing project's real secret key, redeploy, then verify authenticated backup/restore. |
| Supabase project match | Render URL matches project `xfdrszbjucgrevgcxwqi`; the publishable key has the expected prefix. The configured secret lacks the required `sb_secret_` prefix. | Transfer the existing secret privately from Supabase to the same Daari Render service after owner authorization. No secret is recorded here. |
| Privacy/support configuration | Live public configuration has no operator, support email, effective date, or retention notice. | Owner must supply accurate publishable details and retention terms. |
| AI trip setup | Live `aiTripSetup: false`. | Configure the model provider, billing limits, and run the documented live intent evaluation before enabling. |
| Server address search, road routes, hospital directory, production map tiles | All corresponding `/api/travel/capabilities` flags are false. | Configure appropriate map/search/routing/directory providers and verify their live results. Existing app map/search fallbacks are separate from these backend flags. |
| Private-beta sharing and automatic trusted-contact messages | `/api/safety/capabilities` reports storage, enrollment, contact alerts, verification, and live sharing false. | Configure durable private-beta storage and, for automatic messages, an authorized gateway with delivery callbacks. Managed backup configuration alone does not enable these services. |
| Official emergency dispatch | `agencyDispatch: false`. | Requires an authorized receiving partner; do not treat dialer/SMS preparation as dispatch or confirmed delivery. |
| Phone/Apple identity providers | Earlier project evidence records these as disabled; not revalidated in this review. | Complete provider setup and live acceptance before enabling their app flags. |
| Physical arrival alarm, vibration, background GPS and calls/SMS | No physical device available. | Install the current APK and test locked screen, background/battery restrictions, sound/vibration, GPS, consented calls/SMS, and offline recovery on real devices. |

The first cloud diagnostic run timed out while the free Render instance woke up. A longer direct health request returned HTTP 200; repeating the diagnostic then confirmed the configuration gaps above. An initial timeout alone is insufficient evidence of a failed deployment.

## Pending owner input

The owner has been asked for permission to transfer the existing Supabase secret to Render, and for public operator/support/retention details. No credential was transferred, no provider was enabled, no emergency message was sent, and no release-readiness gate was marked complete by this review.
