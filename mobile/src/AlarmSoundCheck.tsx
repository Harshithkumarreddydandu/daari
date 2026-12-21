import React,{useState} from 'react';
import {Linking,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Notifications from 'expo-notifications';
import {playTestAlarmAudio,stopAlarmAudio} from './alarm-audio';
import {alarmTestSummary} from './alarm-test-model.mjs';
import DaariAlarm from '../modules/daari-alarm';

export async function changeAlarmVolume(step:number){
 if(!DaariAlarm)throw Error('Install the latest Daari APK to use Alarm volume controls.');
 return DaariAlarm.adjustAlarmVolume(step);
}

export async function openAlarmSoundSettings(){
 if(Platform.OS==='android'){
  try{await changeAlarmVolume(0);return}catch{}
  try{await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.SOUND_SETTINGS);return}catch{}
 }
 await Linking.openSettings();
}

export function AlarmSoundCheck({activeJourney=false}:{activeJourney?:boolean}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 async function test(){
  if(busy)return;setBusy(true);setStatus('Playing alarm sound and vibration…');
  try{
   const audio=await playTestAlarmAudio();
   let detail=alarmTestSummary(audio);
   try{if(!(await Notifications.getPermissionsAsync()).granted)detail+='\nNotifications are not allowed. Enable them in app settings before starting a journey.'}catch{}
   setStatus(detail);
  }catch(error){setStatus(error instanceof Error?error.message:'Alarm test failed. Open sound settings and try again.')}finally{setBusy(false)}
 }
 const button=(label:string,onPress:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} style={[s.button,disabled&&s.disabled]} onPress={onPress}><Text style={s.label}>{label}</Text></Pressable>;
 async function adjustVolume(step:number){
  try{const value=await changeAlarmVolume(step);setStatus(`Alarm volume: ${value.alarmVolume} / ${value.alarmMaxVolume}. Tap Test alarm sound & vibration again.`)}catch{setStatus('Could not change Alarm volume. Check sound settings and Do Not Disturb.');void openAlarmSoundSettings().catch(()=>{})}
 }
 return <View style={s.card}>
  <Text style={s.title}>Alarm sound & vibration</Text>
  <Text style={s.text}>Test on this phone now. This plays directly through Alarm audio even if notifications are disabled.</Text>
  {button(busy?'Testing…':'Test alarm sound & vibration',()=>void test(),busy||activeJourney)}
  {!activeJourney&&button('Stop test sound',()=>{stopAlarmAudio();setStatus('Test stopped. Test again after changing sound settings.')} ,busy)}
  {activeJourney&&<Text style={s.text}>End your active journey before running a separate sound test.</Text>}
  {!!status&&<Text accessibilityLiveRegion="polite" selectable style={s.text}>{status}</Text>}
  {Platform.OS==='android'&&<View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>{button('Alarm volume +',()=>void adjustVolume(1),busy)}{button('Alarm volume −',()=>void adjustVolume(-1),busy)}</View>}
  {button('Open Alarm volume controls',()=>void openAlarmSoundSettings().catch(()=>setStatus('Open Settings → Sounds and vibration, and raise Alarm volume.')))}
  {button('Open Daari permissions & battery settings',()=>void Linking.openSettings().catch(()=>setStatus('Open Settings → Apps → Daari → Battery → Unrestricted.')))}
  <Text style={s.text}>Samsung: raise Alarm volume, allow vibration, and set Daari Battery to Unrestricted. Remove it from Sleeping / Deep sleeping apps for background journeys.</Text>
 </View>;
}
const s=StyleSheet.create({card:{padding:20,gap:14,borderRadius:26,backgroundColor:'#fff'},title:{fontSize:22,fontWeight:'700',color:'#183f35'},text:{fontSize:14,lineHeight:22,color:'#526349'},label:{fontSize:14,fontWeight:'700',color:'#183f35'},button:{padding:15,minHeight:48,borderRadius:12,borderWidth:1,borderColor:'#dfe5d6'},disabled:{opacity:.5}});
