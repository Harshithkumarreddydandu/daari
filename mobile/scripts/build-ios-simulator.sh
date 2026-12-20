#!/bin/sh
# Simulator-only Release build. A physical iPhone still requires Apple signing.
set -eu
cd "$(dirname "$0")/.."
node scripts/doctor-ios.mjs
if [ ! -d ios/Daari.xcworkspace ]; then
  echo 'Run npm run prepare:ios first.' >&2
  exit 1
fi
build_directory="${DAARI_IOS_DERIVED_DATA:-${TMPDIR:-/tmp}/daari-ios-simulator}"
xcodebuild -workspace ios/Daari.xcworkspace -scheme Daari \
  -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' "ARCHS=$(uname -m)" ONLY_ACTIVE_ARCH=YES \
  -derivedDataPath "$build_directory" -jobs 4 CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO build
mkdir -p builds/ios-simulator
ditto "$build_directory/Build/Products/Release-iphonesimulator/Daari.app" builds/ios-simulator/Daari.app
printf '\nSimulator app: %s/builds/ios-simulator/Daari.app\nNot an installable physical-iPhone IPA.\n' "$PWD"
