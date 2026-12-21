#!/bin/sh
# Exercise the release APK's native alarm implementation without opening UI or sending messages.
# Emulator only: this probe plays a short alarm and requests vibration.
set -eu
project_root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
sdk_root="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
build_tools="$sdk_root/build-tools/37.0.0"
android_jar="$sdk_root/platforms/android-37.0/android.jar"
serial="${DAARI_ANDROID_TEST_SERIAL:-emulator-5554}"
apk="${1:-$project_root/builds/daari-android-test.apk}"
keystore="${DAARI_TEST_KEYSTORE:-$project_root/android 2/app/debug.keystore}"
mapping="${2:-}"
if [ -d /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ]; then
 export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
 export PATH="$JAVA_HOME/bin:$PATH"
fi
if [ "$("$sdk_root/platform-tools/adb" -s "$serial" shell getprop ro.kernel.qemu | tr -d '\r')" != 1 ]; then
 echo 'Use a booted Android emulator; this probe does not run on physical phones.' >&2
 exit 1
fi
probe_root=$(mktemp -d "${TMPDIR:-/tmp}/daari-alarm-probe.XXXXXX")
trap '"$sdk_root/platform-tools/adb" -s "$serial" uninstall com.daari.journey.alarmprobe >/dev/null 2>&1 || true; rm -rf "$probe_root"' EXIT
mkdir -p "$probe_root/classes" "$probe_root/dex"
python3 - "$mapping" > "$probe_root/names.txt" <<'PY'
import sys,re,pathlib
if not sys.argv[1]:
 print('expo.modules.daarialarm.DaariAlarmModule startAudio triggerVibration audioStatusMap releaseLocked player')
else:
 text=pathlib.Path(sys.argv[1]).read_text()
 block=text.split('expo.modules.daarialarm.DaariAlarmModule -> ',1)[1]
 lines=block.splitlines(); body=[]
 for line in lines[1:]:
  if line and not line[0].isspace() and not line.startswith('#'): break
  body.append(line)
 body='\n'.join(body)
 names=[lines[0].rstrip(':')]
 for name in ['startAudio','triggerVibration','audioStatusMap','releaseLocked']:
  names.append(re.search(r'\b'+name+r'\([^\n]* -> (\S+)',body).group(1))
 names.append(re.search(r'android.media.MediaPlayer player -> (\S+)',body).group(1))
 print(' '.join(names))
PY
read mapped_class mapped_start mapped_vibrate mapped_status mapped_release mapped_player < "$probe_root/names.txt"
cat > "$probe_root/AndroidManifest.xml" <<'MANIFEST'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.daari.journey.alarmprobe">
  <application android:label="Daari alarm test probe" />
  <instrumentation android:name="com.daari.journey.tests.AlarmPlaybackInstrumentation" android:targetPackage="com.daari.journey" />
</manifest>
MANIFEST
javac -source 17 -target 17 -classpath "$android_jar" -d "$probe_root/classes" "$project_root/tests/android/AlarmPlaybackInstrumentation.java"
jar cf "$probe_root/probe.jar" -C "$probe_root/classes" .
"$build_tools/d8" --lib "$android_jar" --min-api 24 --output "$probe_root/dex" "$probe_root/probe.jar"
"$build_tools/aapt2" link -I "$android_jar" --manifest "$probe_root/AndroidManifest.xml" --min-sdk-version 24 --target-sdk-version 36 -o "$probe_root/unsigned.apk"
python3 - "$probe_root/unsigned.apk" "$probe_root/dex/classes.dex" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1],'a') as archive:
 archive.write(sys.argv[2],'classes.dex')
PY
"$build_tools/zipalign" -f 4 "$probe_root/unsigned.apk" "$probe_root/aligned.apk"
"$build_tools/apksigner" sign --ks "$keystore" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out "$probe_root/probe.apk" "$probe_root/aligned.apk"
"$sdk_root/platform-tools/adb" -s "$serial" install -r "$apk"
"$sdk_root/platform-tools/adb" -s "$serial" install -r "$probe_root/probe.apk"
"$sdk_root/platform-tools/adb" -s "$serial" shell am instrument -r -w -e module "$mapped_class" -e start "$mapped_start" -e vibrate "$mapped_vibrate" -e status "$mapped_status" -e release "$mapped_release" -e player "$mapped_player" com.daari.journey.alarmprobe/com.daari.journey.tests.AlarmPlaybackInstrumentation > "$probe_root/result.txt"
cat "$probe_root/result.txt"
node -e "if(!require('fs').readFileSync(process.argv[1],'utf8').includes('passed=true'))process.exit(1)" "$probe_root/result.txt"
