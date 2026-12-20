import {Alert,Linking,Platform} from 'react-native';
import {readEmergency} from './emergency-storage';
import {emergencySmsDraft,emergencySmsDraftAllowed} from './emergency-message.mjs';
export async function reviewEmergencySms(recipient:{name:string,phone:string},language='en'){
 const draft=emergencySmsDraft(await readEmergency(),recipient,Platform.OS,Date.now(),language);
 return new Promise<void>((resolve,reject)=>{
  Alert.alert('Review SOS message',`To: ${draft.name}\n${draft.phone}\n\n${draft.message}\n\nContinue opens your SMS app. Edit and tap Send there. A listed service may not accept SMS; this does not confirm delivery or dispatch.`,[
   {text:'Cancel',style:'cancel',onPress:()=>resolve()},
   {text:'Open SMS draft',onPress:()=>{void (async()=>{if(!emergencySmsDraftAllowed(await readEmergency(),draft))throw Error('SOS or sharing choices changed. Prepare the message again.');await Linking.openURL(draft.url)})().then(resolve,reject)}}
  ],{cancelable:true,onDismiss:()=>resolve()});
 });
}
