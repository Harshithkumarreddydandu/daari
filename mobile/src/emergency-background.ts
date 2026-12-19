import {Alert} from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {readEmergency,updateEmergency} from './emergency-storage';
import {emergencyLocation} from './emergency-model.mjs';
import {trustworthyLocation} from './location-model.mjs';
const TASK='daari-emergency-location-v1';
let generation=0;
const active=(s:Awaited<ReturnType<typeof readEmergency>>)=>s.profile.shareLocation&&s.incidents.some(i=>['countdown','activated'].includes(i.status));
export async function stopEmergencyTracking(){generation++;if(await Location.hasStartedLocationUpdatesAsync(TASK))await Location.stopLocationUpdatesAsync(TASK)}
async function recordLocations(locations:Location.LocationObject[]){
 const state=await readEmergency();if(!active(state))return;
 const fix=[...locations].sort((a,b)=>b.timestamp-a.timestamp).find(p=>trustworthyLocation(p));if(!fix)return;
 const location=emergencyLocation(fix);
 await updateEmergency(s=>!s.profile.shareLocation?s:{...s,incidents:s.incidents.map(i=>['countdown','activated'].includes(i.status)&&(!i.location||i.location.timestamp<fix.timestamp)?{...i,location}:i)});
}
export async function recordEmergencyFix(fix:Location.LocationObject){await recordLocations([fix])}
TaskManager.defineTask<{locations:Location.LocationObject[]}>(TASK,async({data,error})=>{
 const state=await readEmergency();if(!active(state)){await stopEmergencyTracking();return}
 if(!error)await recordLocations(data?.locations||[]);
});
export async function startEmergencyTracking(){
 const epoch=++generation;if(!active(await readEmergency()))return false;
 if(!await Location.hasServicesEnabledAsync())throw Error('Turn on location for SOS tracking. Calling is still available.');
 if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Allow location to include it in SOS.');
 let bg=await Location.getBackgroundPermissionsAsync();
 if(!bg.granted){
  const consent=await new Promise<boolean>(resolve=>Alert.alert('Background location for active SOS','Daari collects location data to update your SOS coordinates even when the app is closed or not in use during an active SOS. Tracking runs only while SOS is active and stops when you cancel or resolve the incident.',[{text:'Not now',style:'cancel',onPress:()=>resolve(false)},{text:'Continue',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
  if(!consent)throw Error('Background location not enabled. Keep SOS open to update your location.');
  bg=await Location.requestBackgroundPermissionsAsync();
 }
 if(!bg.granted)throw Error('Background location is not allowed. Keep SOS open to refresh your location.');
 if(epoch!==generation||!active(await readEmergency()))return false;
 await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.High,timeInterval:5000,distanceInterval:0,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,foregroundService:{notificationTitle:'Daari SOS location active',notificationBody:'Location is being recorded for your active SOS. Open Daari to stop.',notificationColor:'#aa342e',killServiceOnDestroy:false}});
 if(!active(await readEmergency())){await stopEmergencyTracking();return false}
 return true;
}
