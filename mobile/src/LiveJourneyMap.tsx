import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Camera,GeoJSONSource,Layer,Map,ViewAnnotation} from '@maplibre/maplibre-react-native';
import type {CameraRef,LngLatBounds} from '@maplibre/maplibre-react-native';
import type {LocationObject} from 'expo-location';
import {distanceMeters} from './alarm-engine.mjs';
import type {Alarm} from './alarm-engine.mjs';
import {LivePositionLayers} from './LivePositionLayers';
import {followLocationTarget,liveMapPosition} from './live-map-model.mjs';
import {tapSelection} from './motion';
import {journeyDistance,journeyMode} from './journey-options.mjs';
import {trustworthyLocation} from './location-model.mjs';
import {mapStyle,mapTileAttribution} from './map-tiles';
import {destinationCirclePolygon,shouldReroute,validRouteGeometry} from './route-model.mjs';
import {loadTravelOrigin,travelApi} from './travel-api';

type RouteState={
 coordinates:[number,number][];
 distanceMeters:number;
 durationSeconds:number;
 source:string;
 fetchedAt:number;
 rerouteCount:number;
};

type Props={
 alarm:Alarm;
 currentFix:LocationObject|null;
 onLocate?:()=>void;
};

function computeBounds(alarm:Alarm,fix:LocationObject|null,route:RouteState|null):LngLatBounds{
 const points:[number,number][]=[[alarm.destination.longitude,alarm.destination.latitude]];
 if(trustworthyLocation(fix))points.push([fix!.coords.longitude,fix!.coords.latitude]);
 if(route?.coordinates.length)for(const pt of route.coordinates)points.push(pt);
 let west=points[0][0],east=points[0][0],south=points[0][1],north=points[0][1];
 for(const [lng,lat] of points){
  if(lng<west)west=lng;if(lng>east)east=lng;
  if(lat<south)south=lat;if(lat>north)north=lat;
 }
 const padLng=Math.max(0.01,(east-west)*0.15);
 const padLat=Math.max(0.01,(north-south)*0.15);
 return [Math.max(-180,west-padLng),Math.max(-90,south-padLat),Math.min(180,east+padLng),Math.min(90,north+padLat)];
}

