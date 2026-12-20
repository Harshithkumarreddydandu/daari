import React,{useEffect,useRef,useState} from 'react';
import {Alert,AppState,Linking,Platform,Pressable,Share,StyleSheet,Text,TextInput,Vibration,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Location from 'expo-location';
import {tapConfirm} from './motion';
import {PhoneNumberField} from './PhoneNumberField';
import {contactPhone,splitContactPhone} from './contact-phone.mjs';
import type {CountryCode} from 'libphonenumber-js';
import {NearbyEmergencyHelp} from './NearbyEmergencyHelp';
import {closestByEmergencyType,responderCallCard} from './nearby-emergency-model.mjs';
import type {NearbyPlace} from './nearby-emergency-model.mjs';
import {VehicleConnection} from './VehicleConnection';
import {AccidentMonitor} from './AccidentMonitor';
import {SystemEmergencyHelp} from './SystemEmergencyHelp';
import {reviewEmergencySms} from './emergency-message-handoff';
import {callPrimaryContact,requestContactCallPermission} from './emergency-call';
import {startEmergencyTracking,stopEmergencyTracking} from './emergency-background';
import {HospitalDirectory} from './TravelHelp';
import {HospitalHelp} from './HospitalHelp';
import {readEmergency,updateEmergency} from './emergency-storage';
import {reservedEmergencyCallContact,reserveEmergencyCall,emergencyDefaults,emergencyContacts,emergencyProfile,emergencyCreate,emergencyTransition,emergencyLocation,emergencyText} from './emergency-model.mjs';
import type {EmergencyIncident,EmergencyProfile,EmergencyContact} from './emergency-model.mjs';
import {withTimeout} from './async-operation.mjs';
import {safetyOrigin,safetyApi,escalatePossibleAccident} from './safety-api';
import {playTestAlarmAudio} from './alarm-audio';
import {multiContactSmsUrl} from './emergency-call-links.mjs';
import {SafetyCloud} from './SafetyCloud';
export function Emergency({onSetupContact}:{onSetupContact?:()=>void}){
 const [country,setCountry]=useState<CountryCode>('IN');
 const [data,setData]=useState(emergencyDefaults()),[loaded,setLoaded]=useState(false),[name,setName]=useState(''),[phone,setPhone]=useState(''),[editing,setEditing]=useState<string|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('I need help. Please call me. Sent using Daari.'),[language,setLanguage]=useState('en'),[type,setType]=useState('manual'),[clock,setClock]=useState(Date.now());
 const [section,setSection]=useState(''),[helpView,setHelpView]=useState<'sos'|'nearby'|'monitor'|'vehicle'>('sos'),[nearbyPlaces,setNearbyPlaces]=useState<NearbyPlace[]>([]);
 const [profile,setProfile]=useState<EmergencyProfile>(emergencyDefaults().profile);
 const running=useRef(false),generation=useRef(0),customMessage=useRef(false);
 useEffect(()=>{void readEmergency().then(s=>{setData(s);setProfile(s.profile);setLoaded(true)}).catch(()=>setStatus('Could not read secure emergency storage. Calling is still available.'));const t=setInterval(()=>{setClock(Date.now());if(!running.current)void readEmergency().then(setData).catch(()=>{})},1000);return()=>clearInterval(t)},[]);
 const incident=data.incidents.find(i=>i.status==='countdown'||i.status==='activated');
 const locationReadout=responderCallCard(incident,data.profile,clock,language);
 async function save(change:Parameters<typeof updateEmergency>[0]){const s=await updateEmergency(change);setData(s);return s}
 async function run(action:()=>Promise<unknown>){if(running.current)return;running.current=true;setBusy(true);try{await action()}catch(e){setStatus(e instanceof Error?e.message:'Action unavailable. Call directly.')}finally{running.current=false;setBusy(false)}}
 useEffect(()=>{
  if(incident?.status!=='countdown'||clock<incident.deadline)return;
  void run(async()=>{
   const expired=clock-incident.deadline>120000;
   const s=await save(s=>({...s,incidents:s.incidents.map(i=>i.id===incident.id?emergencyTransition(i,expired?'cancel':'activate'):i)}));
   const active=s.incidents.find(i=>i.id===incident.id);
   if(active?.status!=='activated'){setStatus('Old SOS countdown expired. Start SOS again if help is needed.');return}
   void playTestAlarmAudio();
   setMessage(emergencyText(active,s.profile,Date.now(),language));setStatus('SOS activated. No contact or agency notification has been confirmed.');
   if(safetyOrigin)void escalatePossibleAccident(active,{location:s.profile.shareLocation,medical:s.profile.shareMedical}).then(()=>setStatus('Connected contact alerts queued. Check delivery status. No agency dispatch confirmed.')).catch(e=>setStatus(e.message));
  });
 },[clock,incident?.id,incident?.status]);
 useEffect(()=>{
  if(incident?.status!=='activated'||!data.profile.autoCallPrimary||incident.events.some(e=>e.status==='contact-call-reserved')||Date.now()-incident.deadline>120000||AppState.currentState!=='active')return;
  let contact:EmergencyContact|null=null;
  void updateEmergency(s=>{const reserved=reserveEmergencyCall(s,incident.id);contact=reserved.contact;return reserved.state}).then(async()=>{if(!contact)return;const current=await readEmergency();if(!current.profile.autoCallPrimary||!current.incidents.some(i=>i.id===incident.id&&i.status==='activated')||!current.contacts.some(c=>c.phone===contact!.phone))return;setStatus('Opening the primary contact call. This does not confirm pickup.');try{await callPrimaryContact(contact.phone,async()=>!!reservedEmergencyCallContact(await readEmergency(),incident.id,contact!.phone))}catch(e){setStatus(e instanceof Error?e.message:'Call could not start. Tap Call contact.')}}).catch(()=>setStatus('Could not prepare contact call. Use the call button.'));
 },[clock,incident?.id,incident?.status]);
 useEffect(()=>{if(incident&&!customMessage.current)setMessage(emergencyText(incident,data.profile,Date.now(),language))},[incident?.id,incident?.location?.timestamp,data.profile.shareLocation,data.profile.shareMedical,language]);
 async function closeIncident(){
  if(!incident)return;generation.current++;
  // Cancellation remains available while a location lookup or another action is pending.
  await save(s=>({...s,incidents:s.incidents.map(i=>i.id===incident.id?emergencyTransition(i,incident.status==='countdown'?'cancel':'resolve'):i)}));
  await stopEmergencyTracking().catch(()=>{});
  setStatus('Local incident closed. Previously shared messages are not recalled.');
  if(incident.status==='activated'&&safetyOrigin)void safetyApi('/api/safety/incidents/'+incident.id,{action:'resolve'},'PUT').catch(()=>setStatus('Local incident closed. Backend resolution not confirmed; check connected history.'));
 }

 async function locate(id?:string){
  const epoch=++generation.current;let fix:Location.LocationObject|null=null;
  try{if(!(await Location.requestForegroundPermissionsAsync()).granted)throw Error('Location permission denied.');fix=await withTimeout(Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}),12000,'Location timed out.')}catch{fix=await withTimeout(Location.getLastKnownPositionAsync(),3000,'Last location unavailable.').catch(()=>null)}
  if(epoch!==generation.current)return;
  const snapshot=emergencyLocation(fix);const s=await save(s=>({...s,incidents:s.incidents.map(i=>i.id===(id||incident?.id)&&['countdown','activated'].includes(i.status)?{...i,location:snapshot}:i)}));const current=s.incidents.find(i=>i.id===(id||incident?.id));
  if(current){setMessage(emergencyText(current,s.profile,Date.now(),language));setStatus(snapshot?'Location added to preview with timestamp and accuracy. Nothing has been sent.':'Location unavailable. Calling and sending without location remain available.');}
 }
 async function begin(){
  if(!loaded||incident)return;
  try{Vibration.vibrate([0,250,120,250])}catch{}
  customMessage.current=false;const i=emergencyCreate(Crypto.randomUUID(),type);const s=await save(s=>({...s,incidents:[i,...s.incidents].slice(0,20)}));setMessage(emergencyText(i,s.profile,Date.now(),language));setStatus('SOS countdown started. Cancel if you are safe.');if(s.profile.shareLocation)void startEmergencyTracking().catch(e=>setStatus(e.message));if(s.profile.shareLocation)void locate(i.id).catch(()=>setStatus('Location unavailable. You can still call.'));
 }
 async function openDialer(number:string){
  const url=`tel:${number}`;
  try{await Linking.openURL(url)}catch{
   if(Platform.OS==='android'){
    try{await IntentLauncher.startActivityAsync('android.intent.action.DIAL',{data:url});return}catch{}
   }
   setStatus(`Could not open the dialer. Dial ${number} manually.`);
  }
 }
 const button=(title:string,action:()=>Promise<unknown>,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled} style={styles.button} onPress={()=>void run(action)}><Text style={styles.link}>{title}</Text></Pressable>;
 const dial=(num:string,title:string)=><Pressable key={num} accessibilityRole="link" style={[styles.sosChip,num==='112'&&styles.sosPrimary]} onPress={()=>{tapConfirm();void openDialer(num)}}><Ionicons name="call" size={16} color="#fff"/><Text style={styles.sosChipText}>{title}</Text></Pressable>;
 const primaryContact=data.contacts.find(c=>c.primary)||data.contacts[0]||null;
 const smsUrl=(phoneNumber:string)=>`sms:${phoneNumber}${Platform.OS==='ios'?'&':'?'}body=${encodeURIComponent(message)}`;
 return <View style={styles.card}>
  <Text style={styles.title}>{language==='te'?'అత్యవసర సహాయం':'Emergency help'}</Text>
  <View style={styles.sosGrid}>{[['112','112 · All-in-One'],['100','100 · Police'],['108','108 · Ambulance']].map(([n,t])=>dial(n,t))}</View>
    <View style={styles.row}>{([['sos','SOS & contacts'],['nearby','Nearby help'],['monitor','Crash monitor'],['vehicle','Car connect']] as const).map(([key,title])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:helpView===key}} style={[styles.pillTab,helpView===key&&styles.selected]} onPress={()=>setHelpView(key)}><Text style={styles.link}>{title}</Text></Pressable>)}</View>
  <View style={{display:helpView==='sos'?'flex':'none',gap:14}}>
  {button(language==='en'?'తెలుగులో SOS':'SOS in English',async()=>{const next=language==='en'?'te':'en';setLanguage(next);if(incident)setMessage(emergencyText(incident,data.profile,Date.now(),next))})}
  <Text style={styles.body}>Emergency numbers open your dialer; automatic police/hospital dispatch is not connected.</Text>
  <SystemEmergencyHelp/>
  <Text style={styles.label}>EMERGENCY TYPE</Text><View style={styles.row}>{([['manual','Need help'],['unsafe','Feel unsafe'],['accident','Accident'],['medical','Medical']] as const).map(([value,caption])=><Pressable key={value} disabled={!!incident} accessibilityRole="radio" accessibilityState={{checked:type===value}} onPress={()=>setType(value)} style={[styles.pillTab,type===value&&styles.selected]}><Text style={styles.link}>{caption}</Text></Pressable>)}</View>
  {!incident?<Pressable accessibilityRole="button" disabled={!loaded||busy} style={[styles.sos,(!loaded||busy)&&styles.disabled]} onPress={()=>{tapConfirm();void run(begin)}}><Ionicons name="alert-circle" size={18} color="#fff"/><Text style={styles.white}>Activate SOS · 5 second countdown</Text></Pressable>:<View style={styles.panel}>
   <Text accessibilityLiveRegion="assertive" style={styles.title}>{incident.status==='countdown'?`SOS in ${Math.max(0,Math.ceil((incident.deadline-clock)/1000))}s`:'SOS activated'}</Text>
   <Text style={styles.body}>{data.profile.autoCallPrimary?'Your primary contact call will be requested once after the countdown while the app is visible.':'Automatic contact calling is off. Tap a contact or SOS action below.'}</Text>
   <Text style={styles.body}>{locationReadout?.locationText||'Waiting for SOS location.'}</Text><Text style={styles.body}>With permission, SOS updates GPS on this phone. Shared SMS pins are recorded snapshots; use live-sharing setup above for a moving location link.</Text>
   {primaryContact&&<>
    {button(`Call ${primaryContact.name}`,()=>openDialer(primaryContact.phone))}
    {button(data.contacts.length>1?`Review Accident/Location SMS to all ${data.contacts.length} contacts`:`Review location SMS to ${primaryContact.name}`,()=>{const url=multiContactSmsUrl(data.contacts,message,Platform.OS);if(!url)throw Error('Save a valid phone number first.');return Linking.openURL(url)})}
   </>}
   {data.contacts.length>1&&data.contacts.filter(c=>!c.primary).map(c=><View key={c.id}>{button(`Call ${c.name}`,()=>openDialer(c.phone))}</View>)}
   {button('Share SOS location snapshot',()=>Share.share({message}))}
   {incident.status==='activated'&&(()=>{
    const closest=closestByEmergencyType(nearbyPlaces);
    const items=([['Hospital',closest.hospital],['Police',closest.police],['Ambulance',closest.ambulance]] as const).flatMap(([kind,place])=>place?[[kind,place] as const]:[]);
    const nearQuery=(term:string)=>locationReadout?.mapsUrl&&incident.location?`${term} near ${incident.location.latitude.toFixed(5)},${incident.location.longitude.toFixed(5)}`:`${term} near me`;
    return <View style={styles.nearbyStrip}>
     <Text style={styles.label}>NEARBY HOSPITALS, POLICE & AMBULANCE · UNVERIFIED</Text>
     {items.map(([kind,place])=><View key={place.id} style={styles.nearbyRow}>
      <Text style={styles.link}>{kind}: {place.name} · {(place.distanceMeters/1000).toFixed(1)} km ({place.source})</Text>
      <View style={styles.row}>
       {place.phone&&<Pressable accessibilityRole="link" style={styles.nearbyCall} onPress={()=>void openDialer(place.phone!)}><Text style={styles.nearbyCallText}>Call {place.phone}</Text></Pressable>}
       {place.phone&&<Pressable accessibilityRole="button" style={styles.pillTab} onPress={()=>void reviewEmergencySms({name:place.name,phone:place.phone!},language).catch(e=>setStatus(e instanceof Error?e.message:'Could not prepare SMS. Call instead.'))}><Text style={styles.link}>Review SOS SMS</Text></Pressable>}
       <Pressable accessibilityRole="link" style={styles.pillTab} onPress={()=>void Linking.openURL(place.mapsUrl).catch(()=>setStatus('Could not open Maps.'))}><Text style={styles.link}>Maps pin ↗</Text></Pressable>
      </View>
     </View>)}
     {!items.length&&<Text style={styles.body}>{data.profile.shareLocation?'No nearby listings loaded. Open Nearby help to refresh, or use Google Maps below.':'Enable location sharing or search Google Maps below.'}</Text>}
     <View style={styles.row}>
      <Pressable accessibilityRole="link" style={styles.pillTab} onPress={()=>void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nearQuery('hospitals'))}`).catch(()=>setStatus('Could not open Maps.'))}><Text style={styles.link}>Hospitals in Google Maps ↗</Text></Pressable>
      <Pressable accessibilityRole="link" style={styles.pillTab} onPress={()=>void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nearQuery('police stations'))}`).catch(()=>setStatus('Could not open Maps.'))}><Text style={styles.link}>Police in Google Maps ↗</Text></Pressable>
      <Pressable accessibilityRole="link" style={styles.pillTab} onPress={()=>void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nearQuery('ambulance services'))}`).catch(()=>setStatus('Could not open Maps.'))}><Text style={styles.link}>Ambulance in Google Maps ↗</Text></Pressable>
     </View>
    </View>;
   })()}
   {button('Nearby Police & Hospitals ↗',async()=>setHelpView('nearby'))}
   <Pressable accessibilityRole="button" style={styles.button} onPress={()=>void closeIncident().catch(e=>setStatus(e.message))}><Text style={styles.link}>{incident.status==='countdown'?"I’m safe · Cancel SOS":'Resolve incident'}</Text></Pressable>
  </View>}
  {!data.contacts.length&&button('Add trusted contact',async()=>{if(onSetupContact)onSetupContact();else setSection('contacts')})}
  {button(section==='contacts'?'Hide trusted contacts':'Trusted contacts',async()=>setSection(section==='contacts'?'':'contacts'))}
  {section==='contacts'&&<>
  <Text style={styles.label}>TRUSTED CONTACTS · SAVED ON THIS DEVICE</Text>
  <Pressable accessibilityRole="switch" accessibilityState={{checked:data.profile.autoCallPrimary}} style={styles.button} onPress={()=>void run(async()=>{const enabled=!data.profile.autoCallPrimary;if(enabled&&!data.contacts.length)throw Error('Save a trusted contact first.');if(enabled&&!await requestContactCallPermission())throw Error('Call permission denied. Manual calling remains available.');await save(s=>({...s,profile:{...s.profile,autoCallPrimary:enabled}}));setProfile(p=>({...p,autoCallPrimary:enabled}));setStatus(enabled?'Primary contact calling enabled after SOS countdown. Keep the app visible.':'Automatic contact calling disabled.');})}><Text style={styles.link}>{data.profile.autoCallPrimary?'☑':'☐'} {Platform.OS==='android'?'Call primary contact after SOS countdown':'Open contact call confirmation after SOS countdown'}</Text></Pressable>
  {data.contacts.map(c=><View key={c.id} style={styles.panel}><Text style={styles.link}>{c.name} {c.primary?'· Primary':''}</Text><Text style={styles.body}>{c.phone}</Text>{button('Call / test contact',()=>openDialer(c.phone))}{button('Review SMS to '+c.name,()=>Linking.openURL(`sms:${c.phone}${Platform.OS==='ios'?'&':'?'}body=${encodeURIComponent(message)}`))}{button('Edit contact',async()=>{setEditing(c.id);setName(c.name);const parts=splitContactPhone(c.phone);setCountry(parts.country);setPhone(parts.national)})}{!c.primary&&button('Make primary',()=>save(s=>({...s,contacts:emergencyContacts(s.contacts.map(v=>({...v,primary:v.id===c.id})))})))}{button('Remove '+c.name,()=>save(s=>({...s,contacts:emergencyContacts(s.contacts.filter(v=>v.id!==c.id))})))}</View>)}
  <TextInput accessibilityLabel="Emergency contact name" placeholder="Contact name" value={name} maxLength={100} onChangeText={setName} style={styles.input}/>
  <PhoneNumberField country={country} onCountry={setCountry} value={phone} onChange={setPhone} disabled={busy} label="Emergency contact phone"/>
  {button(editing?'Save contact changes':'Add trusted contact',async()=>{const c={id:editing||Crypto.randomUUID(),name:name.trim(),phone:contactPhone(country,phone),primary:data.contacts.find(v=>v.id===editing)?.primary||false};let nextAuto=data.profile.autoCallPrimary;let callNote='';if(!editing&&!data.contacts.length&&!nextAuto&&Platform.OS==='android'){const granted=await requestContactCallPermission();if(granted)nextAuto=true;else callNote=' Enable phone permission if you want automatic SOS calling.'}await save(s=>({...s,contacts:emergencyContacts(editing?s.contacts.map(v=>v.id===editing?c:v):[...s.contacts,c]),profile:{...s.profile,autoCallPrimary:nextAuto}}));setProfile(p=>({...p,autoCallPrimary:nextAuto}));setName('');setPhone('');setCountry('IN');setEditing(null);setStatus((nextAuto&&!editing?'Contact saved with automatic SOS calling enabled.':'Contact saved on this device.')+callNote)},!loaded||busy)}
  {!!editing&&button('Cancel editing',async()=>{setEditing(null);setName('');setPhone('');setCountry('IN')})}
  </>}
  {button(section==='profile'?'Hide medical profile':'Medical profile & sharing choices',async()=>{setProfile(data.profile);setSection(section==='profile'?'':'profile')})}
  {section==='profile'&&<>
  <Text style={styles.title}>Emergency profile</Text><Text style={styles.body}>Optional, user-provided medical details. Choose what appears in new SOS messages.</Text>
  {([['name','Your name'],['bloodGroup','Blood group (e.g. O+)'],['allergies','Allergies'],['notes','Medical notes']] as const).map(([key,title])=><TextInput key={key} accessibilityLabel={title} placeholder={title} value={profile[key]} maxLength={key==='notes'?300:key==='allergies'?200:100} onChangeText={value=>setProfile(p=>({...p,[key]:value}))} style={styles.input}/>)}
  {(['shareLocation','shareMedical'] as const).map(key=><Pressable key={key} accessibilityRole="checkbox" accessibilityState={{checked:profile[key]}} onPress={()=>setProfile(p=>({...p,[key]:!p[key]}))} style={styles.button}><Text style={styles.link}>{profile[key]?'☑':'☐'} {key==='shareLocation'?'Include location in SOS messages':'Include my medical details in SOS messages'}</Text></Pressable>)}
  {button('Save profile and sharing choices',async()=>{const p=emergencyProfile(profile);await save(s=>({...s,profile:{...p,autoCallPrimary:s.profile.autoCallPrimary}}));setProfile(p);if(!p.shareLocation)await stopEmergencyTracking().catch(()=>{});if(incident)setMessage(emergencyText(incident,p,Date.now(),language));setStatus('Profile and consent saved. Review any existing message drafts in other apps separately.');},!loaded||busy)}
  </>}
  {incident&&<>
  <Text style={styles.label}>EDITABLE SOS MESSAGE · REVIEW BEFORE SENDING</Text><TextInput accessibilityLabel="SOS message preview" multiline value={message} onChangeText={text=>{customMessage.current=true;setMessage(text)}} maxLength={2000} style={styles.input}/>
  {button('Refresh location in SOS',async()=>{if(!incident)throw Error('Activate SOS first.');if(!data.profile.shareLocation)throw Error('Save your location sharing choice first.');await locate()},busy)}
  {button('Share SOS through another app',()=>Share.share({message}))}
  </>}
  {button(section==='connected'?'Hide connected services':'Connected alert services',async()=>setSection(section==='connected'?'':'connected'))}
  <View style={{display:section==='connected'?'flex':'none'}}><SafetyCloud contacts={data.contacts} profile={data.profile} incident={incident||null} message={message}/></View>
  {button('Find nearby hospitals in Maps ↗',()=>Linking.openURL('https://www.google.com/maps/search/?api=1&query=hospitals+near+me'))}
  {button(section==='hospitals'?'Hide hospital details':'Hospital contact options',async()=>setSection(section==='hospitals'?'':'hospitals'))}
  {section==='hospitals'&&<><HospitalDirectory/><HospitalHelp/></>}
  {button(section==='history'?'Hide SOS history':'SOS history & data',async()=>setSection(section==='history'?'':'history'))}
  {section==='history'&&<>
  <Text style={styles.title}>Incident history</Text>{data.incidents.slice(0,5).map(i=><Text key={i.id} style={styles.body}>{i.type} · {i.status} · {new Date(i.createdAt).toLocaleString()}</Text>)}
  {button('Delete local emergency data',async()=>{Alert.alert('Delete emergency data?','Deletes contacts, profile, and local incident history. This does not recall shared messages or delete cloud data.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void run(async()=>{generation.current++;await save(()=>emergencyDefaults());await stopEmergencyTracking().catch(()=>{});setProfile(emergencyDefaults().profile);setName('');setPhone('');setCountry('IN');setEditing(null);setMessage('I need help. Please call me.');setStatus('Local emergency data deleted.');})}])})}
  </>}
  </View>
  <View style={{display:helpView==='nearby'?'flex':'none'}}><NearbyEmergencyHelp autoSearch={!!incident&&data.profile.shareLocation} incident={incident||null} profile={data.profile} clock={clock} language={language} onResults={setNearbyPlaces} onStatus={setStatus}/></View>
  <View style={{display:helpView==='monitor'?'flex':'none'}}><AccidentMonitor onOpenContacts={()=>{setHelpView('sos');setSection('contacts')}}/></View>
    <View style={{display:helpView==='vehicle'?'flex':'none'}}><VehicleConnection/></View>
  {!!status&&<Text accessibilityLiveRegion="polite" style={styles.body}>{status}</Text>}
 </View>
}
const styles=StyleSheet.create({card:{padding:20,gap:14,borderRadius:26,backgroundColor:'#fff',borderWidth:1,borderColor:'#dfe5d6'},title:{fontSize:22,fontWeight:'700',color:'#183f35'},body:{fontSize:14,lineHeight:22,color:'#526349'},label:{fontSize:10,letterSpacing:1,color:'#526349'},input:{padding:14,borderRadius:14,borderWidth:1,borderColor:'#dfe5d6',fontSize:16,color:'#183f35'},button:{padding:15,minHeight:48,borderRadius:14,borderWidth:1,borderColor:'#dfe5d6'},pillTab:{paddingHorizontal:14,paddingVertical:10,minHeight:44,borderRadius:999,borderWidth:1,borderColor:'#dfe5d6',justifyContent:'center'},link:{color:'#183f35',fontWeight:'600'},sosGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},sosChip:{flexGrow:1,minWidth:100,flexDirection:'row',gap:6,backgroundColor:'#7a2722',paddingVertical:14,paddingHorizontal:12,borderRadius:14,alignItems:'center',minHeight:48,justifyContent:'center'},sosPrimary:{backgroundColor:'#aa342e'},sosChipText:{color:'#fff',fontSize:14,fontWeight:'700',textAlign:'center'},sos:{flexDirection:'row',gap:8,backgroundColor:'#aa342e',padding:17,minHeight:52,borderRadius:14,alignItems:'center',justifyContent:'center'},disabled:{opacity:0.5},white:{color:'#fff',fontSize:16,fontWeight:'700'},row:{flexDirection:'row',flexWrap:'wrap',gap:8},selected:{backgroundColor:'#ddf5a1'},panel:{gap:8,padding:12,backgroundColor:'#f3f6f1',borderRadius:14},nearbyStrip:{gap:8,padding:10,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#dfe5d6'},nearbyRow:{gap:6,paddingTop:6,borderTopWidth:1,borderTopColor:'#edf0e9'},nearbyCall:{paddingHorizontal:12,paddingVertical:10,minHeight:44,borderRadius:999,backgroundColor:'#183f35',justifyContent:'center'},nearbyCallText:{color:'#fff',fontWeight:'700',fontSize:13}});
