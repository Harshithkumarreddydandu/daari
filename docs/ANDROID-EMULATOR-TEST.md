# Android emulator validation — December 14, 2026

Artifact: `mobile/builds/daari-android-test.apk`, package `com.daari.journey`, version 0.1.0, ARM64 development-key-signed standalone build. Android 17 / API 37 Google APIs ARM64 emulator, Pixel 7 profile, hardware acceleration, no emulator audio output. No application source changes were needed for this check.

## Observed results

- APK installation succeeded; the app started from its bundled JavaScript without Metro. No React Native JavaScript exception or application crash appeared during the exercised flow. A SafeAreaView deprecation warning remains.
- Opening `daari://destination?latitude=12.9716&longitude=77.5946&label=Emulator%20destination` populated the form and displayed the explicit Start requirement.
- The sound/vibration test requested notification permission, then Android posted the scheduled test notification. Actual sound and vibration were not verified; emulator audio was disabled. The confirmation checkbox was selected only to exercise the simulated workflow.
- Start requested precise foreground location and opened Android Settings for background permission. Declining Android's Location Accuracy prompt left the alarm unarmed and displayed `Location request failed due to unsatisfied device settings`.
- After enabling that emulator setting and supplying GPS fixes outside the radius, Start created the Android foreground location service and displayed a healthy journey status at roughly 8 km from the destination.
- With the app backgrounded and Android reporting `mWakefulness=Asleep`, simulated GPS movement into the 1000 m zone delivered `Your destination is nearby` with the expected destination text and an `Acknowledge & stop` action. Fixes were supplied at least seven seconds apart.
- Reopening showed `Destination alert delivered. Acknowledge to end.` Android service state had `startRequested=false` and no active foreground-service marker.
- Tapping `Acknowledge & stop` in the notification shade returned to destination entry and removed the arrival notification.

## Remaining release checks

This is simulated location and emulator screen sleep, not a physical-device reliability result. Android showed notification cooldown enabled during the test; audibility was not checked. Real phones must be tested for sound, vibration, screen lock, battery saver, DND, approximate/denied permissions, poor GPS, network loss, force-quit and reboot. iPhone builds and testing remain outstanding. Use `docs/NATIVE-ALERTS.md` as the physical-device release gate.

## Updated APK: saved places and history

Rebuilt the standalone APK after adding local library features; signature verified. Installed over the previous emulator app. Saving a deep-linked destination displayed it under Saved places; it persisted after force-stop/restart. Choosing it populated the planner. Starting and manually ending a simulated journey created an “Ended before alert” history entry that also persisted after restart. Replan selected that destination. Clear history displayed a confirmation; cancellation retained history. No runtime exceptions were observed during this flow. Tests used simulated coordinates and confirmation states, not verified audio output. The newly added notification-acknowledgement archive path was not independently exercised in this iteration.

## Updated APK: native map

MapLibre 11.5.2 with safe-area-context installed. TypeScript and 7 mobile tests passed. Android release build succeeded, APK installed and signature verified. In the API 37 emulator, genuine OSM tiles rendered; attribution stayed visible. The confirmation button was disabled with no selection. Filtering city shortcuts for Hyderabad and choosing it moved the map and selected its coordinates. A map tap replaced those coordinates; Use this destination filled the planner and left no active location service. Reopening then cancelling retained the previous planner coordinates. The one-time location request reached its 15-second timeout and displayed a retry message; successful location lookup was not established in this run. Final build corrected status-bar icon contrast, and its map was visually inspected after installation. No React Native JS exception was observed. iPhone map compilation and physical-device behavior remain unverified.

## Emergency expansion smoke check — December 14, 2026

Installed the newly rebuilt ARM64 APK containing SecureStore/Sensors/Crypto. Startup, SOS activation/resolution, global countdown cancellation, secure local test-contact save, persistence after force-stop/relaunch and contact removal were exercised on API 37. Current-process error logs had no exercised fatal/TypeError/ReferenceError markers. No call/SMS handoff was completed and no real recipient was alerted. Sensor classification, locked-screen crash detection, audible delivery and production integrations are not established by this check. See [emergency setup and limits](EMERGENCY-SAFETY.md).
