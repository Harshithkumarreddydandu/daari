import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as Location from 'expo-location';
import {distanceMeters} from './alarm-engine.mjs';
import {isEmulator} from './device-location';
import {friendlyGpsError,trustworthyLocation} from './location-model.mjs';
import {withTimeout} from './async-operation.mjs';
export function CurrentLocation({onFix,compact=false,refreshRequest=0,allowed=true}:{onFix:(fix:Location.LocationObject)=>void,compact?:boolean,refreshRequest?:number,allowed?:boolean}){
 const [fix,setFix]=useState<Location.LocationObject|null>(null),[place,setPlace]=useState(''),[status,setStatus]=useState('Finding GPS…'),[now,setNow]=useState(Date.now());
 const watcher=useRef<Location.LocationSubscription|null>(null),epoch=useRef(0),alive=useRef(true),callback=useRef(onFix),named=useRef(false),lastFix=useRef<Location.LocationObject|null>(null),lastNamed=useRef<{latitude:number,longitude:number,time:number}|null>(null),permGranted=useRef(false),pollingFix=useRef(false);callback.current=onFix;
 async function start(request=false){
  const sequence=++epoch.current;watcher.current?.remove();watcher.current=null;setStatus('Finding GPS…');
  try{
   const permission=request?await Location.requestForegroundPermissionsAsync():await Location.getForegroundPermissionsAsync();
   permGranted.current=permission.granted;
   if(!permission.granted)throw Error('Allow location to detect where you are.');
   if(!await Location.hasServicesEnabledAsync())throw Error('Turn on phone location services.');
   function receive(value:Location.LocationObject){
    if(!alive.current||sequence!==epoch.current)return;
    if(lastFix.current&&value.timestamp<lastFix.current.timestamp)return;lastFix.current=value;
    if(lastNamed.current&&Date.now()-lastNamed.current.time>60000&&distanceMeters(lastNamed.current,value.coords)>5000){named.current=false;setPlace('')}
    setFix(value);setNow(Date.now());callback.current(value);
    setStatus(trustworthyLocation(value)?'GPS connected':'Waiting for a precise GPS fix…');
    if(!named.current&&trustworthyLocation(value)){
     named.current=true;lastNamed.current={...value.coords,time:Date.now()};
     void withTimeout(Location.reverseGeocodeAsync(value.coords),4000,'').then(addresses=>{
      if(!alive.current||sequence!==epoch.current)return;
      const address=addresses[0];if(address)setPlace([...new Set([address.city,address.subregion,address.region,address.country].filter(Boolean))].join(', '));
     }).catch(()=>{named.current=false});
    }
   }
   const last=await Location.getLastKnownPositionAsync({maxAge:120000}).catch(()=>null);
   if(last)receive(last);
   const subscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:1},receive);
   if(!alive.current||sequence!==epoch.current){subscription.remove();return}watcher.current=subscription;
   receive(await withTimeout(Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),12000,'GPS timed out. Try outdoors.'));
  }catch(error){if(alive.current&&sequence===epoch.current)setStatus(trustworthyLocation(lastFix.current)?'GPS connected':friendlyGpsError(error))}
 }
 useEffect(()=>{
  alive.current=true;
  if(!allowed){epoch.current++;watcher.current?.remove();watcher.current=null;return()=>{alive.current=false;epoch.current++;watcher.current?.remove()}}
  void start(true);
  const timer=setInterval(()=>{
   const ts=Date.now();
   setNow(ts);
   if(alive.current&&permGranted.current&&AppState.currentState==='active'&&!pollingFix.current&&lastFix.current&&ts-lastFix.current.timestamp>=20000){
    const seq=epoch.current;
    pollingFix.current=true;
    void withTimeout(Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}),8000,'').then(val=>{
     if(alive.current&&seq===epoch.current&&val&&(!lastFix.current||val.timestamp>=lastFix.current.timestamp)){
      lastFix.current=val;setFix(val);setNow(Date.now());callback.current(val);
      if(trustworthyLocation(val))setStatus('GPS connected');
     }
    }).catch(()=>{}).finally(()=>{pollingFix.current=false});
   }
  },3000);
  const app=AppState.addEventListener('change',state=>{if(state==='active'){named.current=false;void start()}else{epoch.current++;watcher.current?.remove();watcher.current=null}});
  return()=>{alive.current=false;epoch.current++;watcher.current?.remove();clearInterval(timer);app.remove()};
 },[allowed]);
 useEffect(()=>{if(refreshRequest>0&&allowed){named.current=false;setPlace('');void start(true)}},[refreshRequest,allowed]);
 const fresh=trustworthyLocation(fix,now),simulated=isEmulator||fix?.mocked===true;
 const searching=!fix&&/finding|waiting/i.test(status);
 if(compact){
  if(!simulated&&fresh)return null;
  const compactText=simulated?(isEmulator?'Emulator test GPS active':'Mock GPS detected — turn off mock location'):searching?'Foreground GPS refreshing…':status;
  return <View style={[s.pillBar,simulated&&s.warnBar]}><Text style={simulated?s.warning:s.body}>{compactText}</Text><Pressable accessibilityRole="button" style={s.pillBtn} onPress={()=>{named.current=false;setPlace('');void start(true)}}><Text style={s.pillBtnText}>Refresh</Text></Pressable></View>;
 }
 return <View style={s.card}><View style={s.topRow}><View style={[s.badge,fresh&&!simulated?s.badgeOk:searching?s.badgeSearch:s.badgeWarn]}><Ionicons name={simulated?'warning':fresh?'navigate':'locate-outline'} size={12} color="#183f35"/><Text style={s.badgeText}>{simulated?(isEmulator?'SIMULATED GPS': 'MOCK GPS'):fresh?'LIVE GPS':searching?'LOCATING GPS':'CHECK GPS'}</Text></View><Pressable accessibilityRole="button" style={s.pillBtn} onPress={()=>{named.current=false;setPlace('');void start(true)}}><Ionicons name="refresh" size={13} color="#183f35"/><Text style={s.pillBtnText}>Refresh</Text></Pressable></View>{simulated&&<Text style={s.warning}>{isEmulator?'This emulator cannot detect where you are. Install the APK on your phone for real GPS.':'Mock GPS detected. Turn off mock location for your real position.'}</Text>}{fix?<Text style={s.body}>{place?`${place} · `:''}{fix.coords.latitude.toFixed(4)}, {fix.coords.longitude.toFixed(4)} · {fix.coords.accuracy===null?'±?':`±${Math.round(fix.coords.accuracy)} m`}</Text>:<Text accessibilityLiveRegion="polite" style={fresh||searching?s.body:s.warning}>{status}</Text>}{fix&&!fresh&&<Text accessibilityLiveRegion="polite" style={s.warning}>Location is stale or inaccurate. Refresh GPS.</Text>}</View>;
}
const s=StyleSheet.create({card:{padding:14,gap:8,borderRadius:18,backgroundColor:'#ebf2e8',borderWidth:1,borderColor:'#d8e4d3'},topRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},badge:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10,paddingVertical:5,borderRadius:999},badgeOk:{backgroundColor:'#ddf5a1'},badgeSearch:{backgroundColor:'#ffffff'},badgeWarn:{backgroundColor:'#f3eddb'},badgeText:{fontSize:11,fontWeight:'700',color:'#183f35'},pillBar:{paddingHorizontal:14,paddingVertical:10,borderRadius:14,backgroundColor:'#f3eddb',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},warnBar:{backgroundColor:'#fbe5df'},pillBtn:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,paddingVertical:6,borderRadius:999,backgroundColor:'#fff',borderWidth:1,borderColor:'#cfdbc4',minHeight:36,justifyContent:'center'},pillBtnText:{color:'#183f35',fontWeight:'700',fontSize:13},body:{fontSize:13,lineHeight:19,color:'#40594c'},warning:{fontSize:13,lineHeight:19,color:'#973f29',flex:1}});
