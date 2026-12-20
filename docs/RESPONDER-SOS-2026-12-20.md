# Nearby responder handoff and phone SOS setup

December 20, 2026.

- Nearby hospital/police/ambulance listings with usable numbers now have a reviewable SOS SMS action in both the nearby view and active-SOS listing strip. The draft uses current saved SOS/profile data, validates the recipient, shows the complete recipient/message for confirmation, and opens the phone's SMS composer. It never sends automatically. Consent revocation or incident resolution before the handoff blocks the draft. Landline listings may not accept SMS; no receiving partnership or delivery is implied.
- Manually reported accident messages now say an accident was reported. Sensor-triggered possible-accident messages explicitly remain unconfirmed, in English and Telugu.
- Location text validates timestamps and coordinates, marks stale fixes, respects location/medical sharing choices and identifies pins as recorded snapshots. Removed misleading moving-live-share wording from SMS and standard share actions.
- Added an expandable phone Emergency SOS / Google Maps live-sharing setup panel on SOS and the monitor screen. It links to official instructions and opens general Android Settings or Google Maps for user setup. It does not intercept power-button presses, silently activate device Emergency SOS, or start Google location sharing. Apple India three-press and Google's supported-Android five-press guidance are distinguished.
- Added the ambulance Google Maps fallback to the active SOS view. A failed OSM/Photon directory request no longer prevents trying a separately configured Google hospital adapter. Failed/empty searches no longer leave the active strip falsely claiming it is still searching.
- Corrected the banner action label to Activate SOS now; contact SMS actions explicitly say Review. Existing consented primary-contact calling and active-SOS on-device GPS tracking remain in place.

## Verification

TypeScript, 87 native checks, 42 backend/database checks, seven web unit checks and 52 desktop/mobile browser checks passed (188 tests). Native tests include draft privacy, recipient/URI rejection, incident cancellation after preview, unconfirmed accident wording and invalid/future location timestamps. Final Android/iOS Hermes exports passed. No real call or SMS was sent, no hardware-button shortcut was exercised, and no live provider dispatch/acknowledgement was tested.

Clean Android ARM64 Release assembly and final incremental assembly passed; app/config/src match the clean build checkout with zero differences. APK v2 signature and 16 KiB alignment verification passed. Artifact: `mobile/builds/Daari-SOS-Friends-2026-12-20.apk` (41,533,589 bytes), SHA-256 `e38a30869e2f3fe5321015192e846f6762624c8bb1de10b7a238975637f5aaa5`. Development signing only. Existing installations need the new APK to exercise these changes. This is a friends-testing build, not a validated emergency dispatcher.

[Friends test guide](FRIEND-SOS-GUIDE.md).
