# Daari implementation plan

Daari targets all of India, with a street map and destination alarms for sleeping travellers on both Android and iPhone. Hyderabad remains only the illustrative bus simulator. A locked screen is supported by the native roadmap; fully powered-off operation is impossible.

## 1. Journey foundation — implemented
- Choose from seven sample starting and destination stops.
- Plan in either direction and reject identical endpoints.
- Simulate progress, approaching, arrival and missed-stop states.
- Restore the active sample journey after refresh.
- Remember saved destinations, voice language and alert settings.
- Generate the direct-open browser bundle from source automatically.

## 2. Usable mobile web app — implemented
- Added the last 20 journeys, replanning, history clearing and an accessible Continue journey button.
- Added an install manifest, regular/maskable icons and a versioned offline sample app cache.
- Verified planner, saved places, restoration, offline reloads and mobile layouts: 20 desktop/mobile Chromium browser checks and 7 unit checks passed.
- Added storage recovery, migration from the previous journey format, labelled mobile navigation and keyboard destination selection.
- Native installation, physical-device voice behavior and background alerts still require device testing.

## 3. India-wide map — implemented in the web app
- Added an online OpenStreetMap street map with Leaflet, zoom/pan, city shortcuts spanning India, arbitrary coordinate selection and a one-time current-location check.
- Added visible attribution, network/tile error messages and an explicit “no alarm armed” state for selected map points.
- Verified 24 desktop/mobile browser checks and 7 web unit checks; live browser smoke test loaded 20 genuine map tiles without page errors.
- Local city filtering is not nationwide street-address search. Provider-backed geocoding and production map hosting remain to be connected.
- Map completeness depends on source coverage. Bus service coverage is separate. Online street tiles are not bulk downloaded or added to the offline app cache.

## 4. Native destination alarms — development implementation added; device validation pending
- Added `mobile/`: React Native/Expo Android and iPhone project with native background location tasks and destination-radius decision logic independent of bus routes.
- Added sound/vibration tests, explicit arming, permission checks, stale-location status, local notifications and acknowledgement.
- Configured Android foreground location service and iOS background Core Location. Android/iOS JavaScript bundle export, TypeScript checks and 5 alarm-engine checks pass. Android test APK has since been built locally; iPhone builds still require full Xcode and device signing.
- Added web-to-native destination deep links. Native destination entry also accepts coordinates manually.
- Current sound/vibration delivery uses local notifications; repeating alarm audio and iOS mute/Focus bypass are not implemented.
- Validate iOS notification sound limits and entitlement requirements before promising alerts that bypass mute/Focus.
- Run the physical-device release gate in [docs/NATIVE-ALERTS.md](docs/NATIVE-ALERTS.md).

## 5. Verified nationwide transit and production services
- Choose licensed geocoding, map tile and offline-region providers suitable for production traffic.
- Add verified bus-stop coordinates, route variants, boarding directions and freshness indicators city by city.
- Add road/transit routing; clearly distinguish straight-line distance from remaining route distance.
- Field-test route progress and alert timing before presenting travel-ready guidance.

Android local test APK built and signature-verified on December 14, 2026 (`mobile/builds/daari-android-test.apk`, ARM64, development signing key, embedded JavaScript). Java 21 and Android SDK command-line packages are installed. No Android device was connected; installation, screen-lock alerts and real-device behavior remain unverified. iPhone native build remains outstanding.

Native alert code is implemented in development form; screen-lock behavior has not been verified. No app can operate with the phone fully powered off. Physical-device tests and suitable platform permissions are required before a reliability claim.

## Android emulator validation — December 14, 2026

Installed the standalone APK on an API 37 ARM64 emulator. Startup, map deep link, notification delivery, foreground/background permission flow, background destination notification with the emulator screen asleep, and notification-action acknowledgement passed the exercised flow. Real sound/vibration and physical-device behavior remain unverified. Full observations: [Android emulator test](docs/ANDROID-EMULATOR-TEST.md).

## Full app expansion — December 14, 2026

Target remains all India with transit routes/schedules wherever verified licensed feeds exist. Added native saved places and last-50 journey history with replanning and history clearing. TypeScript and 7 native tests pass. Rebuilt standalone APK successfully; signature verifies. Emulator checks confirmed saved-place and ended-history persistence after force-stop/restart, destination selection, journey ending, replanning and clear-history confirmation/cancellation. Notification acknowledgement now archives journeys; that updated archive path still needs its own end-to-end device test.

