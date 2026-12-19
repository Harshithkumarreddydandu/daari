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
  <View style={s.top}><Text style={s.eyebrow}>DAARI INTELLIGENCE</Text><Text style={s.badge}>AI + CLOUD</Text></View>
  <Text accessibilityRole="header" style={s.title}>Your journey, in your words.</Text>
  <Text style={s.body}>Describe your destination and alert distance. We’ll help prepare the setup.</Text>
  {!open?<Pressable accessibilityRole="button" disabled={disabled} onPress={()=>setOpen(true)} style={s.primary}><Text style={s.primaryText}>Plan with AI ↗</Text></Pressable>:<>
   <TextInput accessibilityLabel="Describe your trip for AI" multiline maxLength={500} editable={!busy&&!disabled} placeholder="I’m going to Hyderabad by train. Alert me 2 km before." placeholderTextColor="#b0c6ba" value={message} onChangeText={value=>{setMessage(value);setResult(null);setStatus('')}} style={s.input}/>
   <View style={s.consent}><Switch accessibilityLabel="Allow sharing this trip request with Daari cloud and OpenAI" value={consent} disabled={busy} onValueChange={setConsent} trackColor={{true:'#bce587'}}/><Text style={[s.body,{flex:1}]}>Send this text to Daari cloud and OpenAI for this request. Leave out personal details. GPS, contacts and history are not included.</Text></View>
   <Pressable accessibilityRole="button" disabled={busy||disabled||!consent||message.trim().length<3} accessibilityState={{disabled:busy||disabled||!consent||message.trim().length<3}} style={[s.primary,(busy||disabled||!consent||message.trim().length<3)&&s.disabled]} onPress={()=>void interpret()}>{busy?<ActivityIndicator color="#183f35"/>:<Text style={s.primaryText}>Create trip draft</Text>}</Pressable>
   {!!status&&<Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>}
   {!!result?.intent.clarification&&result.candidates.length>0&&<Text style={s.body}>{result.intent.clarification}</Text>}
   {result?.candidates.map(point=><Pressable key={point.id} accessibilityRole="button" accessibilityLabel={`Review ${point.label} on map`} disabled={disabled||busy} style={s.result} onPress={()=>onReview({point,mode:result.intent.mode,radiusMeters:result.intent.radiusMeters})}><View style={{flex:1}}><Text style={s.resultTitle}>{point.label}</Text><Text style={s.body}>City centre · {result.intent.mode}{result.intent.radiusMeters?` · ${result.intent.radiusMeters/1000} km alert`:''}</Text></View><Text style={s.arrow}>↗</Text></Pressable>)}
   {!!result&&<><Text style={s.body}>AI draft · {result.model}. City data: GeoNames, CC BY 4.0. Check the exact stop; no alert has started.</Text><Pressable accessibilityRole="link" onPress={()=>void Linking.openURL('https://www.geonames.org/')}><Text style={s.link}>About the place data ↗</Text></Pressable></>}
   <Pressable accessibilityRole="button" disabled={busy} onPress={onConnect} style={s.help}><Text style={s.link}>Cloud connection & saved places ↗</Text></Pressable>
  </>}
 </View>
}
const s=StyleSheet.create({card:{padding:22,borderRadius:24,backgroundColor:'#183f35',gap:14,marginBottom:18},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8},eyebrow:{color:'#ddedce',fontSize:11,fontWeight:'700',letterSpacing:1.5},badge:{color:'#183f35',backgroundColor:'#ddf5a1',fontSize:10,fontWeight:'700',paddingHorizontal:9,paddingVertical:5,borderRadius:12},title:{color:'#fff',fontSize:27,lineHeight:34,fontWeight:'700'},body:{color:'#deeadf',fontSize:14,lineHeight:21},primary:{padding:16,minHeight:52,backgroundColor:'#ddf5a1',borderRadius:14,alignItems:'center',justifyContent:'center'},primaryText:{color:'#183f35',fontSize:16,fontWeight:'700'},input:{borderWidth:1,borderColor:'#719180',borderRadius:14,padding:14,minHeight:100,textAlignVertical:'top',fontSize:16,lineHeight:24,color:'#fff'},consent:{flexDirection:'row',alignItems:'center',gap:10},result:{flexDirection:'row',gap:12,padding:16,borderRadius:14,backgroundColor:'#285145',alignItems:'center'},resultTitle:{color:'#fff',fontSize:18,fontWeight:'700',marginBottom:4},arrow:{fontSize:24,color:'#ddf5a1'},link:{color:'#ddf5a1',fontSize:14,fontWeight:'600'},help:{paddingVertical:12,minHeight:48,justifyContent:'center'},disabled:{opacity:.45}});
