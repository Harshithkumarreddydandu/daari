## Emergency update — December 15, 2026

First-run trusted-contact setup, separate opt-in primary-contact calling, active-SOS GPS tracking, nearby-help directory/Maps options and foreground experimental accident checks are now implemented. Android contact calls require CALL_PHONE permission and an active visible app; iPhone requires confirmation. Police/hospital/ambulance dispatch is **not connected**. Public directory providers can be unavailable. Read [emergency implementation and release limits](../docs/EMERGENCY-SAFETY.md). Install the new APK: this version adds a native module and calling permission, so replacing JavaScript in an old native shell is insufficient.

## Real location versus emulator testing

The Android emulator uses an injected test position; it cannot detect your physical location. Install `builds/daari-android-test.apk` on an Android ARM64 phone and grant precise/background location for real GPS. The app shows its reported place, coordinates, accuracy and freshness. Simulated/mock fixes are labelled; stale GPS does not produce a live distance.

Named city/street search uses Photon/OpenStreetMap and preserves the returned name instead of replacing it with a nearby address. Include the region/country and house number for precision, then verify the map pin. No complete worldwide street/building coverage is guaranteed. The public Photon demo is for occasional development queries; configure `EXPO_PUBLIC_DAARI_SEARCH_URL` with a hosted/self-hosted service before production.

## Current behavior — December 15, 2026

Choose a destination worldwide, confirm its map pin, pick an alert distance, test sound/vibration, and Start tracking & alert. Choose 1/2/5/10 km or a custom 0.5–100 km (default 2 km); your phone supplies the live GPS position, so a starting point is never requested. Search uses the configured Photon-compatible provider; coordinates and map pins are available when a place is not indexed. Distance is straight line, not road/rail route length. Sound/vibration notifications repeat for up to a minute and Stop cancels the remaining requests. Real-device locked-screen sound reliability is still unvalidated. Historical notes below may describe older India-only or two-station flows; the current flow supersedes those restrictions.

# Daari native development app

Latest friend-test build: **0.2.1**, `builds/Daari-v0.2.1-Android.apk`, with matching in-app, launcher, notification and launch-screen branding. [Logo assets](../icons/BRAND.md). [Core functionality verification and remaining limits](../docs/FRIENDS-BUILD.md). [Private service deployment setup](../deploy/README.md). The HTTPS backend can be entered in SOS → Connected alert services without rebuilding. Automatic SMS still requires hosting and an authorized messaging gateway.

React Native / Expo project for Android and iPhone destination alerts. This is a development implementation, not a validated sleep alarm or a published app.

Requires Node.js 22.13 or later for the installed Expo toolchain.

## Included

- Journey, Places, History and Settings tabs with a refreshed forest/lime visual theme.

- Arbitrary destination coordinates and a 500–5000 m straight-line alarm radius.
- Notification sound/vibration test with user confirmation.
- Explicit notification, foreground location and background/Always permission checks.
- Native background location task; Android foreground-service configuration and iOS background location mode.
- Two accurate, fresh fixes at least five seconds apart before triggering; persistent alert latching.
- A local notification at the selected destination zone, acknowledgement/end action, and tracking-health checks.
- Coordinates and journey status stored locally.

iPhone standard notification sound obeys Silent/Focus and user settings. This project does not have Apple's Critical Alerts entitlement or implement a repeating alarm that bypasses those settings. Android notification-channel settings and device restrictions also apply. No app works when a phone is fully powered off. Force-quit and reboot can stop tracking.

## iPhone setup

See [the step-by-step iPhone setup](../docs/IPHONE-SETUP.md). CocoaPods is installed on this Mac; full Xcode and owner signing are still needed. `npm run doctor:ios` reports exact toolchain blockers, `npm run prepare:ios` prepares native dependencies after Xcode setup, and `npm run ios:device` runs a Release build on a configured phone. Use Node 22.13+; Homebrew Node 22 is installed on this Mac.

For a reproducible Android build outside synced build folders, use `npm run build:android:clean`. The current APK was built through clean native Gradle assembly.

## Install and check

From this directory:

```sh
npm install
npm run typecheck
npm test
npx expo config --type introspect
npx expo export --platform all
```

The export checks Android/iOS JavaScript bundles; it does not produce an APK/IPA or prove background delivery.

