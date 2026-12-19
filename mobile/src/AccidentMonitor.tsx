import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,Pressable,Text,View,Vibration} from 'react-native';
import {Accelerometer,Gyroscope} from 'expo-sensors';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import {accidentInitial,accidentSample} from './accident-model.mjs';
import {emergencyCreate,emergencyLocation} from './emergency-model.mjs';
import {startEmergencyTracking} from './emergency-background';
import {readEmergency,updateEmergency} from './emergency-storage';
export function AccidentMonitor(){
 const [enabled,setEnabled]=useState(false),[status,setStatus]=useState('Experimental possible-accident monitoring is off. Foreground only; no crash-detection guarantee.');
 const active=useRef(false),cleanup=useRef<()=>void>(()=>{});
 useEffect(()=>()=>{active.current=false;cleanup.current()},[]);
 async function start(){
  if(active.current)return;setStatus('Checking sensors and permissions…');
  try{if(!(await readEmergency()).contacts.length)throw Error('Save an emergency contact in SOS first.');if(!await Accelerometer.isAvailableAsync()||!await Gyroscope.isAvailableAsync())throw Error('Required sensors unavailable.');if(!(await Accelerometer.requestPermissionsAsync()).granted)throw Error('Motion permission denied.');if(!(await Notifications.requestPermissionsAsync()).granted)throw Error('Allow notifications for the safety countdown.');if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Location permission denied.');
   active.current=true;setEnabled(true);let state=accidentInitial(),rotation=0,rotationAt=0,fix:Location.LocationObject|null=null,creating=false;
   const sub=AppState.addEventListener('change',s=>{if(s!=='active'){active.current=false;cleanup.current();setEnabled(false);setStatus('Monitoring stopped: app left the foreground. Restart explicitly when visible.')}});
   cleanup.current=()=>sub.remove();
   const loc=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:0},p=>{fix=p});
   cleanup.current=()=>{sub.remove();loc.remove()};
   if(!active.current){loc.remove();sub.remove();return}
   Accelerometer.setUpdateInterval(100);Gyroscope.setUpdateInterval(100);
   const gyro=Gyroscope.addListener(v=>{rotation=Math.hypot(v.x,v.y,v.z);rotationAt=Date.now()});
   cleanup.current=()=>{sub.remove();loc.remove();gyro.remove()};
   const accel=Accelerometer.addListener(v=>{if(!active.current)return;const result=accidentSample(state,{acceleration:Math.hypot(v.x,v.y,v.z),rotation:Date.now()-rotationAt<500?rotation:0,speed:fix?.coords.speed,accuracy:fix?.coords.accuracy,locationAt:fix?.timestamp});state=result.state;if(!result.suspected||creating)return;creating=true;void (async()=>{const existing=await readEmergency();if(existing.incidents.some(i=>['countdown','activated'].includes(i.status)))return;const incident={...emergencyCreate(Crypto.randomUUID(),'possible-accident',30),location:existing.profile.shareLocation?emergencyLocation(fix):null};await updateEmergency(s=>s.incidents.some(i=>['countdown','activated'].includes(i.status))?s:{...s,incidents:[incident,...s.incidents].slice(0,20)});if(existing.profile.shareLocation)void startEmergencyTracking().catch(()=>{});Vibration.vibrate([0,500,250,500]);await Notifications.scheduleNotificationAsync({content:{title:'Are you safe?',body:'Possible accident signals. Open Daari SOS to cancel or request help. No agency has been notified.',sound:'default',data:{screen:'sos',incidentId:incident.id}},trigger:null});setStatus('Possible accident signals: open SOS and respond to the 30-second countdown.');})().catch(()=>setStatus('Could not prepare SOS. Call 112 directly if needed.')).finally(()=>{creating=false})});
   cleanup.current=()=>{sub.remove();loc.remove();gyro.remove();accel.remove()};setStatus('Experimental monitoring active while this app stays visible. Uses movement, impact, rotation and stopping signals. Background/locked-screen detection unavailable.');
  }catch(e){active.current=false;cleanup.current();setEnabled(false);setStatus(e instanceof Error?e.message:'Monitoring unavailable.')}
 }
 return <View style={{gap:12,padding:16,borderRadius:14,backgroundColor:'#f3eddb'}}><Text style={{fontWeight:'700',color:'#183f35'}}>Possible-accident detection · Experimental</Text><Text accessibilityLiveRegion="polite">{status}</Text><Pressable accessibilityRole="switch" accessibilityState={{checked:enabled}} style={{padding:14}} onPress={()=>{if(enabled){active.current=false;cleanup.current();setEnabled(false);setStatus('Monitoring disabled.')}else void start()}}><Text>{enabled?'Stop monitoring':'Opt in and start foreground monitoring'}</Text></Pressable><Pressable accessibilityRole="link" style={{padding:14}} onPress={()=>void Linking.openURL('tel:112')}><Text>Call 112 now</Text></Pressable></View>
}
