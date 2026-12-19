#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node scripts/doctor-ios.mjs
if ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
  echo 'Open Xcode and complete its first-launch setup and agreements yourself, then rerun this command.' >&2
  exit 1
fi
npx expo prebuild --platform ios --no-install
pod install --project-directory=ios
printf '\nReady: open ios/Daari.xcworkspace, select your signing team and connected iPhone, then Run.\n'
