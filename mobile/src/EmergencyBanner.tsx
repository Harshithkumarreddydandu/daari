import React,{useEffect,useState} from 'react';
import {Linking,Pressable,Text,View} from 'react-native';
import {stopEmergencyTracking} from './emergency-background';
import {readEmergency,updateEmergency} from './emergency-storage';
import {emergencyTransition} from './emergency-model.mjs';
import type {EmergencyIncident} from './emergency-model.mjs';
export function EmergencyBanner({onOpen}:{onOpen:()=>void}){
 const [incident,setIncident]=useState<EmergencyIncident|null>(null),[now,setNow]=useState(Date.now()),[status,setStatus]=useState('');
 useEffect(()=>{const t=setInterval(()=>{setNow(Date.now());void readEmergency().then(s=>setIncident(s.incidents.find(i=>['countdown','activated'].includes(i.status))||null)).catch(()=>{})},1000);return()=>clearInterval(t)},[]);
 if(!incident)return null;
 return <View accessibilityLiveRegion="assertive" style={{padding:12,gap:8,backgroundColor:'#fbe5df'}}><Text style={{fontWeight:'700',color:'#7d241f'}}>{incident.status==='countdown'?`Are you safe? SOS in ${Math.max(0,Math.ceil((incident.deadline-now)/1000))}s`:'SOS activated · check contact delivery status'}</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}><Pressable accessibilityRole="button" style={{padding:12}} onPress={onOpen}><Text>Open SOS</Text></Pressable>{incident.status==='countdown'&&<><Pressable accessibilityRole="button" style={{padding:12}} onPress={()=>{void updateEmergency(s=>({...s,incidents:s.incidents.map(i=>i.id===incident.id?emergencyTransition(i,'cancel'):i)})).then(()=>stopEmergencyTracking()).catch(()=>setStatus('Could not save cancellation. Open SOS.'))}}><Text>I’m safe · Cancel</Text></Pressable><Pressable accessibilityRole="button" style={{padding:12}} onPress={()=>{void updateEmergency(s=>({...s,incidents:s.incidents.map(i=>i.id===incident.id&&i.status==='countdown'?{...i,deadline:Date.now()}:i)})).then(onOpen).catch(()=>setStatus('Could not activate SOS. Call 112.'))}}><Text>Activate SOS now</Text></Pressable></>}<Pressable accessibilityRole="link" style={{padding:12}} onPress={()=>void Linking.openURL('tel:112').catch(()=>setStatus('Dial 112 manually.'))}><Text>India · Call 112</Text></Pressable></View>{!!status&&<Text>{status}</Text>}</View>
}
