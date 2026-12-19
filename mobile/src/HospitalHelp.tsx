import React,{useEffect,useRef,useState} from 'react';
import {Alert,Linking,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {withTimeout} from './async-operation.mjs';
import {hospitalLocation,parseHospitalTicket,validHospital} from './hospital-model.mjs';
import type {Hospital,HospitalTicket} from './hospital-model.mjs';
const BASE=process.env.EXPO_PUBLIC_DAARI_API_URL||'https://daari-india-journeys.rightfield32.chatgpt.site';
const KEY='daari-pending-hospital-alert-v1';
type Snapshot=ReturnType<typeof hospitalLocation>;
type Result={status:string,message:string,receiptId?:string|null};
export function HospitalHelp(){
 const [hospitals,setHospitals]=useState<Hospital[]>([]),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[callback,setCallback]=useState(''),[pending,setPending]=useState<HospitalTicket|null>(null),[result,setResult]=useState<Result|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const running=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;void AsyncStorage.getItem(KEY).then(raw=>{if(mounted.current){setPending(parseHospitalTicket(raw));setLoaded(true)}}).catch(()=>{if(mounted.current){setStatus('Could not read the saved alert reference. Check before preparing another request.');setLoaded(false)}});return()=>{mounted.current=false}},[]);
 async function api(route:string,body?:unknown,token?:string){
  if(!BASE.startsWith('https://'))throw Error('Hospital sharing requires an HTTPS server. Use direct calling.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const response=await fetch(BASE+route,{method:body===undefined?'GET':'POST',signal:controller.signal,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await response.json();if(!response.ok)throw Error(data.error||'Could not confirm the hospital request.');return data}finally{clearTimeout(timer)}
 }
 async function run(action:()=>Promise<void>){if(running.current)return;running.current=true;setBusy(true);setStatus('');try{await action()}catch(error){if(mounted.current)setStatus(error instanceof Error?error.message:'Connection unavailable. Call directly.')}finally{running.current=false;if(mounted.current)setBusy(false)}
 }
 async function lookup(){
  if(pending)throw Error('Check or clear the previous alert reference before preparing a new request.');
  if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Location permission denied. Use direct calling or Maps search.');
  const fix=await withTimeout(Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}),12000,'Location timed out. Direct calling is still available.');
  const point=hospitalLocation(fix);const data=await api('/api/hospitals/search',{location:point.location});
  if(!mounted.current)return;setSnapshot(point);setHospitals(Array.isArray(data.hospitals)?data.hospitals.filter(validHospital):[]);setStatus(typeof data.message==='string'?data.message:'No connected receiving partner was found. Use direct calling.');
 }
 async function send(hospital:Hospital){
  if(pending)throw Error('A previous alert reference is saved. Check its status first.');
  const number=callback.replace(/[\s()-]/g,'');if(!/^\+?\d{7,15}$/.test(number))throw Error('Enter your own phone number so the receiving service can call you back.');
  if(!snapshot||Date.now()-snapshot.capturedAt>120000)throw Error('Location is older than two minutes. Search nearby partners again before sharing.');
  const ticket=await api('/api/hospitals/alert-tickets',{partnerId:hospital.id});
  const saved=parseHospitalTicket(JSON.stringify({...ticket,partnerId:hospital.id,partnerName:hospital.name,createdAt:Date.now()}));if(!saved)throw Error('The server returned an invalid alert reference. Nothing was sent.');
  // Save the reference before dispatch so an interrupted request can be checked, never blindly retried.
  await AsyncStorage.setItem(KEY,JSON.stringify(saved));if(mounted.current)setPending(saved);
  try{const data=await api('/api/hospitals/alerts/'+saved.requestId,{...snapshot,callbackNumber:number,consent:true},saved.token);if(mounted.current)setResult(data)}catch(error){if(mounted.current)setResult({status:'unknown',message:'Could not confirm delivery. Check this request’s status or call directly. Do not assume help is on its way.'});throw error}
 }
 async function check(){if(!pending)return;const data=await api('/api/hospitals/alerts/'+pending.requestId,undefined,pending.token);if(mounted.current)setResult(data)}
 return <View style={styles.section}>
  <Text style={styles.title}>Connected hospital help</Text><Text style={styles.body}>Search shares one current location with Daari to find verified receiving partners within 100 km. Your callback number is shared only after you confirm an alert.</Text>
  <Pressable accessibilityRole="button" disabled={busy||!loaded||!!pending} style={styles.button} onPress={()=>void run(lookup)}><Text style={styles.link}>{busy?'Checking…':'Find connected hospital partners'}</Text></Pressable>
  {!!hospitals.length&&<><Text style={styles.label}>YOUR PHONE NUMBER FOR THE HOSPITAL TO CALL BACK</Text><TextInput accessibilityLabel="Your callback phone number" keyboardType="phone-pad" value={callback} onChangeText={setCallback} placeholder="+91…" maxLength={24} style={styles.input}/></>}
  {hospitals.map(hospital=><View key={hospital.id} style={styles.partner}><Text style={styles.link}>{hospital.name}</Text><Text style={styles.body}>{(hospital.distanceMeters/1000).toFixed(1)} km straight-line · provider availability must be confirmed</Text><Pressable accessibilityRole="link" style={styles.button} onPress={()=>void run(async()=>{await Linking.openURL('tel:'+hospital.phone)})}><Text style={styles.link}>Call {hospital.name}</Text></Pressable><Pressable accessibilityRole="button" disabled={busy||!!pending} style={styles.button} onPress={()=>Alert.alert('Share an assistance request?',`Partner: ${hospital.name}\nLocation: ${snapshot?.location.latitude.toFixed(6)}, ${snapshot?.location.longitude.toFixed(6)}\nAccuracy: ±${Math.round(snapshot?.accuracyMeters||0)} m\nCaptured: ${snapshot?new Date(snapshot.capturedAt).toLocaleString():''}\nCallback number: ${callback.replace(/[\s()-]/g,'')}\n\nA receiving-service acknowledgement does not confirm ambulance dispatch.`,[{text:'Cancel',style:'cancel'},{text:'Share with this partner',onPress:()=>void run(()=>send(hospital))}])}><Text style={styles.link}>Review location alert</Text></Pressable></View>)}
  {pending&&<View style={styles.partner}><Text style={styles.link}>Saved request · {pending.partnerName}</Text><Text style={styles.body}>Reference: {pending.requestId}</Text>{result&&<><Text style={styles.link}>Status: {result.status}</Text><Text style={styles.body}>{result.message}</Text>{!!result.receiptId&&<Text style={styles.body}>Provider receipt: {result.receiptId}</Text>}</>}<Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={()=>void run(check)}><Text style={styles.link}>Check this request’s status</Text></Pressable><Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={()=>Alert.alert('Clear the local reference?','This does not cancel an alert or recall information already shared. An unknown request may already have been received. Call the provider before sending another request.',[{text:'Keep reference',style:'cancel'},{text:'Clear local reference',onPress:()=>void run(async()=>{await AsyncStorage.removeItem(KEY);setPending(null);setResult(null);setHospitals([]);setSnapshot(null);setStatus('Local reference cleared. This did not cancel any request.');})}])}><Text style={styles.link}>Clear local reference</Text></Pressable></View>}
  {!!status&&<Text accessibilityLiveRegion="polite" style={styles.body}>{status}</Text>}
  <Text style={styles.body}>This is not automatic accident detection. If no partner is connected, no hospital alert can be sent. Direct calling and Maps search remain available.</Text>
 </View>;
}
const styles=StyleSheet.create({section:{gap:14,paddingTop:20,borderTopWidth:1,borderColor:'#dfe5d6'},title:{fontSize:22,fontWeight:'700',color:'#183f35'},body:{fontSize:14,lineHeight:22,color:'#526349'},link:{color:'#183f35',fontSize:14,fontWeight:'700'},button:{padding:15,borderRadius:14,borderWidth:1,borderColor:'#dfe5d6',minHeight:48},input:{padding:14,borderRadius:14,borderWidth:1,borderColor:'#dfe5d6',fontSize:16,color:'#183f35'},label:{fontSize:10,color:'#526349'},partner:{gap:10,padding:14,borderRadius:16,backgroundColor:'#f3f6f1'}});
