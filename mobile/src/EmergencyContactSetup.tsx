import React,{useEffect,useState} from 'react';
import {Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {readEmergency,updateEmergency} from './emergency-storage';
import {Brand} from './Brand';
import {PhoneNumberField} from './PhoneNumberField';
import {contactPhone} from './contact-phone.mjs';
import type {CountryCode} from 'libphonenumber-js';
import {emergencyContacts} from './emergency-model.mjs';
import {requestContactCallPermission} from './emergency-call';
const SEEN='daari-emergency-setup-seen-v1';
export function EmergencyContactSetup({request=0,allowed=true,onBlockingChange}:{request?:number,allowed?:boolean,onBlockingChange?:(blocking:boolean)=>void}){
 const [country,setCountry]=useState<CountryCode>('IN');
 const [checked,setChecked]=useState(false);
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[phone,setPhone]=useState(''),[location,setLocation]=useState(true),[call,setCall]=useState(Platform.OS==='android'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{void Promise.all([readEmergency(),AsyncStorage.getItem(SEEN)]).then(([s,seen])=>{if(!s.contacts.length&&!seen&&!s.incidents.some(i=>['countdown','activated'].includes(i.status)))setOpen(true)}).catch(()=>{}).finally(()=>setChecked(true))},[]);
 useEffect(()=>{onBlockingChange?.(!checked||open)},[checked,open,onBlockingChange]);
 useEffect(()=>{if(request>0){setName('');setPhone('');setCountry('IN');setError('');setOpen(true)}},[request]);
 async function close(){await AsyncStorage.setItem(SEEN,'1').catch(()=>{});setOpen(false)}
 async function save(){if(busy)return;setBusy(true);setError('');try{
  const number=contactPhone(country,phone);if(!name.trim())throw Error('Enter your contact’s name.');
  if(call&&!await requestContactCallPermission())throw Error('Calling permission was not granted. Turn off automatic calling to save without it.');
  await updateEmergency(s=>({...s,contacts:emergencyContacts([...s.contacts,{id:Crypto.randomUUID(),name:name.trim(),phone:number,primary:!s.contacts.length}]),profile:{...s.profile,shareLocation:location,autoCallPrimary:call}}));await close();
 }catch(e){setError(e instanceof Error?e.message:'Could not save contact.')}finally{setBusy(false)}}
 return <Modal visible={open&&(allowed||request>0)} animationType="slide" onRequestClose={()=>void close()}><SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"><Brand/><Text style={s.title}>Who should we contact?</Text><Text style={s.body}>Add someone you trust for emergencies. Saved privately on this phone.</Text><TextInput accessibilityLabel="Trusted contact name" placeholder="Name" value={name} onChangeText={setName} maxLength={100} style={s.input}/><PhoneNumberField country={country} onCountry={setCountry} value={phone} onChange={setPhone} disabled={busy} label="Trusted contact number"/><Pressable accessibilityRole="checkbox" accessibilityState={{checked:location}} style={s.button} onPress={()=>setLocation(!location)}><Text style={s.link}>{location?'☑':'☐'} Include my GPS location in SOS messages</Text></Pressable><Pressable accessibilityRole="checkbox" accessibilityState={{checked:call}} style={s.button} onPress={()=>setCall(!call)}><Text style={s.link}>{call?'☑':'☐'} {Platform.OS==='android'?'Call this contact after the SOS countdown':'Open call confirmation after the SOS countdown'}</Text></Pressable><Text style={s.body}>You can cancel the countdown. Phone calling needs the app visible. Police, ambulance and hospital dispatch are not connected.</Text>{!!error&&<Text accessibilityLiveRegion="assertive" style={s.error}>{error}</Text>}<Pressable accessibilityRole="button" disabled={busy} style={[s.button,s.primary]} onPress={()=>void save()}><Text style={s.white}>{busy?'Saving…':'Save emergency contact'}</Text></Pressable><Pressable accessibilityRole="button" disabled={busy} style={s.button} onPress={()=>void close()}><Text style={s.link}>Later · I can add a contact in SOS</Text></Pressable></ScrollView></SafeAreaView></Modal>
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#f3f6f1'},content:{padding:24,gap:18},title:{fontSize:30,fontWeight:'700',color:'#183f35'},body:{fontSize:16,lineHeight:24,color:'#40594c'},input:{padding:16,borderWidth:1,borderColor:'#bacab8',borderRadius:14,fontSize:17},button:{padding:16,minHeight:52,borderWidth:1,borderColor:'#bacab8',borderRadius:14},link:{fontSize:16,color:'#183f35',fontWeight:'600'},primary:{backgroundColor:'#183f35'},white:{fontSize:17,fontWeight:'700',color:'#fff',textAlign:'center'},error:{color:'#973f29',fontSize:15}});
