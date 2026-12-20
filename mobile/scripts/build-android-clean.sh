#!/bin/sh
# Build from clean dependencies outside synced folders; no APK bundle replacement.
set -eu
project_root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major<22||(major===22&&minor<13))throw Error('Use Node 22.13+ for the Expo toolchain')"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
if [ -d /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ]; then
 export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
fi
build_root=$(mktemp -d "${TMPDIR:-/tmp}/daari-native-clean.XXXXXX")
printf 'Clean native checkout: %s\n' "$build_root"
for name in App.tsx index.js app.json app.config.js package.json package-lock.json tsconfig.json src assets plugins modules tests scripts; do
 if [ -e "$project_root/$name" ]; then cp -R "$project_root/$name" "$build_root/$name"; fi
done
cd "$build_root"
npm ci --no-audit --no-fund
npx expo prebuild --platform android --no-install
# Keep test installations upgradable with the same existing development key.
for candidate in "${DAARI_TEST_KEYSTORE:-}" "$project_root/android/app/debug.keystore" "$project_root/android 2/app/debug.keystore"; do
 if [ -n "$candidate" ] && [ -f "$candidate" ]; then cp "$candidate" android/app/debug.keystore; break; fi
done
./android/gradlew -p android :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
artifact="$build_root/android/app/build/outputs/apk/release/app-release.apk"
mkdir -p "$project_root/builds"
cp "$artifact" "$project_root/builds/daari-android-test.apk"
printf '\nBuilt: %s/builds/daari-android-test.apk\nDevelopment signing only; production signing is a separate release step.\n' "$project_root"
