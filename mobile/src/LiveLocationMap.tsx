import React,{useEffect,useRef,useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Camera,Map,ViewAnnotation} from '@maplibre/maplibre-react-native';
import type {CameraRef} from '@maplibre/maplibre-react-native';
import type {LocationObject} from 'expo-location';
import {validPoint} from './alarm-engine.mjs';
import {LivePositionLayers} from './LivePositionLayers';
import {followLocationTarget,liveMapPosition} from './live-map-model.mjs';
import {mapStyle,mapTileAttribution} from './map-tiles';
import {isEmulator} from './device-location';
import {tapConfirm,tapSelection} from './motion';
type PinPoint={latitude:number,longitude:number,label?:string};
export function LiveLocationMap({fix,pinned=null,onLocate,onUsePin,onOpenMap,id='home-live'}:{fix:LocationObject|null,pinned?:PinPoint|null,onLocate?:()=>void,onUsePin?:(point:{latitude:number,longitude:number,label:string})=>void,onOpenMap?:()=>void,id?:string}){
 const camera=useRef<CameraRef>(null);
 const [initialPos]=useState(()=>liveMapPosition(fix));
 const previous=useRef<{latitude:number,longitude:number}|null>(initialPos?.point??null);
 const [now,setNow]=useState(Date.now()),[ready,setReady]=useState(false),[following,setFollowing]=useState(true),[error,setError]=useState('');
 const [draftPin,setDraftPin]=useState<{latitude:number,longitude:number,label:string}|null>(null);
 const position=liveMapPosition(fix,now),simulated=isEmulator||fix?.mocked===true;
 const [initial]=useState(()=>({center:initialPos?.coordinate||[78.9629,20.5937] as [number,number],zoom:initialPos?15:4.2}));
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),2000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{
  const target=followLocationTarget(fix,{enabled:following,ready,previous:previous.current});if(!target)return;
  camera.current?.easeTo({...target,duration:700});previous.current=target.point;
 },[fix?.timestamp,fix?.coords.latitude,fix?.coords.longitude,following,ready]);
 function dropPin(latitude:number,longitude:number){
  if(!validPoint({latitude,longitude}))return;
  tapSelection();
  setFollowing(false);
  setDraftPin({latitude,longitude,label:`Map pin ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`});
 }
 function locate(){
  tapSelection();
  onLocate?.();
  const p=liveMapPosition(fix,Date.now());
  previous.current=p?p.point:null;
  setFollowing(true);
  if(p&&ready){camera.current?.easeTo({center:p.coordinate,zoom:15,bearing:0,duration:500})}
 }
 const shownPin=draftPin||pinned;
 return <View style={s.card}>
  <View style={s.heading}><Text accessibilityRole="header" style={s.title}>Your live location</Text><Text style={s.badge}>{simulated?'TEST GPS':position?'LIVE GPS':'FINDING GPS'}</Text></View>
  <View style={s.frame}>
   <Map style={s.map} accessibilityLabel="Live location map with your reported GPS position. Tap anywhere to drop a destination pin." mapStyle={mapStyle} androidView="texture" attribution scaleBar touchPitch={false}
    onDidFinishLoadingMap={()=>{setReady(true);setError('')}}
    onDidFailLoadingMap={()=>setError('Map tiles need internet. GPS and map connectivity are separate.')}
    onRegionWillChange={event=>{if(event.nativeEvent.userInteraction)setFollowing(false)}}
    onPress={event=>{const [lng,lat]=event.nativeEvent.lngLat;dropPin(lat,lng)}}>
    <Camera ref={camera} initialViewState={initial} minZoom={2} maxZoom={19}/>
    <LivePositionLayers fix={fix} now={now} id={id}/>
    {shownPin&&validPoint(shownPin)&&<ViewAnnotation id={`${id}-pin`} lngLat={[shownPin.longitude,shownPin.latitude]} draggable onDragEnd={event=>{const [lng,lat]=event.nativeEvent.lngLat;dropPin(lat,lng)}}>
     <View style={s.pin}/>
    </ViewAnnotation>}
   </Map>
   <Pressable accessibilityRole="button" accessibilityLabel="Follow my live location" accessibilityState={{selected:following}} style={({pressed})=>[s.locate,following&&s.selected,pressed&&s.pressed]} onPress={locate}><Ionicons name={following?'navigate':'locate'} color={following?'#fff':'#2563eb'} size={23}/></Pressable>
   <Pressable accessibilityRole="link" accessibilityLabel="OpenStreetMap attribution" style={s.attribution} onPress={()=>void Linking.openURL('https://www.openstreetmap.org/copyright')}><Text style={s.attributionText}>{mapTileAttribution}</Text></Pressable>
  </View>
  {draftPin&&<View style={s.pinBar}>
   <Text style={s.pinText}>Pinned destination: {draftPin.latitude.toFixed(5)}, {draftPin.longitude.toFixed(5)} (drag pin or tap map to adjust)</Text>
   <View style={s.pinRow}>
    {!!onUsePin&&<Pressable accessibilityRole="button" style={s.pinPrimary} onPress={()=>{tapConfirm();onUsePin(draftPin);setDraftPin(null)}}><Ionicons name="checkmark" size={16} color="#fff"/><Text style={s.pinPrimaryText}>Set pinned destination</Text></Pressable>}
    <Pressable accessibilityRole="button" style={s.pinClear} onPress={()=>setDraftPin(null)}><Text style={s.pinClearText}>Clear</Text></Pressable>
   </View>
  </View>}
  <View style={s.actionRow}>
   {!!onOpenMap&&<Pressable accessibilityRole="button" style={s.mapBtn} onPress={()=>{tapSelection();onOpenMap()}}><Ionicons name="pin" size={16} color="#183f35"/><Text style={s.mapBtnText}>Select from map (pin / search)</Text></Pressable>}
  </View>
  <Text style={s.body}>{position?`${following?'Following your movement':'Explore map · tap the blue button to follow'} · tap map to drop pin · ±${Math.round(position.accuracyMeters)} m`:'Waiting for fresh accurate GPS. Allow precise location and turn on phone location, then tap the blue location button.'}</Text>
  {position&&<Text selectable style={s.small}>{position.point.latitude.toFixed(5)}, {position.point.longitude.toFixed(5)} · updated {new Date(position.timestamp).toLocaleTimeString()}</Text>}
  {simulated&&<Text style={s.warning}>Simulated/mock GPS: this is not proof of your physical location.</Text>}
  {!!error&&<Text accessibilityRole="alert" style={s.warning}>{error}</Text>}
  {!position&&<Pressable accessibilityRole="button" style={s.settings} onPress={()=>void Linking.openSettings().catch(()=>setError('Open Daari location permissions in phone settings.'))}><Text style={s.link}>Open location permissions</Text></Pressable>}
  <Text style={s.small}>Updates continuously while Daari is open. Background GPS runs only during an active journey or consented SOS.</Text>
 </View>;
}
const s=StyleSheet.create({card:{padding:14,gap:10,borderRadius:22,backgroundColor:'#fff',borderWidth:1,borderColor:'#d9e3d2'},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'},title:{fontSize:19,fontWeight:'700',color:'#183f35'},badge:{fontSize:10,fontWeight:'700',color:'#1d4ed8',backgroundColor:'#e8efff',borderRadius:12,paddingHorizontal:9,paddingVertical:6},frame:{height:225,borderRadius:17,overflow:'hidden',backgroundColor:'#e8efe5'},map:{flex:1},pin:{width:22,height:22,borderRadius:11,backgroundColor:'#d5b468',borderWidth:4,borderColor:'#183f35'},pinBar:{gap:8,padding:11,borderRadius:14,backgroundColor:'#f3f6f1',borderWidth:1,borderColor:'#cfdbc4'},pinText:{fontSize:12,lineHeight:18,fontWeight:'600',color:'#183f35'},pinRow:{flexDirection:'row',gap:8,flexWrap:'wrap'},pinPrimary:{flexGrow:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:'#183f35',paddingHorizontal:12,paddingVertical:10,borderRadius:11,minHeight:42},pinPrimaryText:{color:'#fff',fontWeight:'700',fontSize:13},pinClear:{paddingHorizontal:14,paddingVertical:10,borderRadius:11,borderWidth:1,borderColor:'#cfdbc4',backgroundColor:'#fff',minHeight:42,justifyContent:'center'},pinClearText:{color:'#40594c',fontWeight:'600',fontSize:13},actionRow:{flexDirection:'row',gap:8},mapBtn:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingVertical:10,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:'#cfdbc4',backgroundColor:'#fafbf7',minHeight:44},mapBtnText:{color:'#183f35',fontWeight:'700',fontSize:13},locate:{position:'absolute',right:14,bottom:35,width:50,height:50,borderRadius:25,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#d5e3fb',elevation:4,shadowColor:'#183f35',shadowOffset:{width:0,height:2},shadowOpacity:0.16,shadowRadius:5},selected:{backgroundColor:'#2563eb',borderColor:'#2563eb'},pressed:{transform:[{scale:0.95}]},attribution:{position:'absolute',right:4,bottom:3,backgroundColor:'#ffffffee',paddingHorizontal:5,paddingVertical:2,borderRadius:4},attributionText:{fontSize:9,color:'#40594c'},body:{fontSize:13,lineHeight:20,color:'#40594c'},small:{fontSize:12,lineHeight:18,color:'#52695c'},warning:{fontSize:13,lineHeight:20,color:'#973f29'},settings:{minHeight:44,justifyContent:'center'},link:{fontWeight:'700',color:'#183f35'}});
