# Run Daari on your iPhone

Prepared December 14, 2026. Daari targets Android and iPhone together. JavaScript exports do not create an iPhone installation file; Xcode must compile and sign the native app.

## This Mac

- Apple Silicon, macOS 27.3, sufficient free storage observed.
- Node 22.23.1 available at `/opt/homebrew/opt/node@22/bin/node`.
- CocoaPods 1.17.0 installed.
- iOS project generated at `mobile/ios/Daari.xcodeproj`.
- Background location and usage descriptions configured.
- Local notifications configured without the unused APNs push entitlement (`enableRemoteNotifications: false`). No Critical Alerts entitlement is requested.
- Full Xcode 27.2 is installed and selected.
- iOS workspace and CocoaPods dependencies are prepared at `mobile/ios/Daari.xcworkspace`.
- Xcode Simulator build succeeded on December 14, 2026 without signing; physical iPhone signing and device testing are still required.

## First step

Full Xcode is already installed and selected on this Mac. Only signing and physical-device testing remain. If setup changes later, install Xcode from Apple's Mac App Store: https://apps.apple.com/app/xcode/id497799835?mt=12 . Open it, complete Apple sign-in and component installation yourself, and keep passwords and verification codes out of the project.

In Xcode > Settings > Locations, confirm that the installed Xcode is selected under Command Line Tools.

## Project preparation

Once full Xcode is installed and selected, run from `mobile/`:

```sh
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
npm run doctor:ios
npm run prepare:ios
```

The preparation script checks the toolchain and first-launch setup, regenerates iOS source and installs native pods. It does not accept Apple's agreements or enter credentials. Open the resulting `ios/Daari.xcworkspace` (not the `.xcodeproj` after pods are installed).

## Simulator build and test — December 14, 2026

The current emergency-safety source was regenerated with `npm run prepare:ios` and all 116 CocoaPods dependencies installed. Xcode 27.2 built the **Release** app successfully for iOS Simulator (arm64 and x86_64). The embedded JavaScript bundle runs without Metro. The app was installed and launched on the iPhone 18 Pro / iOS 27.2 simulator; map tiles and an address-search result screen were observed.

Local artifact: `mobile/builds/ios-simulator/Daari.app`. Build metadata: `mobile/builds/ios-simulator/build-info.json`. This is a simulator application, not an IPA for installation on a physical iPhone.

For subsequent simulator builds, from `mobile/`:

```sh
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
npm run build:ios:simulator
xcrun simctl list devices booted
xcrun simctl install booted builds/ios-simulator/Daari.app
xcrun simctl launch booted com.daari.journey
```

Boot a simulator in Device Hub first. If multiple simulators are booted, replace `booted` with the intended simulator's UDID. The build script defaults to this Mac's architecture; the recorded initial Xcode build produced a universal simulator app.

Xcode 27 uses [Device Hub](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub/) for simulated and physical devices. Its app is under `Xcode.app/Contents/Applications/DeviceHub.app`; the older Simulator.app path is absent on this installation.

TypeScript and the 16 native unit checks pass. Simulator launch/map rendering are smoke checks, not complete emergency acceptance testing. Automated UI interaction was blocked by the local computer-use timeout and macOS denying assistive access to the fallback UI automation process. SOS button flows/contact persistence were therefore not verified on iOS in this session. No accessibility permissions were changed. Screenshots and runtime evidence are in the ignored `test-results/ios-safety-review/` directory; build output is in `/tmp/daari-ios-safety-build.log`.

The user chose simulator-only testing for now. No physical iPhone installation, Apple account change, signing certificate creation, real emergency call, SMS send or dispatch test was performed. The running app is left available in Device Hub for manual testing.

## Connect and sign

1. Connect your iPhone by cable, unlock it and accept Trust This Computer on the phone.
2. Add your Apple Account in Xcode > Settings > Apple Accounts.
3. In the Daari target's Signing & Capabilities, enable automatic signing and choose your team. If the bundle identifier is unavailable, choose an available identifier in `app.json` under `expo.ios.bundleIdentifier`, then regenerate the project before proceeding.
4. Select the connected iPhone as the run destination. If iPhone Developer Mode is required, follow Apple's device prompt. Do not disable general device security protections.
5. Build and Run. For final device testing use the Release configuration, which embeds JavaScript and runs without Metro. `npm run ios:device` selects the Release configuration once signing is configured.

A personal Apple Account can be used for personal-device development; free provisioning expires after seven days and requires rebuilding/reinstalling. App Store/TestFlight distribution requires Apple Developer Program membership. Do not purchase membership solely to work around a missing Xcode installation.

The generated Podfile defaults to iOS 16.4 or later; confirm your phone model/iOS version before device installation. An iOS JavaScript export is not proof that this native project compiles or that background alerts work.

## First device test

Use a controlled test while someone else navigates/drives; do not depend on an unvalidated alert during a real sleep journey. Verify address search and map pin, test notification sound, allow location and notifications, start a destination outside your alert radius, lock the phone, approach the zone, and check notification timing, sound and acknowledgement. Repeat with Silent/Focus/Low Power Mode, denied permissions, poor GPS and interrupted tracking. Standard iPhone notifications obey the user's settings; the app does not bypass Silent/Focus.

Official references:
- Xcode downloads: https://developer.apple.com/xcode/resources/
- Apple account and Personal Team limits: https://developer.apple.com/help/account/basics/about-your-developer-account/
- Running on a device: https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices
- Push entitlement applies to remote/APNs notifications: https://developer.apple.com/library/archive/documentation/Miscellaneous/Reference/EntitlementKeyReference/Chapters/EnablingLocalAndPushNotifications.html

## Emergency safety update

New native dependencies include Expo SecureStore, Sensors and Crypto. Rebuild the iPhone native project; an older binary cannot load these modules through a JavaScript-only update. Copy `mobile/.env.example` to private local Expo configuration for an authorized HTTPS backend, then rebuild. Profiles/contacts stay on the device until an explicit upload; background/locked-screen accident detection is unavailable. Motion monitoring is an opt-in foreground experiment and normal notifications still obey Silent/Focus. See [emergency setup and validation](EMERGENCY-SAFETY.md). An iOS JavaScript export does not validate a signed iPhone binary or physical-device behavior.
