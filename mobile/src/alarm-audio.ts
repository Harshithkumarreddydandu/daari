import { Platform, Vibration } from 'react-native';
import DaariAlarm from '../modules/daari-alarm';
import type { AlarmAudioStatus } from '../modules/daari-alarm';

/**
 * Play the wake-up chime via the native ALARM audio channel alongside alarm-usage vibration.
 */
export async function playTestAlarmAudio(): Promise<AlarmAudioStatus | null> {
  try {
    if (DaariAlarm) {
      const status = await DaariAlarm.playTestAlarm();
      if (Platform.OS === 'android' && typeof status?.audioStarted !== 'boolean') {
        throw Error('Alarm playback did not report its status.');
      }
      return status;
    }
  } catch {
    if (Platform.OS === 'android') throw Error('The phone could not start the alarm sound. Open sound settings and test again.');
  }
  if (Platform.OS === 'android') throw Error('This installation has no working native alarm module. Install the latest Daari APK and test again.');
  try {
    Vibration?.vibrate?.([0, 600, 200, 600, 200, 900], false);
  } catch {}
  return null;
}

/**
 * Start looping alarm sound and vibration until `stopAlarmAudio()` is called.
 */
export async function startLoopAlarmAudio() {
  try {
    if (DaariAlarm && (await DaariAlarm.startLoopAlarm())) {
      return;
    }
  } catch {}
  try {
    Vibration?.vibrate?.([0, 800, 400, 800], true);
  } catch {}
}

/**
 * Stop active alarm sound playback and vibration.
 */
export function stopAlarmAudio() {
  try {
    void DaariAlarm?.stopAlarm().catch(() => {});
  } catch {}
  try {
    Vibration?.cancel?.();
  } catch {}
}
