# Daari release checklist

Target confirmed by the owner: Android and iPhone together. Current intended core: India-wide destination selection and explicit destination alerts with trusted-contact SOS. Nationwide bus schedules, live transit and automated hospital dispatch are separate unconnected services.

## Code and tooling completed

- Native map, device address search, explicit destination/alert-radius setup.
- Background location task and accuracy-aware two-fix arrival trigger.
- Bounded startup location request; invalid/future location rejection.
- Persisted alarm validation and retry of location-service shutdown after notification request.
- Saved destinations, history, planned-journey sharing and external directions.
- SOS contact storage, phone/SMS/share handoff and external hospital search.
- Real permission checks and local notification tests.
- Android and iOS JavaScript exports.
- Generated iOS native project, local-only notification configuration and iPhone setup scripts.
- Clean Android build workflow outside synced dependency folders.

## Before calling both platforms ready

| Gate | Required evidence | Current state |
| --- | --- | --- |
| Android native build | Full clean assembly and signature verification | Development-signed Release APK rebuilt ([daari-android-test.apk](../mobile/builds/daari-android-test.apk), v0.3.0 / versionCode 4) with v2 signature and 16 KiB alignment verified; production Play Store AAB signing still pending |
| iPhone native build | Xcode build with pods, correct capabilities and signing | Xcode 27.3 Release simulator build ([Daari.app](../mobile/builds/ios-simulator/Daari.app)) passed and launched on iPhone 18 Pro (iOS 27.2); physical iPhone signing and App Store archive still missing |
| Real Android | Search/map, permissions, screen lock, sound, missed/false alerts, recovery and battery tests | Needs physical phone |
| Owner's iPhone | Same scenarios, plus Silent/Focus/Low Power Mode | Needs Xcode and device setup |
| SOS | Real dialer/SMS/share handoff with owner-selected test contact | Needs device validation; no actual emergency test calls |
| Data handling | Delete local places/history/contact, inspect server feedback handling and retention | Local deletion implemented; operational retention remains |
| Production maps | A map/search service approved for expected public traffic | Public interactive OSM development tiles only |
| Distribution | Production signing, store accounts, listings, disclosures and review | Not submitted |

A requested local notification is not a delivery receipt or proof of audible sound. Older history records retain their legacy internal outcome name for compatibility; the UI now says “Notification requested.” The app must not claim a hospital was alerted or an ambulance dispatched without a real integrated receiving service and acknowledgement path.


The December 18 AI/cloud source and store-build preparation is documented in [AI-CLOUD-RELEASE.md](AI-CLOUD-RELEASE.md). Live verification of the implemented managed-auth adapter, hosted infrastructure, AI evaluation and physical-device validation are still release gates. See [managed account setup](MANAGED-ACCOUNTS.md). `mobile/scripts/release-check.mjs` reports configuration and owner-attestation status; it does not certify store compliance.


External managed-account deletion, privacy/support resources and read-only deployment checks are now implemented. Publish real operator/retention details and verify the hosted URLs before using them in store metadata. Private-beta safety accounts remain a separate release/deletion scope. See [release hardening](RELEASE-HARDENING.md).