export function LiveJourneyMap({alarm,currentFix,onLocate}:Props){
 const mode=journeyMode(alarm.travelMode);
 const isTrain=mode==='train';
 const [open,setOpen]=useState(true);
 const [now,setNow]=useState(Date.now());
 const [mapReady,setMapReady]=useState(false);
 const [following,setFollowing]=useState(false);
 const [mapStatus,setMapStatus]=useState('Loading map…');
 const [routingCapable,setRoutingCapable]=useState<boolean|null>(isTrain?false:null);
 const [route,setRoute]=useState<RouteState|null>(null);
 const [rerouting,setRerouting]=useState(false);
 const [routeNotice,setRouteNotice]=useState('');
 const camera=useRef<CameraRef>(null);
 const fittedOnce=useRef(false);
 const prevFollow=useRef<{latitude:number,longitude:number}|null>(null);
 const offRouteCount=useRef(0);
 const lastAttemptAt=useRef(0);
 const alive=useRef(true);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),2000);return()=>clearInterval(timer)},[]);

 useEffect(()=>{
  alive.current=true;
  fittedOnce.current=false;
  setMapReady(false);
  setFollowing(false);
  prevFollow.current=null;
  offRouteCount.current=0;
  lastAttemptAt.current=0;
  setRoute(null);
  setRouteNotice('');
  if(isTrain){
   setRoutingCapable(false);
   return ()=>{alive.current=false};
  }
  setRoutingCapable(null);
  void loadTravelOrigin().then(origin=>{
   if(!alive.current)return;
   if(!origin){setRoutingCapable(false);return}
   return travelApi('/api/travel/capabilities').then(caps=>{
    if(!alive.current)return;
    setRoutingCapable(caps?.roadRouting===true);
   });
  }).catch(()=>{
   if(alive.current)setRoutingCapable(false);
  });
  return ()=>{alive.current=false};
 },[alarm.id,isTrain]);

 async function fetchRoadRoute(reason:'initial'|'off-route'|'manual',fix:LocationObject|null=currentFix){
  if(!trustworthyLocation(fix)||rerouting||isTrain||!routingCapable)return;
  lastAttemptAt.current=Date.now();
  setRerouting(true);
  setRouteNotice(reason==='off-route'?'Bus took another road — re-routing…':reason==='manual'?'Updating road route…':'Finding road route…');
  try{
   const origin={latitude:fix!.coords.latitude,longitude:fix!.coords.longitude};
   const data=await travelApi('/api/travel/route',{origin,destination:alarm.destination,mode:'driving',geometry:true});
   if(!alive.current)return;
   if(validRouteGeometry(data?.geometry)){
    offRouteCount.current=0;
    setRoute(prev=>({
     coordinates:data.geometry.coordinates,
     distanceMeters:Number(data.distanceMeters)||0,
     durationSeconds:Number(data.durationSeconds)||0,
     source:typeof data.source==='string'?data.source:'Road routing',
     fetchedAt:Date.now(),
     rerouteCount:reason==='off-route'?(prev?.rerouteCount||0)+1:(prev?.rerouteCount||0)
    }));
    setRouteNotice(reason==='off-route'?'Re-routed along the new road.':'');
   }else{
    setRouteNotice('Road route line unavailable; straight-line GPS alert remains active.');
   }
  }catch{
   if(alive.current)setRouteNotice('Could not update road route right now. Straight-line GPS alert remains active.');
  }finally{
   if(alive.current)setRerouting(false);
  }
 }

 useEffect(()=>{
  if(isTrain||routingCapable!==true)return;
  const decision=shouldReroute({route,offRouteCount:offRouteCount.current,lastAttemptAt:lastAttemptAt.current,rerouting},currentFix,alarm.destination);
  offRouteCount.current=decision.offRouteCount;
  if(decision.shouldFetch&&(decision.reason==='initial'||decision.reason==='off-route')){
   void fetchRoadRoute(decision.reason,currentFix);
  }
 },[currentFix?.timestamp,routingCapable,isTrain,alarm.id]);

 const freshPos=liveMapPosition(currentFix,now);
 const freshUser=!!freshPos;
 const straightAway=freshPos?distanceMeters(freshPos.point,alarm.destination):null;
 const zoneGeoJSON=useMemo(()=>destinationCirclePolygon(alarm.destination,alarm.radiusMeters),[alarm.destination.latitude,alarm.destination.longitude,alarm.radiusMeters]);
 const routeGeoJSON=useMemo(()=>route?{type:'Feature' as const,properties:{},geometry:{type:'LineString' as const,coordinates:route.coordinates}}:null,[route]);
 const straightGeoJSON=useMemo(()=>freshPos?{type:'Feature' as const,properties:{},geometry:{type:'LineString' as const,coordinates:[freshPos.coordinate,[alarm.destination.longitude,alarm.destination.latitude]]}}:null,[freshPos?.point.latitude,freshPos?.point.longitude,alarm.destination.latitude,alarm.destination.longitude]);
 const bounds=useMemo(()=>computeBounds(alarm,currentFix,route),[alarm,currentFix,route]);

 useEffect(()=>{
  if(open&&freshUser&&!fittedOnce.current&&!following){
   fittedOnce.current=true;
   camera.current?.fitBounds(bounds,{padding:{top:36,right:36,bottom:36,left:36},duration:400});
  }
 },[open,freshUser,bounds,following]);

 useEffect(()=>{
  if(!open)return;
  const target=followLocationTarget(currentFix,{enabled:following,ready:mapReady,previous:prevFollow.current});
  if(!target)return;
  camera.current?.easeTo({...target,duration:700});
  prevFollow.current=target.point;
 },[open,currentFix?.timestamp,currentFix?.coords.latitude,currentFix?.coords.longitude,following,mapReady]);

 function followMe(){
  tapSelection();
  onLocate?.();
  const p=liveMapPosition(currentFix,Date.now());
  prevFollow.current=p?p.point:null;
  fittedOnce.current=true;
  setFollowing(true);
  if(p&&mapReady){camera.current?.easeTo({center:p.coordinate,zoom:15,bearing:0,duration:500})}
 }

 const zoneText=journeyDistance(alarm.radiusMeters);
 return <View style={s.box}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={s.toggle} onPress={()=>{tapSelection();setOpen(!open)}}>
   <Ionicons name={open?'chevron-up':'map-outline'} size={16} color="#183f35"/>
   <Text style={s.toggleText}>{open?'Hide live journey map':'Show live journey map'}</Text>
  </Pressable>
  {open&&<>
   <View style={s.mapFrame}>
    <Map style={s.map} mapStyle={mapStyle} androidView="texture" attribution scaleBar touchPitch={false}
     onDidFinishLoadingMap={()=>{setMapReady(true);setMapStatus('Live map ready')}}
     onDidFailLoadingMap={()=>setMapStatus('Map tiles need internet. Your GPS destination alert still works.')}
     onRegionWillChange={event=>{if(event.nativeEvent.userInteraction)setFollowing(false)}}>
     <Camera ref={camera} initialViewState={{bounds,padding:{top:36,right:36,bottom:36,left:36}}} minZoom={2} maxZoom={19}/>
     {zoneGeoJSON&&<GeoJSONSource id="daari-alert-zone" data={zoneGeoJSON}>
      <Layer id="daari-zone-fill" type="fill" paint={{'fill-color':'#d5b468','fill-opacity':0.22}}/>
      <Layer id="daari-zone-outline" type="line" paint={{'line-color':'#234e43','line-width':2}}/>
     </GeoJSONSource>}
     {straightGeoJSON&&!routeGeoJSON&&<GeoJSONSource id="daari-straight-line" data={straightGeoJSON}>
      <Layer id="daari-straight-layer" type="line" paint={{'line-color':'#507168','line-width':3,'line-dasharray':[2,2]}}/>
     </GeoJSONSource>}
     {routeGeoJSON&&<GeoJSONSource id="daari-road-route" data={routeGeoJSON}>
      <Layer id="daari-road-layer" type="line" layout={{'line-cap':'round','line-join':'round'}} paint={{'line-color':'#183f35','line-width':5,'line-opacity':0.9}}/>
     </GeoJSONSource>}
     <ViewAnnotation id="live-destination" lngLat={[alarm.destination.longitude,alarm.destination.latitude]}>
      <View style={s.destPin}/>
     </ViewAnnotation>
     <LivePositionLayers fix={currentFix} now={now} id={`journey-${alarm.id}`}/>
    </Map>
    <View style={s.liveBadge}>
     <View style={[s.liveDot,freshUser?s.liveDotOn:s.liveDotWait]}/>
     <Text style={s.liveBadgeText}>{freshUser?(following?'FOLLOWING':'LIVE GPS'):'FINDING GPS'}{straightAway!==null?` · ${journeyDistance(straightAway)} away`:''}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Follow my live location" accessibilityState={{selected:following}} style={({pressed})=>[s.locateFab,following&&s.locateFabActive,pressed&&s.pressed]} onPress={followMe}>
     <Ionicons name={following?'navigate':'locate'} size={21} color={following?'#ffffff':'#2563eb'}/>
    </Pressable>
    <Pressable accessibilityRole="link" accessibilityLabel="OpenStreetMap attribution" style={s.attribution} onPress={()=>void Linking.openURL('https://www.openstreetmap.org/copyright')}>
     <Text style={s.attributionText}>{mapTileAttribution}</Text>
    </Pressable>
   </View>
   <View style={s.legendRow}>
    <View style={s.legendChip}><View style={s.legendBlueDot}/><Text style={s.legendItem}>You</Text></View>
    <View style={s.legendChip}><View style={s.legendDestDot}/><Text style={s.legendItem}>Stop</Text></View>
    <View style={s.legendChip}><View style={s.legendZoneRing}/><Text style={s.legendItem}>{zoneText} zone</Text></View>
    {!!route&&<View style={s.legendChip}><View style={s.legendRoadLine}/><Text style={s.legendItem}>Road route</Text></View>}
   </View>
   <View style={s.controls}>
    <Pressable accessibilityRole="button" style={s.smallBtn} onPress={()=>{tapSelection();setFollowing(false);camera.current?.fitBounds(bounds,{padding:{top:36,right:36,bottom:36,left:36},duration:400})}}>
     <Ionicons name="scan-outline" size={15} color="#183f35"/>
     <Text style={s.smallText}>Fit route</Text>
    </Pressable>
    <Pressable accessibilityRole="button" style={[s.smallBtn,following&&s.smallBtnActive]} onPress={followMe}>
     <Ionicons name={following?'navigate':'locate'} size={15} color={following?'#ffffff':'#2563eb'}/>
     <Text style={[s.smallText,following&&s.smallTextActive]}>{following?'Following me':'Follow me'}</Text>
    </Pressable>
    {!isTrain&&routingCapable===true&&<Pressable accessibilityRole="button" disabled={rerouting||!freshUser} style={[s.smallBtn,(rerouting||!freshUser)&&s.disabled]} onPress={()=>void fetchRoadRoute('manual')}>
     <Ionicons name="refresh" size={15} color="#183f35"/>
     <Text style={s.smallText}>{rerouting?'Re-routing…':'Re-route'}</Text>
    </Pressable>}
   </View>
   {isTrain?<Text style={s.note}>Train mode: dashed line shows straight-line GPS distance to your station. Trains follow railway tracks; your alert triggers within {zoneText}.</Text>
    :route?<Text style={s.note}>Road estimate: {(route.distanceMeters/1000).toFixed(1)} km · ~{Math.max(1,Math.ceil(route.durationSeconds/60))} min ({route.source}){route.rerouteCount>0?` · Re-routed ${route.rerouteCount}x`:''}. Wake-up alert still uses your {zoneText} GPS zone.</Text>
    :routingCapable===false?<Text style={s.note}>Bus road route & auto re-route require a configured routing provider on the server. Your {zoneText} straight-line GPS alert still tracks offline and with screen locked.</Text>
    :<Text style={s.note}>{mapStatus}</Text>}
   {!!routeNotice&&<Text accessibilityLiveRegion="polite" style={s.notice}>{routeNotice}</Text>}
  </>}
 </View>;
}

