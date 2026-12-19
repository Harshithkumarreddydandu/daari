import {Platform} from 'react-native';
export const isEmulator=Platform.OS==='android'&&/generic|emulator|sdk_gphone/i.test(`${Platform.constants.Fingerprint} ${Platform.constants.Model}`);