## Run on a physical device

Background location requires a native development build; Expo Go is insufficient for validating this feature.

```sh
npm run android
# or, on macOS with full Xcode configured:
npm run ios -- --device
```

Android needs an installed Android SDK and a suitable JDK; iPhone needs full Xcode and appropriate device signing. This Mac has Java 21 and Android command-line tools installed. Android SDK packages are installed, and an ARM64 standalone test APK built successfully on December 14, 2026. Its APK signature and embedded JavaScript bundle were verified. Full Xcode is not installed. Phone installation and real-device testing remain unverified; no device was connected during the build. No cloud build or store submission has been started.

Use the web map's **Open in native Daari** link after selecting a point (requires this app installed), or enter coordinates manually, test sound/vibration, and start the destination alarm while the app is visible. Do not enter the alert zone at startup. End tracking through the app or the delivered notification's acknowledgement action.

Complete the physical-device test gate in [NATIVE-ALERTS.md](../docs/NATIVE-ALERTS.md) before using this on actual journeys.

## Standalone Android test APK

Run `npm run build:android:test` after installing the Android SDK, NDK and build tools required by the generated project. The script uses Homebrew Java 21 and the Homebrew Android SDK root by default; set `ANDROID_HOME` for another SDK location.

The output is `builds/daari-android-test.apk`, targeting ARM64 Android phones with its JavaScript bundle embedded. This uses the generated development signing key for local testing; it is not a store publication build. After enabling USB debugging and connecting a phone, install with `$ANDROID_HOME/platform-tools/adb install -r builds/daari-android-test.apk`.

Physical-device alert tests in `../docs/NATIVE-ALERTS.md` remain required.

## Emulator result

The standalone APK was installed and exercised on an Android API 37 ARM64 emulator on December 14, 2026. A simulated journey triggered a destination notification while the emulator screen was asleep; its acknowledgement action cleared the journey. Actual sound/vibration and physical-device reliability remain unverified. See [the test report](../docs/ANDROID-EMULATOR-TEST.md).

## Saved places and journey history

Save up to 50 destinations locally and choose/remove them. Ended journeys retain destination, radius, end time and notification-delivery outcome (up to 50); replan explicitly before arming again. History clearing asks for confirmation. Saved places and ended-history persistence were checked in the Android emulator after force-stop/restart. This data is local and is removed by clearing app storage or uninstalling.

For the India-wide production roadmap and dataset instructions see [the full-app guide](../docs/FULL-APP-AND-DOWNLOADS.md).

## In-app map

Choose destination on map opens a native MapLibre map with online OpenStreetMap streets, tap-to-select and 37 city shortcuts. Use this destination transfers coordinates to the planner; test and Start are still explicit. City shortcut filtering is not street-address search. Show my location checks foreground location once; it does not arm background tracking. Timeout and load-error messages retain manual coordinates as a fallback.

OSM tiles are development-only interactive requests with a Daari User-Agent and visible attribution. Normal native HTTP caching applies. No offline packs or bulk tile downloads are enabled. Choose a suitable tile/search provider before production scale. Map viewing sends tile requests to that provider. The selected map point remains local unless the user opens an external attribution link.


## AI/cloud beta and store builds

The native Journey screen now includes AI trip drafts with map confirmation. Settings includes optional encrypted saved-place backup and restore, private device cloud enrollment and cloud-account deletion. Default server model is gpt-6.1-terra; it is not enabled or live-validated without provider credentials. The underlying alarm remains on device.

`npm run build:store:android` and `npm run build:store:ios` use the pinned EAS CLI and production profiles. Production configuration fails early until real HTTPS providers and privacy/support pages are configured. Run `npm run release:check` to see outstanding configuration/evidence gates. No signed public release has been produced. Full setup and private-beta limits: [AI/cloud release guide](../docs/AI-CLOUD-RELEASE.md).


## Managed user accounts

Email-code signup/sign-in, secure refresh rotation, cross-device destination backup/restore and account deletion are implemented behind Supabase public build configuration. The server validates identities remotely and uses a Postgres migration with per-user row policies. No real project or SMTP account is configured yet. See [managed account setup and verification](../docs/MANAGED-ACCOUNTS.md).
