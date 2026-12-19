# Daari destination alerts: Android and iPhone

## Product requirement

Daari targets users across India, not one city. Users can select an arbitrary geographic destination and request a distance-based alert while travelling. Verified bus-stop routes are an additional data layer, not a prerequisite for a coordinate-based destination alarm. The app must explain that straight-line distance is different from remaining road distance.

The target platforms are Android and iPhone. The intended sleep mode is a locked screen with the phone still powered on. No app code, GPS tracking, sound or vibration can run when the device is fully powered off or its battery is empty.

The current website includes an online India map and a sample journey simulator. A native development implementation now exists in `mobile/` using Expo Location/TaskManager and local notifications. An Android ARM64 test APK was built locally and its development-key signature verified on December 14, 2026 (`mobile/builds/daari-android-test.apk`). iPhone binaries and physical-device validation remain outstanding. Selecting a map point must not imply an alarm has been armed. A deep link transfers the point to the native development app, where the user must test and explicitly start the alert. Current delivery is a local notification, not a repeating alarm audio loop.

## Shared journey state

Store destination coordinates, label, selected radius, journey ID, start time and last acknowledged alert locally. Keep current accuracy, last location timestamp and distance separate from the destination. Do not persist a claim that tracking is active unless native services report it.

Start tracking from a visible, explicit Start destination alarm action after permissions and a sound/vibration test. Show tracking state, permission failures, stale location, and the last successful fix. End tracking through a persistent stop action. Keep a manual backup-alarm option available; arrival estimates alone are not a reliable location trigger.

Use a tested distance/accuracy decision engine. Reject stale or imprecise fixes; use more than one trustworthy fix and hysteresis to avoid repeated triggers around a radius. Warn when a journey begins inside the alarm zone. Once triggered, latch the alert until acknowledged and avoid duplicate triggers after process restoration. Acknowledge and stop actions must be accessible from the lock screen where the platform permits.

Airplane mode or lack of mobile data does not automatically imply GPS is unavailable. Handle absence of location fixes explicitly; maps and address search may still need internet. Offline regional maps require a provider/licence that permits offline downloads.

## Android implementation

- Expo Location native Android foreground service, started while the app is visible, with a persistent journey notification.
- Declare the location foreground-service type and required permissions for the selected target SDK. Request precise/approximate location and notification permissions with clear explanations. Check granted permissions before starting.
- Use a native location provider and adaptive location updates rather than a web view or JavaScript interval. Background permission requirements depend on how the service is started and used; request only what the implementation needs.
- On approach, play the selected alarm through native alarm audio and vibrate where permitted. Provide Stop/Acknowledge actions and release audio/vibration/resources when ended. Respect system policy; do not claim to override Do Not Disturb without user-granted access.
- Report battery restrictions, force-stop, denied permission and unavailable location as degraded/unavailable tracking. Do not silently mark a restarted service as healthy without a fresh location fix.

## iPhone implementation

- Expo Location native iOS Core Location background capability and appropriate location authorization, started from an explicit journey action.
- Use supported background location APIs and expose the system location indicator. Do not rely on web timers or promise continuous execution after force-quit.
- Request notification authorization. Deliver a native local notification with sound at the destination trigger and present acknowledgement in-app. Normal notification sounds depend on Silent/Focus and user settings.
- Alerts that must bypass mute/Focus require Apple's restricted Critical Alerts entitlement and explicit user authorization. Approval cannot be assumed. Do not promise an Android-style repeating wake alarm on iPhone without proving a supported implementation and obtaining any required entitlement.
- If permissions or settings cannot satisfy the desired alarm behavior, show that limitation before starting the journey.

## Release gate: physical devices

Test Android and iPhone independently with screen locked, app backgrounded, battery saver/low-power mode, silent/Focus/DND, denied/approximate location, denied notifications, poor GPS, no network, app termination, reboot, route deviation and destination-radius edge cases. Verify audible output, vibration, delivery timing and acknowledgement on actual trips. Track missed/false alerts and power consumption; do not claim reliable sleep protection before this gate passes.

## Sources

- Android foreground service location requirements: https://developer.android.com/develop/background-work/services/fgs/service-types#location
- Apple background location: https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background
- Apple Critical Alerts: https://developer.apple.com/documentation/usernotifications/unauthorizationoptions/criticalalert
- OpenStreetMap tile usage, including no bulk offline downloads: https://operations.osmfoundation.org/policies/tiles/
