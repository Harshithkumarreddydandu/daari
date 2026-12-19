#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -d /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
fi
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
if [ ! -d "$ANDROID_HOME/platforms" ]; then
  echo "Android SDK missing at $ANDROID_HOME. Install SDK platforms and build tools first." >&2
  exit 1
fi
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
cd ..
mkdir -p builds
cp android/app/build/outputs/apk/release/app-release.apk builds/daari-android-test.apk
printf '\nAPK: %s/builds/daari-android-test.apk\n' "$PWD"
printf 'Local testing build signed with the development key; not for store publication.\n'
