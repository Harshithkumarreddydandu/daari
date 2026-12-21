import {publishJourneyLocation,revokeJourneyShare} from './journey-sharing';
import {arrivalRequests} from './alert-plan.mjs';
import {archiveJourney} from './library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import {Platform} from 'react-native';
import {createAlarm,distanceMeters,evaluateFix,parseAlarm,validPoint} from './alarm-engine.mjs';
import {playTestAlarmAudio,startLoopAlarmAudio,stopAlarmAudio} from './alarm-audio';
import {journeyDistance} from './journey-options.mjs';
import {locationPrecisionStatus} from './location-model.mjs';
import {withTimeout} from './async-operation.mjs';
import {notificationAlarmMode} from './alarm-test-model.mjs';
import type {Alarm,Point} from './alarm-engine.mjs';

const TASK='daari-destination-location-v1',KEY='daari-native-alarm-v1',LEGACY_CHANNELS=['daari-destination-v1','daari-destination-v2'],CHANNEL='daari-destination-v3',CATEGORY='daari-destination',ALARM_SOUND='daari_alarm.wav';
export function triggerAlertVibration(loop=false){if(loop)void startLoopAlarmAudio();else void playTestAlarmAudio().catch(()=>{})}
export function stopAlertVibration(){stopAlarmAudio()}
let pending:Promise<unknown>=Promise.resolve();
function exclusive<T>(action:()=>Promise<T>):Promise<T>{const next=pending.then(action,action);pending=next.catch(()=>{});return next}
async function store(alarm:Alarm|null){if(alarm)await AsyncStorage.setItem(KEY,JSON.stringify(alarm));else await AsyncStorage.removeItem(KEY)}
export async function readAlarm():Promise<Alarm|null>{
  return parseAlarm(await AsyncStorage.getItem(KEY));
}
Notifications.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
export async function configureNotifications(){
  if(Platform.OS==='android'){
    for(const old of LEGACY_CHANNELS)await Notifications.deleteNotificationChannelAsync(old).catch(()=>{});
    await Notifications.setNotificationChannelAsync(CHANNEL,{
      name:'Destination wake-up alarms',
      importance:Notifications.AndroidImportance.MAX,
      sound:ALARM_SOUND,
      audioAttributes:{
        usage:Notifications.AndroidAudioUsage.ALARM,
        contentType:Notifications.AndroidAudioContentType.SONIFICATION,
        flags:{enforceAudibility:true,requestHardwareAudioVideoSynchronization:false}
      },
      enableVibrate:true,
      vibrationPattern:[0,700,250,700,250,1000],
      bypassDnd:true,
      lockscreenVisibility:Notifications.AndroidNotificationVisibility.PUBLIC
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY,[{identifier:'ACKNOWLEDGE',buttonTitle:'Stop alert & end trip',options:{opensAppToForeground:true}}]);
}
async function notify(alarm:Alarm){
  const zone=journeyDistance(alarm.radiusMeters);
  void startLoopAlarmAudio();
  for(const request of arrivalRequests(alarm.id)){
    await Notifications.scheduleNotificationAsync({
      identifier:request.identifier,
      content:{
        title:'Destination nearby · wake up',
        body:`You are within ${zone} of ${alarm.label}. Check your destination. Tap Stop alert & end trip to stop reminders.`,
        sound:ALARM_SOUND,
        categoryIdentifier:CATEGORY,
        data:{journeyId:alarm.id},
        ...(Platform.OS==='android'?{priority:Notifications.AndroidNotificationPriority.MAX,autoDismiss:false,sticky:true,vibrate:[0,700,250,700,250,1000]}:{})
      },
      trigger:request.seconds?{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:request.seconds,...(Platform.OS==='android'?{channelId:CHANNEL}:{})}:Platform.OS==='android'?{channelId:CHANNEL}:null
    });
  }
}
async function clearArrival(alarm:Alarm){
  for(const request of arrivalRequests(alarm.id)){
    await Notifications.cancelScheduledNotificationAsync(request.identifier).catch(()=>{});
    await Notifications.dismissNotificationAsync(request.identifier).catch(()=>{});
  }
}
async function notifyTrainPrep(alarm:Alarm){
  await Notifications.scheduleNotificationAsync({identifier:'daari-train-ready-'+alarm.id,content:{title:'Get ready · My train stop is ahead',body:`Prepare for ${alarm.label}. You are entering the get-ready zone. Keep watching for your station.`,sound:ALARM_SOUND,categoryIdentifier:CATEGORY,data:{journeyId:alarm.id},...(Platform.OS==='android'?{priority:Notifications.AndroidNotificationPriority.MAX,vibrate:[0,700,250,700,250,1000]}:{})},trigger:Platform.OS==='android'?{channelId:CHANNEL}:null});
}
async function stopUpdates(){if(await Location.hasStartedLocationUpdatesAsync(TASK))await Location.stopLocationUpdatesAsync(TASK)}
async function processLocations(locations:Location.LocationObject[],error?:{message:string}){
 const result=await exclusive(async()=>{
  let alarm=await readAlarm();if(!alarm){await stopUpdates();return}
  if(error){await store({...alarm,health:'error',error:error.message});return}
  const ordered=[...locations].sort((a,b)=>a.timestamp-b.timestamp);
  for(const fix of ordered)alarm=evaluateFix(alarm,fix,Date.now());
  await store(alarm);
  const last=ordered.at(-1);
  if(alarm.travelMode==='train'&&alarm.prepTriggeredAt&&!alarm.prepNotified){
    try{await notifyTrainPrep(alarm)}catch(error){await store({...alarm,health:'notification-error',error:String(error)});return}
    alarm={...alarm,prepNotified:true};
    await store(alarm);
  }
  if(alarm.triggeredAt){
    if(!alarm.notified){
      try{await notify(alarm)}catch(error){await store({...alarm,health:'notification-error',error:String(error)});return}
      await store({...alarm,notified:true});
    }
    // Retry shutdown if a previous notification succeeded but stopping updates failed.
    await stopUpdates();
  }
  return {alarm,last};
 });
 // Network requests must never hold the local alert/stop queue or delay notification delivery.
 if(result){
  if(result.alarm.triggeredAt)await revokeJourneyShare(result.alarm.id).catch(()=>{});
  else if(result.last)await publishJourneyLocation(result.alarm.id,result.last).catch(()=>{});
 }
}
TaskManager.defineTask<{locations:Location.LocationObject[]}>(TASK,async({data,error})=>processLocations(data?.locations??[],error??undefined));
export function recordForegroundFix(fix:Location.LocationObject){return processLocations([fix])}
export async function testNotification(){
  // Test native ALARM audio even when notification access is denied or broken.
  const audioStatus=await playTestAlarmAudio();
  await configureNotifications();const permissions=await Notifications.requestPermissionsAsync();
  if(!permissions.granted)throw Error('Sound and vibration were tested directly. Allow notifications in app settings, then test again before starting a journey.');
  for(const id of ['daari-test-now','daari-test-locked']){
    await Notifications.cancelScheduledNotificationAsync(id).catch(()=>{});
    await Notifications.dismissNotificationAsync(id).catch(()=>{});
  }
  const content={
    title:'Daari sound & vibration test',
    body:'Check that you can hear the wake-up chime and feel vibration. Phone volume, Silent/Focus and DND still apply.',
    sound:ALARM_SOUND,
    ...(Platform.OS==='android'?{priority:Notifications.AndroidNotificationPriority.MAX,vibrate:[0,700,250,700,250,1000]}:{})
  };
  await Notifications.scheduleNotificationAsync({
    identifier:'daari-test-now',
    content,
    trigger:Platform.OS==='android'?{channelId:CHANNEL}:null
  });
  await Notifications.scheduleNotificationAsync({
    identifier:'daari-test-locked',
    content:{...content,title:'Daari lock-screen alert test'},
    trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:5,...(Platform.OS==='android'?{channelId:CHANNEL}:{})}
  });
  return audioStatus;
}
export function armAlarm(destination:Point,radius:number,label:string,travelMode:'bus'|'train'|'other'='bus'){return exclusive(async()=>{
  const alarm=createAlarm(destination,radius,label,Date.now(),travelMode);
  if(await readAlarm())throw Error('End the current alarm before starting another.');
  if(!await TaskManager.isAvailableAsync())throw Error('Background tasks are unavailable. Install a native development build; Expo Go is not supported for this journey.');
  if(!await Location.hasServicesEnabledAsync())throw Error('Turn on device location services.');
  await configureNotifications();
  if(!(await Notifications.requestPermissionsAsync()).granted)throw Error('Allow notifications before arming a destination alert.');
  const fg=await Location.requestForegroundPermissionsAsync();
  if(!fg.granted)throw Error('Allow precise location to begin.');
  if(locationPrecisionStatus(fg)==='approximate')throw Error('Precise location is turned off. Enable Precise location in Settings so Daari can detect your stop accurately.');
  if(!(await Location.requestBackgroundPermissionsAsync()).granted)throw Error('Allow background/Always location in Settings for screen-locked tracking.');
  const fix=await withTimeout(Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}),20000,'Location timed out. Move outdoors, check location settings and try Start again. No alarm was armed.');
  if(!validPoint(fix.coords)||!Number.isFinite(fix.timestamp)||fix.timestamp>Date.now()+5000||fix.coords.accuracy===null||!Number.isFinite(fix.coords.accuracy)||fix.coords.accuracy<0||fix.coords.accuracy>100||Date.now()-fix.timestamp>30000)throw Error('Location is not accurate enough yet. Move to an open area and try again.');
  if(distanceMeters(destination,fix.coords)<=radius+(fix.coords.accuracy??0))throw Error('You are already in or close to the alert zone. Choose a farther destination or a smaller radius.');
  await store({...evaluateFix(alarm,fix,Date.now()),locationMocked:fix.mocked===true});
  try{
    await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.High,distanceInterval:0,timeInterval:5000,deferredUpdatesInterval:0,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,activityType:travelMode==='train'?Location.ActivityType.OtherNavigation:Location.ActivityType.AutomotiveNavigation,foregroundService:{notificationTitle:'Daari destination tracking',notificationBody:`Travelling to ${alarm.label}. Open Daari to stop.`,notificationColor:'#234e43',killServiceOnDestroy:false}});
    if(!await Location.hasStartedLocationUpdatesAsync(TASK))throw Error('The device did not start background tracking.');
    return await readAlarm();
  }catch(error){await stopUpdates().catch(()=>{});await store(null);throw error}
})}
export async function endAlarm(expectedId?:string){stopAlertVibration();const endedId=await exclusive(async()=>{
  const alarm=await readAlarm();if(expectedId&&alarm?.id!==expectedId)return;
  if(alarm)await clearArrival(alarm);
  await stopUpdates();if(alarm)await archiveJourney(alarm);await store(null);
  if(alarm){
    await Notifications.dismissNotificationAsync('daari-arrival-'+alarm.id).catch(()=>{});
    await Notifications.dismissNotificationAsync('daari-train-ready-'+alarm.id).catch(()=>{});
  }
  return alarm?.id;
 });
 if(endedId)void revokeJourneyShare(endedId).catch(()=>{});
}
export async function getHealth(){
  const alarm=await readAlarm();if(!alarm)return {alarm:null,healthy:false,reason:'No destination alert is running.'};
  if(alarm.triggeredAt)return {alarm,healthy:false,reason:alarm.notified?'Destination alert notification requested. Acknowledge to end.':'Alert notification failed or is pending. Check system notification settings.'};
  const [running,background,notifications]=await Promise.all([Location.hasStartedLocationUpdatesAsync(TASK),Location.getBackgroundPermissionsAsync(),Notifications.getPermissionsAsync()]);
  if(!running||!background.granted||!notifications.granted)return {alarm,healthy:false,reason:'Tracking interrupted or permission missing. End and re-arm after checking Settings.'};
  if(!alarm.lastFixAt||Date.now()-alarm.lastFixAt>60000)return {alarm,healthy:false,reason:'No recent trustworthy location. Do not rely on this alert.'};
  if(alarm.health==='inaccurate'||alarm.health==='stale'||alarm.health==='error'||alarm.health==='outside-region')return {alarm,healthy:false,reason:'Location is inaccurate, stale or unavailable. Keep a backup alarm.'};
  return {alarm,healthy:true,reason:'Destination alert is on. Keep your phone powered on and check for location warnings.'};
}
Notifications.addNotificationReceivedListener?.(notification=>{
  const id=notification.request.identifier||'';
  const mode=notificationAlarmMode(id);
  if(mode)triggerAlertVibration(mode==='loop');
});
Notifications.addNotificationResponseReceivedListener(response=>{
  if(response.actionIdentifier==='ACKNOWLEDGE'){
    const id=response.notification.request.content.data?.journeyId;
    if(typeof id==='string')void endAlarm(id).catch(()=>{});
  }
});

// Handle an acknowledgement that launched the app from a stopped process.
void Notifications.getLastNotificationResponseAsync().then(response=>{
  if(response?.actionIdentifier==='ACKNOWLEDGE'){
    const id=response.notification.request.content.data?.journeyId;
    if(typeof id==='string')return endAlarm(id).then(()=>Notifications.clearLastNotificationResponseAsync());
  }
}).catch(()=>{});