Added `tools/inspect_gtfs.py` for local feed inventory (not full validation), exercised on an invalid/expired fixture. No production feeds imported. See [full app and download guide](docs/FULL-APP-AND-DOWNLOADS.md). Native map/search, transit backend/routing, real feeds and release reliability work remain outstanding.

## Native map destination picker — December 14, 2026

Added MapLibre in-app map with online OSM streets, visible attribution, 37 city shortcuts, tap-to-select marker and explicit Use this destination handoff. Selecting/cancelling does not arm tracking. Added a one-time foreground location check with timeout/error messaging. Replaced deprecated SafeAreaView and corrected status-bar contrast.

Android APK rebuilt and signature-verified; TypeScript and 7 mobile tests pass. Emulator showed genuine tiles and validated city selection, map taps, coordinate handoff, disabled confirmation before selection, cancellation preserving the planner, and no location service after selection. Location lookup hit the timeout fallback; a successful locate still needs validation. iPhone native build remains untested. Street-address geocoding, production map hosting and transit routing/data remain outstanding.

## India-first entry and SOS — December 14, 2026

Web opens the nationwide map; the Hyderabad-only planner is separately labelled Sample bus demo. Arbitrary map coordinates can be handed to the native destination alarm. Added web SOS dialog and native SOS tab with local trusted-contact storage/removal, call handoff, editable location-stamped SOS SMS draft, native share sheet and external nearby-hospital Maps search. India emergency shortcut 112 is based on the official MHA ERSS information. No automatic incident detection, hospital messaging or dispatch integration is implemented.

All 28 desktop/mobile browser checks, seven web and seven native unit checks, API checks and TypeScript passed. Android standalone APK rebuilt successfully, signature verified and installed in emulator. Real calling/SMS delivery and physical-device alarm reliability remain unverified. See docs/PRODUCT-STATUS.md for boundaries and integration needs.

## Emergency expansion — December 14, 2026

Added multi-contact/manual-SOS/profile lifecycle, encrypted backend and messaging/verification adapters, live journey-sharing capabilities, configurable travel/directory providers, authorized agency adapter and experimental foreground possible-accident monitoring. Production integrations remain disconnected until licensed providers and verified receiving partners are configured. No locked-screen accident detection, physical-device safety validation or nationwide transit feeds are claimed. Detailed implementation/release dependencies: [EMERGENCY-SAFETY.md](docs/EMERGENCY-SAFETY.md).

## Trusted-contact calling and active SOS GPS — December 15, 2026

Added first-run contact setup, explicit/default-off primary-contact calling preference, Android calling permission/native call intent, once-per-incident reservation and expiry, iPhone call confirmation, and native active-SOS location recording independent of a destination journey. SOS separates contacts, nearby help and experimental foreground accident monitoring. Nearby mapped listings are bounded to GPS, never invent missing phone numbers, and retain external Maps fallbacks. Public directory availability failed during final testing, so no dependable production-directory claim is made.

35 native tests, 21 backend/API tests, TypeScript, clean Android assembly plus final incremental assembly, and iOS JS export passed. Emulator verified contact prompt validation, SOS activation/resolution, changed coordinates across screen dozing, and stopping the SOS tracking notification. Actual contact calls and physical-device crash/background reliability are unverified. No calls/messages/dispatch were sent during testing. Automatic police/hospital/ambulance dispatch remains blocked on authorised receiving partners and production provider integration; ordinary phone apps have platform restrictions. Details: docs/EMERGENCY-SAFETY.md.

## Vehicle airbag alerts — integration prerequisites

No vehicle/airbag integration is implemented. Supporting different cars requires one or more authenticated OEM/telematics event providers, and automatic emergency response requires a contracted dispatch recipient; neither is configured. Do not simulate airbag events as real alerts or route to unverified nearby directory listings. Future work is gated on provider documentation and sandbox access, vehicle-owner consent/account linking, signed and idempotent event ingestion, authorized receiver agreements, honest delivery states, and end-to-end testing with consenting test recipients. See [vehicle airbag integration boundary](docs/EMERGENCY-SAFETY.md).
