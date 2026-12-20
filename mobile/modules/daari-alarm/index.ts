import { requireOptionalNativeModule } from 'expo-modules-core';

export type AlarmAudioStatus = {
  alarmVolume?: number;
  alarmMaxVolume?: number;
  notificationVolume?: number;
  notificationMaxVolume?: number;
  ringerMode?: number;
  hasVibrator?: boolean;
};

type NativeDaariAlarm = {
  playTestAlarm(): Promise<AlarmAudioStatus>;
  startLoopAlarm(): Promise<boolean>;
  stopAlarm(): Promise<boolean>;
  getAudioStatus(): Promise<AlarmAudioStatus>;
};

export default requireOptionalNativeModule<NativeDaariAlarm>('DaariAlarm');
