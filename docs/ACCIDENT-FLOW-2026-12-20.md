# Accident monitor and contact-call hardening

December 20, 2026. These changes improve the existing experimental foreground monitor. They do not validate crash detection, implement background/locked-screen motion detection, or establish emergency dispatch.

## Changes

- Block simultaneous monitor startups before asynchronous permission requests complete. Show a starting state and disable duplicate starts.
- Release registered native listeners on backgrounding, unmount or startup failure. Late location subscriptions are removed after cancellation/timeout; an older startup cannot stop a newer session.
- Bound GPS watcher startup to twelve seconds. Do not create a new incident from an obsolete sensor callback or report a countdown created when another active incident won the storage update.
- Keep the saved countdown when its notification request fails and report the notification failure accurately.
- Show whether primary-contact calling was opted into at monitor startup, and provide a shortcut to the contact/calling controls.
- Before the native phone handoff, recheck current consent, the active incident, the current primary number, the reserved attempt and foreground state. Reject invalid clocks, future deadlines and stale incidents. Preserve the existing one-attempt policy; manual calling remains available after a failed automatic attempt.

## Validation

- TypeScript passed; all 82 native unit/integration checks passed, including lifecycle cancellation, late subscription cleanup, changed-primary/consent/cancellation checks and a synthetic impact → 30-second countdown → single call-reservation flow. These tests do not place calls.
- Web build and seven web unit checks passed. Android and iOS Hermes exports passed to `/tmp/daari-accident-export`.
- No physical Android/iPhone appeared in device inventory. No emergency or trusted-contact call, message, real impact test or dispatch occurred.
- Clean Android ARM64 Release assembly passed. App/config/src match the clean build checkout with zero differences. APK v2 signature and 16 KiB alignment verification passed.
- Updated development-signed APK: `mobile/builds/daari-android-test.apk`; SHA-256 `e9a3ac0a72baaa72e95aeb45c868d09552d5744fc2e94057d97ab39b15e7ca65`. Reinstall this updated APK to exercise the changes; an existing installation is not updated by source edits.

## Device behavior still requiring acceptance

On a physical Android phone, the owner must save a consenting trusted contact, opt into calling and grant CALL_PHONE; calling is only attempted with the app visible after the cancellable countdown. On iPhone, a `tel:` handoff requires user confirmation. Neither handoff is evidence that the contact answered. Police, hospital and ambulance dispatch remains unconnected without an authorized receiving service.

Official platform references: [Android phone intents](https://developer.android.com/guide/components/intents-common#Phone), [Apple Phone Links](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/PhoneLinks/PhoneLinks.html).
