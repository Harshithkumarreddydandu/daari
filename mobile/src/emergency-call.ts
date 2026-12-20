import {AppState,Linking,PermissionsAndroid,Platform} from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import {isEmulator} from './device-location';
import {emergencyPhone} from './emergency-model.mjs';
export async function requestContactCallPermission(){
 if(Platform.OS!=='android')return true;
 const permission=PermissionsAndroid.PERMISSIONS.CALL_PHONE;
 return (await PermissionsAndroid.request(permission,{title:'Call your emergency contact',message:'After an SOS countdown, Daari can call your saved primary contact while the app is visible. Emergency-service numbers still use the phone dialler.',buttonPositive:'Allow',buttonNegative:'Not now'}))===PermissionsAndroid.RESULTS.GRANTED;
}
export async function callPrimaryContact(phone:string,stillAllowed:()=>Promise<boolean>){
 const number=emergencyPhone(phone);
 if(isEmulator)throw Error('Test device: calling is disabled in the emulator. Use a real phone.');
 if(AppState.currentState!=='active')throw Error('Open SOS to call your contact. Phone calling cannot be started from this background state.');
 if(Platform.OS==='android'){
  if(!await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CALL_PHONE))throw Error('Call permission is missing. Tap Call contact to use the dialler.');
 }
 if(!await stillAllowed())throw Error('Automatic call cancelled: SOS or primary-contact settings changed. Use the call button if you still need help.');
 if(AppState.currentState!=='active')throw Error('Open SOS to call your contact. The app left the screen before the call could start.');
 if(Platform.OS==='android')await IntentLauncher.startActivityAsync('android.intent.action.CALL',{data:`tel:${number}`});
 else await Linking.openURL(`tel:${number}`);
}