const s=StyleSheet.create({
 box:{gap:10},
 toggle:{flexDirection:'row',gap:8,padding:12,minHeight:46,borderRadius:12,borderWidth:1,borderColor:'#cfdbc4',alignItems:'center',justifyContent:'center',backgroundColor:'#f8faf6'},
 toggleText:{color:'#183f35',fontWeight:'700',fontSize:14},
 mapFrame:{height:242,borderRadius:18,overflow:'hidden',borderWidth:1,borderColor:'#cfdbc4',backgroundColor:'#e8efe5'},
 map:{flex:1},
 liveBadge:{position:'absolute',top:10,left:10,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:'#0d261fd9',borderWidth:1,borderColor:'#2c5d4e'},
 liveDot:{width:7,height:7,borderRadius:4},
 liveDotOn:{backgroundColor:'#ddf5a1'},
 liveDotWait:{backgroundColor:'#fbbf24'},
 liveBadgeText:{fontSize:10,fontWeight:'700',letterSpacing:0.9,color:'#f3f6f1'},
 destPin:{width:20,height:20,borderRadius:10,backgroundColor:'#d5b468',borderWidth:4,borderColor:'#183f35'},
 locateFab:{position:'absolute',right:12,bottom:30,width:46,height:46,borderRadius:23,backgroundColor:'#ffffff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#d5e3fb',elevation:4,shadowColor:'#183f35',shadowOffset:{width:0,height:2},shadowOpacity:0.18,shadowRadius:5},
 locateFabActive:{backgroundColor:'#2563eb',borderColor:'#2563eb'},
 pressed:{transform:[{scale:0.95}]},
 attribution:{position:'absolute',bottom:4,right:4,backgroundColor:'#ffffffed',paddingHorizontal:6,paddingVertical:3,borderRadius:4},
 attributionText:{fontSize:10,color:'#234e43'},
 legendRow:{flexDirection:'row',flexWrap:'wrap',gap:12,alignItems:'center'},
 legendChip:{flexDirection:'row',alignItems:'center',gap:5},
 legendBlueDot:{width:10,height:10,borderRadius:5,backgroundColor:'#2563eb',borderWidth:1.5,borderColor:'#dbeafe'},
 legendDestDot:{width:10,height:10,borderRadius:5,backgroundColor:'#d5b468',borderWidth:2,borderColor:'#183f35'},
 legendZoneRing:{width:10,height:10,borderRadius:5,backgroundColor:'#d5b46840',borderWidth:1.5,borderColor:'#234e43'},
 legendRoadLine:{width:14,height:3,borderRadius:2,backgroundColor:'#183f35'},
 legendItem:{fontSize:12,fontWeight:'600',color:'#40594c'},
 controls:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 smallBtn:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:13,paddingVertical:10,minHeight:42,borderRadius:11,borderWidth:1,borderColor:'#cfdbc4',backgroundColor:'#fafbf7',justifyContent:'center'},
 smallBtnActive:{backgroundColor:'#2563eb',borderColor:'#2563eb'},
 smallText:{color:'#183f35',fontWeight:'600',fontSize:13},
 smallTextActive:{color:'#ffffff'},
 disabled:{opacity:0.5},
 note:{fontSize:13,lineHeight:19,color:'#526349'},
 notice:{fontSize:13,lineHeight:19,color:'#183f35',fontWeight:'600'}
});
