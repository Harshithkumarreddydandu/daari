# Samsung sound-test follow-up — December 21, 2026

The owner reported that tapping **Test sound & vibration** on their father's Samsung phone produced neither sound nor vibration. The exact Samsung device state and installed APK version were unavailable; this review does not claim that the physical-phone failure has been reproduced or resolved there.

Subsequent owner feedback: the features are now working, and the owner requested committing and pushing the changes to GitHub. This is owner-reported acceptance following the build 5 delivery; no device model or detailed locked-screen/background test sequence was supplied.

## Android 0.3.1 / build 5

- Test native ALARM audio before requesting notification permission. Denied notification access no longer prevents the direct sound/vibration test from running. Notifications remain required before a journey can start.
- Report native playback errors instead of silently falling back to vibration and appearing to complete the test.
- Remove separate touch/notification haptics from the sound-test path. Expo haptics schedules another vibration asynchronously; sending that alongside the ALARM waveform can replace the intended vibration. Tests now make only the native alarm request.
- Request transient ALARM audio focus. Try the bundled WAV, then the phone's default alarm and notification sounds, then a generated alarm tone if playback cannot initialize. Release failed MediaPlayers and audio focus on completion/stop.
- Hold a MediaPlayer partial wake lock during playback, with the corresponding manifest permission.
- Preserve a continuous arrival alarm when the notification listener receives an arrival notification or reminder. Previously that listener requested a short test chime, replacing the looping player.
- Add **Settings → Alarm sound & vibration**, available without choosing a destination. Show playback-start status, Alarm volume, vibration availability/request status, unavailable audio focus, DND and battery guidance. These indicate system requests/settings, not proof that a person heard or felt an alert.
- Add explicit **Alarm volume + / −** buttons and the system's Alarm-stream volume panel, plus sound-settings and app-permission/battery shortcuts. Volume changes happen only after a user tap; the app does not automatically change volume or bypass DND. Block the journey test confirmation when Alarm volume is zero or playback was rejected. The user must explicitly confirm hearing the alarm.
- Show app/build version in Settings. The versioned filename avoids confusing the new APK with an older attachment.

## Verification

- 100 mobile logic/regression tests and TypeScript passed.
- Clean ARM64 release build passed (776 Gradle tasks). APK v2 signature and 16 KiB zip alignment passed.
- The actual minified release APK passed native instrumentation on Android API 37: bundled WAV present, MediaPlayer playing, vibration accepted, continuous playback survives a short test request, and stop releases the player.
- The probe executes without opening an Activity. Android denied audio focus in that background instrumentation context; playback still initialized. This is not evidence that foreground audio focus or Samsung physical-device sound was verified.
- The WAV is 4.2 seconds, mono 44.1 kHz, with nonzero audio (peak approximately 0.879 of full scale).

Artifact: `mobile/builds/daari-android-0.3.1-build5.apk`; metadata and SHA-256 are in `mobile/builds/build-info.json`. This is a development-signed test APK. No new iOS Simulator app was built.

To repeat native acceptance against a clean release build, boot a test emulator and run:

```sh
sh mobile/scripts/test-alarm-android.sh \
  mobile/builds/daari-android-test.apk \
  /path/to/clean-checkout/android/app/build/outputs/mapping/release/mapping.txt
```

The script uses the existing test signing key, installs the APK on an emulator, runs a separate disposable instrumentation package, and removes that test package afterwards. It sends no messages and opens no emergency actions. It reads R8's mapping so production obfuscation does not need to be disabled.

## Samsung follow-up checks

Install build 5 over the existing app, open **Settings → Alarm sound & vibration**, and test. If there is no sound, retain the displayed diagnostic text. Use **Alarm volume +** if muted and check DND alarm allowances. For background journeys, set Daari Battery to Unrestricted and remove it from Samsung Sleeping/Deep sleeping apps. Verify an actual locked-screen arrival separately; a working foreground sound test is not a background reliability test.

References: [Android audio-focus requirements](https://developer.android.com/media/optimize/audio-focus), [MediaPlayer background playback and wake locks](https://developer.android.com/media/platform/mediaplayer/background), [Samsung sleeping-app controls](https://www.samsung.com/us/support/answer/ANS10003442/).
