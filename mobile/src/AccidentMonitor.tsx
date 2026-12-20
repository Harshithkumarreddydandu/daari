import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,Platform,Pressable,StyleSheet,Text,View,Vibration} from 'react-native';
import {Accelerometer,Gyroscope} from 'expo-sensors';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import {accidentInitial,accidentSample} from './accident-model.mjs';
import {createMonitorLifecycle} from './monitor-lifecycle.mjs';
import {withTimeout} from './async-operation.mjs';
import {emergencyCreate,emergencyLocation} from './emergency-model.mjs';
import {startEmergencyTracking} from './emergency-background';
import {readEmergency,updateEmergency} from './emergency-storage';
export function AccidentMonitor({onOpenContacts}:{onOpenContacts?:()=>void}){
 const [enabled,setEnabled]=useState(false),[starting,setStarting]=useState(false),[status,setStatus]=useState('Off · Active only while Daari stays open on screen.'),[callInfo,setCallInfo]=useState('Automatic calling requires a saved primary contact, your opt-in and phone permission.');
 const lifecycle=useRef(createMonitorLifecycle()).current,mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;lifecycle.stop()}},[lifecycle]);
 function stop(reason:string){lifecycle.stop();if(mounted.current){setStarting(false);setEnabled(false);setStatus(reason)}}
 async function start(){
  if(AppState.currentState!=='active'){setStatus('Open Daari on screen before starting the monitor.');return}
  const token=lifecycle.begin();if(token===null)return;
  setStarting(true);setStatus('Checking sensors & permissions…');let sensorsStarted=false;
  const current=()=>mounted.current&&lifecycle.current(token);
  try{
   const app=AppState.addEventListener('change',state=>{if(current()&&(state==='background'||sensorsStarted&&state!=='active'))stop('Stopped: app left the screen. Re-enable when open.')});
   if(!lifecycle.register(token,()=>app.remove()))return;
   const existing=await readEmergency();if(!current())return;
   if(!existing.contacts.length)throw Error('Save a trusted contact in SOS first.');
   if(!await Accelerometer.isAvailableAsync()||!await Gyroscope.isAvailableAsync())throw Error('Required sensors unavailable.');if(!current())return;
   if(!(await Accelerometer.requestPermissionsAsync()).granted)throw Error('Motion permission denied.');if(!current())return;
   if(!(await Notifications.requestPermissionsAsync()).granted)throw Error('Allow notifications for the 30s safety countdown.');if(!current())return;
   if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Location permission denied.');if(!current())return;
   if(AppState.currentState!=='active')throw Error('Return to Daari and start the monitor again.');
   const fresh=await readEmergency();if(!current())return;
   const primary=fresh.contacts.find(c=>c.primary)||fresh.contacts[0];if(!primary)throw Error('Save a trusted contact in SOS first.');
   setCallInfo(fresh.profile.autoCallPrimary?`${primary.name||'Primary contact'}: ${Platform.OS==='ios'?'iPhone asks you to confirm the call.':'contact call will be attempted once after the countdown, with permission and the app visible.'}`:'Automatic contact calling is OFF. The monitor can start a countdown, but will not automatically call a contact.');
   let state=accidentInitial(),rotation=0,rotationAt=0,fix:Location.LocationObject|null=null,creating=false;
   const locationRequest=Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:0},p=>{if(current())fix=p}).then(sub=>{let removed=false;const dispose=()=>{if(!removed){removed=true;sub.remove()}};if(!current())dispose();return dispose});
   const disposeLocation=await withTimeout(locationRequest,12000,'Location startup timed out. Try the monitor again.');
   if(!lifecycle.register(token,disposeLocation))return;
   if(AppState.currentState!=='active')throw Error('Return to Daari and start the monitor again.');
   Accelerometer.setUpdateInterval(100);Gyroscope.setUpdateInterval(100);
   const gyro=Gyroscope.addListener(v=>{if(current()){rotation=Math.hypot(v.x,v.y,v.z);rotationAt=Date.now()}});
   if(!lifecycle.register(token,()=>gyro.remove()))return;
   const accel=Accelerometer.addListener(v=>{
    if(!current()||AppState.currentState!=='active')return;
    const result=accidentSample(state,{acceleration:Math.hypot(v.x,v.y,v.z),rotation:Date.now()-rotationAt<500?rotation:0,speed:fix?.coords.speed,accuracy:fix?.coords.accuracy,locationAt:fix?.timestamp});state=result.state;
    if(!result.suspected||creating)return;creating=true;
    void (async()=>{
     const stored=await readEmergency();if(!current()||stored.incidents.some(i=>['countdown','activated'].includes(i.status)))return;
     const incident={...emergencyCreate(Crypto.randomUUID(),'possible-accident',30),location:stored.profile.shareLocation?emergencyLocation(fix):null};
     const saved=await updateEmergency(s=>!current()||s.incidents.some(i=>['countdown','activated'].includes(i.status))?s:{...s,incidents:[incident,...s.incidents].slice(0,20)});
     if(!current()||!saved.incidents.some(i=>i.id===incident.id))return;
     if(saved.profile.shareLocation)void startEmergencyTracking().catch(()=>{if(current())setStatus('SOS countdown saved; GPS sharing is unavailable. Open SOS.')});
     Vibration.vibrate([0,500,250,500]);setStatus('Possible impact: 30s SOS countdown started.');
     try{await Notifications.scheduleNotificationAsync({content:{title:'Are you safe?',body:'Possible impact detected. Open Daari SOS to cancel or start help.',sound:'default',data:{screen:'sos',incidentId:incident.id}},trigger:null})}catch{if(current())setStatus('SOS countdown saved; notification unavailable. Open SOS to respond.')}
    })().catch(()=>{if(current())setStatus('Could not prepare SOS. Open SOS or use direct calling. If a countdown is shown, you can cancel it.')}).finally(()=>{creating=false});
   });
   if(!lifecycle.register(token,()=>accel.remove()))return;
   sensorsStarted=true;setEnabled(true);setStatus('Active while screen stays open · Experimental phone-sensor monitor.');
  }catch(e){if(current()){lifecycle.stop(token);if(mounted.current){setEnabled(false);setStarting(false);setStatus(e instanceof Error?e.message:'Monitoring unavailable.')}}}
  finally{if(current())setStarting(false)}
 }
 return <View style={s.panel}>
  <View style={s.headerRow}><Text style={s.title}>Crash & SOS monitor</Text><View style={[s.badge,enabled&&s.badgeOn]}><Text style={[s.badgeText,enabled&&s.badgeTextOn]}>{enabled?'ACTIVE':'EXPERIMENTAL'}</Text></View></View>
  <Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>
  <Text style={s.body}>{callInfo}</Text>
  {!!onOpenContacts&&<Pressable accessibilityRole="button" style={s.secondary} onPress={onOpenContacts}><Text style={s.link}>Set up primary contact & calling</Text></Pressable>}
  <Text style={s.note}>• Detects speed + strong impact + spin + stop while open{"\n"}• Starts 30s SOS countdown (background/lock-screen unavailable){"\n"}• Enable "Call primary contact" under Trusted contacts for Android auto-call</Text>
  <Pressable accessibilityRole="switch" accessibilityState={{checked:enabled,disabled:starting}} disabled={starting} style={[s.primary,enabled&&s.stop]} onPress={()=>{if(enabled)stop('Monitoring disabled.');else void start()}}><Text style={[s.primaryText,enabled&&s.stopText]}>{starting?'Starting monitor…':enabled?'Stop foreground monitor':'Opt in & start monitor'}</Text></Pressable>
  <View style={s.shortcutBox}>
   <Text style={s.subhead}>Side / Power button (3x) SOS</Text>
   <Text style={s.body}>{Platform.OS==='ios'?'iOS reserves Side-button 3x/5x presses for Apple Accessibility & Emergency SOS. You can assign Action Button or Back Tap (Shortcuts app) to open daari://sos.':'Android reserves Power-button 3x/5x presses for built-in System 112 SOS in phone Settings. Apps cannot intercept Power button presses while locked.'}</Text>
   <View style={s.row}>
    <Pressable accessibilityRole="button" style={s.secondary} onPress={()=>void Linking.openSettings().catch(()=>setStatus('Open phone Safety & emergency settings manually.'))}><Text style={s.link}>Phone settings ↗</Text></Pressable>
    <Pressable accessibilityRole="link" style={s.sosBtn} onPress={()=>void Linking.openURL('tel:112').catch(()=>setStatus('Dial 112 manually.'))}><Text style={s.sosText}>Call 112</Text></Pressable>
   </View>
  </View>
 </View>;
}
const s=StyleSheet.create({panel:{gap:12,padding:16,borderRadius:16,backgroundColor:'#f3eddb'},headerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},title:{fontSize:20,fontWeight:'700',color:'#183f35'},badge:{backgroundColor:'#e3d8b8',paddingHorizontal:10,paddingVertical:4,borderRadius:999},badgeOn:{backgroundColor:'#183f35'},badgeText:{fontSize:10,fontWeight:'700',color:'#6b4b16'},badgeTextOn:{color:'#ddf5a1'},body:{fontSize:14,lineHeight:21,color:'#40594c'},note:{fontSize:13,lineHeight:20,color:'#526349'},primary:{padding:15,minHeight:48,borderRadius:14,backgroundColor:'#183f35',alignItems:'center',justifyContent:'center'},primaryText:{color:'#fff',fontWeight:'700',fontSize:15},stop:{backgroundColor:'#fff',borderWidth:1,borderColor:'#973f29'},stopText:{color:'#973f29'},shortcutBox:{gap:8,padding:12,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#e4dac0'},subhead:{fontSize:14,fontWeight:'700',color:'#183f35'},row:{flexDirection:'row',flexWrap:'wrap',gap:8},secondary:{flex:1,minWidth:120,padding:12,minHeight:44,borderRadius:12,borderWidth:1,borderColor:'#cfdbc4',alignItems:'center',justifyContent:'center'},link:{color:'#183f35',fontWeight:'700',fontSize:13},sosBtn:{paddingHorizontal:16,paddingVertical:12,minHeight:44,borderRadius:12,backgroundColor:'#aa342e',alignItems:'center',justifyContent:'center'},sosText:{color:'#fff',fontWeight:'700',fontSize:13}});
