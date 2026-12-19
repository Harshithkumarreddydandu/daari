import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Linking,Pressable,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {cloudApi} from './cloud-api';
import {validPoint} from './alarm-engine.mjs';
import {validTripIntent} from './cloud-model.mjs';
import type {JourneyMode} from './journey-options.mjs';
type Candidate={id:string,label:string,latitude:number,longitude:number,kind:string};
type Intent={queries:string[],mode:JourneyMode,radiusMeters:number|null,clarification:string};
type Result={intent:Intent,candidates:Candidate[],model:string};
export type TripDraft={point:Candidate,mode:JourneyMode,radiusMeters:number|null};
export function AITripSetup({onReview,onConnect,disabled=false}:{onReview:(draft:TripDraft)=>void,onConnect:()=>void,disabled?:boolean}){
 const [open,setOpen]=useState(false),[message,setMessage]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[result,setResult]=useState<Result|null>(null);
 const mounted=useRef(true),inFlight=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 async function interpret(){
  if(inFlight.current||!consent||disabled)return;inFlight.current=true;setBusy(true);setStatus('Understanding your destination…');setResult(null);
  try{
   const data=await cloudApi('/api/ai/trip',{message,consent:true});
   if(!mounted.current)return;
   if(!validTripIntent(data.intent)||!Array.isArray(data.candidates)||data.candidates.length>5||!data.candidates.every((p:Candidate)=>validPoint(p)&&typeof p.label==='string'&&typeof p.id==='string'))throw Error('Could not validate this suggestion. Use the map instead.');
   setResult(data);setStatus(data.candidates.length?'Review a city on the map, then choose your exact stop.':data.intent.clarification||'No matching city found. Try a city name or use the map.');
  }catch(error){if(mounted.current)setStatus(error instanceof Error?error.message:'AI is unavailable. Choose your destination on the map.')}
  finally{inFlight.current=false;if(mounted.current)setBusy(false)}
 }
 return <View style={s.card}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} disabled={disabled} onPress={()=>setOpen(!open)} style={s.headerRow}>
   <View style={s.headerText}><Text style={s.eyebrow}>OPTIONAL · AI SETUP</Text><Text accessibilityRole="header" style={s.title}>Type your trip in plain words</Text></View>
   <View style={s.chip}><Text style={s.chipText}>{open?'Close':'Open ↗'}</Text></View>
  </Pressable>
  {open&&<>
   <TextInput accessibilityLabel="Describe your trip for AI" multiline maxLength={500} editable={!busy&&!disabled} placeholder="e.g. Hyderabad train, alert 2 km before" placeholderTextColor="#b0c6ba" value={message} onChangeText={value=>{setMessage(value);setResult(null);setStatus('')}} style={s.input}/>
   <View style={s.consent}><Switch accessibilityLabel="Allow sharing this trip request with Daari cloud and OpenAI" value={consent} disabled={busy} onValueChange={setConsent} trackColor={{true:'#bce587'}}/><Text style={[s.body,{flex:1}]}>Send only this text to Daari cloud & OpenAI (no GPS or contacts).</Text></View>
   <Pressable accessibilityRole="button" disabled={busy||disabled||!consent||message.trim().length<3} accessibilityState={{disabled:busy||disabled||!consent||message.trim().length<3}} style={[s.primary,(busy||disabled||!consent||message.trim().length<3)&&s.disabled]} onPress={()=>void interpret()}>{busy?<ActivityIndicator color="#183f35"/>:<Text style={s.primaryText}>Create trip draft</Text>}</Pressable>
   {!!status&&<Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>}
   {!!result?.intent.clarification&&result.candidates.length>0&&<Text style={s.body}>{result.intent.clarification}</Text>}
   {result?.candidates.map(point=><Pressable key={point.id} accessibilityRole="button" accessibilityLabel={`Review ${point.label} on map`} disabled={disabled||busy} style={s.result} onPress={()=>onReview({point,mode:result.intent.mode,radiusMeters:result.intent.radiusMeters})}><View style={{flex:1}}><Text style={s.resultTitle}>{point.label}</Text><Text style={s.body}>City centre · {result.intent.mode}{result.intent.radiusMeters?` · ${result.intent.radiusMeters/1000} km`:''}</Text></View><Text style={s.arrow}>↗</Text></Pressable>)}
   {!!result&&<Text style={s.body}>AI draft · GeoNames data. Verify the exact stop on the map.</Text>}
   <Pressable accessibilityRole="button" disabled={busy} onPress={onConnect} style={s.help}><Text style={s.link}>Cloud account settings ↗</Text></Pressable>
  </>}
 </View>
}
const s=StyleSheet.create({card:{padding:16,borderRadius:20,backgroundColor:'#183f35',gap:12},headerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},headerText:{flex:1,gap:3},eyebrow:{color:'#b7d4c4',fontSize:10,fontWeight:'700',letterSpacing:1.3},title:{color:'#fff',fontSize:17,lineHeight:23,fontWeight:'700'},chip:{paddingHorizontal:12,paddingVertical:8,borderRadius:999,backgroundColor:'#ddf5a1'},chipText:{color:'#183f35',fontSize:13,fontWeight:'700'},body:{color:'#deeadf',fontSize:13,lineHeight:20},primary:{padding:15,minHeight:48,backgroundColor:'#ddf5a1',borderRadius:14,alignItems:'center',justifyContent:'center'},primaryText:{color:'#183f35',fontSize:15,fontWeight:'700'},input:{borderWidth:1,borderColor:'#719180',borderRadius:14,padding:14,minHeight:84,textAlignVertical:'top',fontSize:15,lineHeight:22,color:'#fff'},consent:{flexDirection:'row',alignItems:'center',gap:10},result:{flexDirection:'row',gap:12,padding:14,borderRadius:14,backgroundColor:'#285145',alignItems:'center'},resultTitle:{color:'#fff',fontSize:16,fontWeight:'700',marginBottom:2},arrow:{fontSize:22,color:'#ddf5a1'},link:{color:'#ddf5a1',fontSize:13,fontWeight:'600'},help:{paddingVertical:8,minHeight:44,justifyContent:'center'},disabled:{opacity:.45}});
