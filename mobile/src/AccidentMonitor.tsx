import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,Platform,Pressable,StyleSheet,Text,View,Vibration} from 'react-native';
import {Accelerometer,Gyroscope} from 'expo-sensors';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import {accidentInitial,accidentSample} from './accident-model.mjs';
import {emergencyCreate,emergencyLocation} from './emergency-model.mjs';
import {startEmergencyTracking} from './emergency-background';
import {readEmergency,updateEmergency} from './emergency-storage';
export function AccidentMonitor(){
 const [enabled,setEnabled]=useState(false),[status,setStatus]=useState('Off · Active only while Daari stays open on screen.');
 const active=useRef(false),cleanup=useRef<()=>void>(()=>{});
 useEffect(()=>()=>{active.current=false;cleanup.current()},[]);
 async function start(){
  if(active.current)return;setStatus('Checking sensors & permissions…');
  try{if(!(await readEmergency()).contacts.length)throw Error('Save a trusted contact in SOS first.');if(!await Accelerometer.isAvailableAsync()||!await Gyroscope.isAvailableAsync())throw Error('Required sensors unavailable.');if(!(await Accelerometer.requestPermissionsAsync()).granted)throw Error('Motion permission denied.');if(!(await Notifications.requestPermissionsAsync()).granted)throw Error('Allow notifications for the 30s safety countdown.');if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Location permission denied.');
   active.current=true;setEnabled(true);let state=accidentInitial(),rotation=0,rotationAt=0,fix:Location.LocationObject|null=null,creating=false;
   const sub=AppState.addEventListener('change',s=>{if(s!=='active'){active.current=false;cleanup.current();setEnabled(false);setStatus('Stopped: app left the screen. Re-enable when open.')}});
   cleanup.current=()=>sub.remove();
   const loc=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:0},p=>{fix=p});
   cleanup.current=()=>{sub.remove();loc.remove()};
   if(!active.current){loc.remove();sub.remove();return}
   Accelerometer.setUpdateInterval(100);Gyroscope.setUpdateInterval(100);
   const gyro=Gyroscope.addListener(v=>{rotation=Math.hypot(v.x,v.y,v.z);rotationAt=Date.now()});
   cleanup.current=()=>{sub.remove();loc.remove();gyro.remove()};
   const accel=Accelerometer.addListener(v=>{if(!active.current)return;const result=accidentSample(state,{acceleration:Math.hypot(v.x,v.y,v.z),rotation:Date.now()-rotationAt<500?rotation:0,speed:fix?.coords.speed,accuracy:fix?.coords.accuracy,locationAt:fix?.timestamp});state=result.state;if(!result.suspected||creating)return;creating=true;void (async()=>{const existing=await readEmergency();if(existing.incidents.some(i=>['countdown','activated'].includes(i.status)))return;const incident={...emergencyCreate(Crypto.randomUUID(),'possible-accident',30),location:existing.profile.shareLocation?emergencyLocation(fix):null};await updateEmergency(s=>s.incidents.some(i=>['countdown','activated'].includes(i.status))?s:{...s,incidents:[incident,...s.incidents].slice(0,20)});if(existing.profile.shareLocation)void startEmergencyTracking().catch(()=>{});Vibration.vibrate([0,500,250,500]);await Notifications.scheduleNotificationAsync({content:{title:'Are you safe?',body:'Possible impact detected. Open Daari SOS to cancel or start help.',sound:'default',data:{screen:'sos',incidentId:incident.id}},trigger:null});setStatus('Possible impact: 30s SOS countdown started.');})().catch(()=>setStatus('Could not prepare SOS. Call 112 directly if needed.')).finally(()=>{creating=false})});
   cleanup.current=()=>{sub.remove();loc.remove();gyro.remove();accel.remove()};setStatus('Active while screen stays open · Experimental phone-sensor monitor.');
  }catch(e){active.current=false;cleanup.current();setEnabled(false);setStatus(e instanceof Error?e.message:'Monitoring unavailable.')}
 }
 return <View style={s.panel}>
  <View style={s.headerRow}><Text style={s.title}>Crash & SOS monitor</Text><View style={[s.badge,enabled&&s.badgeOn]}><Text style={[s.badgeText,enabled&&s.badgeTextOn]}>{enabled?'ACTIVE':'EXPERIMENTAL'}</Text></View></View>
  <Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>
  <Text style={s.note}>• Detects speed + strong impact + spin + stop while open{"\n"}• Starts 30s SOS countdown (background/lock-screen unavailable){"\n"}• Enable "Call primary contact" under Trusted contacts for Android auto-call</Text>
  <Pressable accessibilityRole="switch" accessibilityState={{checked:enabled}} style={[s.primary,enabled&&s.stop]} onPress={()=>{if(enabled){active.current=false;cleanup.current();setEnabled(false);setStatus('Monitoring disabled.')}else void start()}}><Text style={[s.primaryText,enabled&&s.stopText]}>{enabled?'Stop foreground monitor':'Opt in & start monitor'}</Text></Pressable>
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
