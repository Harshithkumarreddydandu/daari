import React,{useEffect,useState} from 'react';
import {Image,Linking,Platform,Pressable,StyleSheet,Text,View,TextInput} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {parseAlertKm,validAlertDistance} from './alert-distance.mjs';
import {journeyModes,journeyDistance} from './journey-options.mjs';
import type {JourneyMode} from './journey-options.mjs';
import type {Place} from './library-model.mjs';
import {tapConfirm,tapSelection,tapSuccess} from './motion';
import {changeAlarmVolume,openAlarmSoundSettings} from './AlarmSoundCheck';
const modeIcons:Record<JourneyMode,'bus-outline'|'train-outline'|'navigate-outline'>={bus:'bus-outline',train:'train-outline',other:'navigate-outline'};
type Props={mode:JourneyMode,onMode:(mode:JourneyMode)=>void,label:string,onLabel:(v:string)=>void,latitude:string,longitude:string,onLatitude:(v:string)=>void,onLongitude:(v:string)=>void,radius:string,onRadius:(v:string)=>void,selected:boolean,tested:boolean,onTested:(v:boolean)=>void,busy:boolean,message:string,savedPlaces?:Place[],onQuickPlace?:(place:Place)=>void,onMap:()=>void,onTest:()=>Promise<void>,onStart:()=>void,onSave:()=>void,onGuide:()=>void,onStep:()=>void};
export function JourneySetup(p:Props){
 const [step,setStep]=useState(p.selected?2:1),[testAfter,setTestAfter]=useState(0),[now,setNow]=useState(Date.now()),[details,setDetails]=useState(false),[custom,setCustom]=useState(false),[customKm,setCustomKm]=useState('');
 const distanceValid=validAlertDistance(Number(p.radius));
 useEffect(()=>{setTestAfter(0);setDetails(false);setStep(p.selected?2:1);setCustom(false)},[p.latitude,p.longitude]);
 useEffect(()=>{if(!testAfter)return;const timer=setInterval(()=>setNow(Date.now()),500);return()=>clearInterval(timer)},[testAfter]);
 function go(next:number){setDetails(false);setStep(next);p.onStep()}
 const button=(title:string,press:()=>void,primary=false,disabled=false)=><Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={press} style={({pressed})=>[s.button,primary&&s.primary,disabled&&s.disabled,pressed&&!disabled&&s.pressed]}>{<Text style={[s.link,primary&&s.white]}>{title}</Text>}</Pressable>;
 const waiting=testAfter>now;
 return <View style={s.card}>
  <View style={s.progressTrack}>{[1,2,3].map(n=><View key={n} style={[s.progressBar,n<=step&&s.progressDone]}/>)}</View>
  <Text style={s.progress}>STEP {step} OF 3 · {step===1?'DESTINATION':step===2?'ALERT DISTANCE':'START'}</Text>
  {step===1&&<>
   <View style={s.heroArtFrame}>
    <Image accessible={false} source={require('../assets/brand/hero-journey.jpg')} resizeMode="cover" style={s.heroArt}/>
    <View style={s.heroScrim}>
     <Text style={s.heroTag}>GPS WAKE-UP · BUS · TRAIN · ROAD</Text>
     <Text style={s.heroTitle}>Sleep easy. Wake before your stop.</Text>
    </View>
   </View>
   <Text accessibilityRole="header" style={s.heading}>Where are you headed?</Text>
   <Text style={s.body}>Pick any bus stop, station, or map pin.</Text>
   {button('📍 Select from map',()=>{tapConfirm();p.onMap()},true,p.busy)}
   {!!p.savedPlaces?.length&&<View style={s.quickBox}><Text style={s.label}>SAVED STOPS</Text><View style={s.row}>{p.savedPlaces.slice(0,4).map(place=><Pressable key={place.id} accessibilityRole="button" disabled={p.busy} onPress={()=>{tapSelection();p.onQuickPlace?.(place)}} style={({pressed})=>[s.quickChip,pressed&&s.pressed]}><Text style={s.quickText}>★ {place.label}</Text></Pressable>)}</View></View>}
  </>}
  {step===2&&<>
   <Text accessibilityRole="header" style={s.heading}>How far before your destination?</Text>
   <Text style={s.summary}>{p.label}</Text>
   <Text style={s.label}>TRAVEL TYPE</Text>
   <View accessibilityRole="radiogroup" accessibilityLabel="Journey type" style={s.row}>{(['bus','train','other'] as const).map(mode=><Pressable key={mode} accessibilityRole="radio" accessibilityState={{checked:p.mode===mode}} disabled={p.busy} onPress={()=>{tapSelection();p.onMode(mode)}} style={({pressed})=>[s.distance,s.modePill,p.mode===mode&&s.current,pressed&&s.pressed]}><Ionicons name={modeIcons[mode]} size={17} color="#183f35"/><Text style={s.link}>{journeyModes[mode].title}</Text></Pressable>)}</View>
   <Text style={s.body}>{journeyModes[p.mode].hint}</Text>
   <View accessibilityRole="radiogroup" accessibilityLabel="Alert distance" style={s.row}>{journeyModes[p.mode].radii.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:!custom&&Number(p.radius)===value}} disabled={p.busy} onPress={()=>{tapSelection();setCustom(false);p.onRadius(String(value))}} style={({pressed})=>[s.distance,!custom&&Number(p.radius)===value&&s.current,pressed&&s.pressed]}><Text style={s.link}>{journeyDistance(value)}</Text></Pressable>)}</View>
   {button(custom?'Use preset distances':'Choose another distance',()=>{tapSelection();if(!custom)setCustomKm(distanceValid?String(Number(p.radius)/1000):'');setCustom(!custom)},false,p.busy)}
   {custom&&<><Text style={s.label}>DISTANCE IN KM · 0.5 TO 100</Text><TextInput accessibilityLabel="Custom alert distance in kilometres" keyboardType="decimal-pad" value={customKm} editable={!p.busy} placeholder="e.g. 3.5" onChangeText={text=>{setCustomKm(text);const metres=parseAlertKm(text);p.onRadius(metres===null?'':String(metres))}} style={s.input}/>{!distanceValid&&<Text accessibilityLiveRegion="polite" style={s.error}>Enter a distance from 0.5 to 100 km.</Text>}</>}
   <View style={s.summaryBox}><Text style={s.summary}>{distanceValid?`Alert within ${journeyDistance(Number(p.radius))}`:'Choose alert distance'}</Text><Text style={s.body}>Straight-line GPS distance to your stop.</Text></View>
   {button('Next: test my alert',()=>{tapConfirm();go(3)},true,p.busy||!distanceValid||!p.selected)}
   {button('← Change destination',p.onMap,false,p.busy)}
  </>}
  {step===3&&<>
   <Text accessibilityRole="header" style={s.heading}>Test, then start</Text>
   <View style={s.summaryBox}><Text style={s.summary}>{p.label}</Text><Text style={s.body}>Sound + vibration within {journeyDistance(Number(p.radius))}</Text></View>
   {!p.tested?<>
    {button(p.busy?'Please wait…':waiting?`Sound in ${Math.ceil((testAfter-now)/1000)} seconds…`:'Test sound & vibration',()=>{p.onTested(false);void p.onTest().then(()=>{setTestAfter(Date.now()+5000);setNow(Date.now())}).catch(()=>setTestAfter(0))},true,p.busy||waiting)}
    {!!testAfter&&!waiting&&<View accessibilityLiveRegion="polite" style={s.summaryBox}><Text style={s.summary}>Did you hear the alarm?</Text>{button('Yes, I heard the alarm',()=>{tapSuccess();p.onTested(true)},true,p.busy)}<Text style={s.body}>Confirm only after hearing the sound. Check vibration separately too.</Text></View>}
    {Platform.OS==='android'&&button('Alarm volume +',()=>void changeAlarmVolume(1).catch(()=>openAlarmSoundSettings().catch(()=>{})),false,p.busy)}
    {button('No sound? Open Alarm volume controls',()=>void openAlarmSoundSettings().catch(()=>{}),false,p.busy)}
    {button('Open app permissions & battery settings',()=>void Linking.openSettings().catch(()=>{}),false,p.busy)}
   </>:<><Text style={s.success}>✓ Alert tested</Text>{button(p.busy?'Starting…':'Start tracking & alert',()=>{tapSuccess();p.onStart()},true,p.busy||!p.selected||!distanceValid)}</>}
   <Text style={s.body}>Allow Always location & notifications when asked. Keep your phone on and use a backup alarm.</Text>
   {button('← Change alert distance',()=>go(2),false,p.busy)}
   <Pressable accessibilityRole="button" accessibilityState={{expanded:details}} style={s.help} onPress={()=>setDetails(!details)}><Text style={s.link}>Save destination {details?'−':'+'}</Text></Pressable>
   {details&&<><TextInput accessibilityLabel="Destination name" value={p.label} editable={!p.busy} onChangeText={p.onLabel} maxLength={120} style={s.input}/>{button('Save this destination',p.onSave,false,p.busy)}</>}
  </>}
  {!!p.message&&<Text accessibilityLiveRegion="assertive" style={s.error}>{p.message}</Text>}
  {!!p.message&&/permission|settings|precise|always|background|notification/i.test(p.message)&&button('Open app settings',()=>void Linking.openSettings(),false,p.busy)}
  <Pressable accessibilityRole="button" style={s.help} onPress={p.onGuide}><Text style={s.link}>Need help? English / తెలుగు</Text></Pressable>
 </View>
}
const s=StyleSheet.create({card:{padding:20,gap:16,borderWidth:1,borderColor:'#dfe5d6',borderRadius:24,backgroundColor:'#fff'},heroArtFrame:{height:148,borderRadius:18,overflow:'hidden',backgroundColor:'#13362d',borderWidth:1,borderColor:'#cedec8'},heroArt:{width:'100%',height:'100%'},heroScrim:{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:14,paddingVertical:12,backgroundColor:'#0b221cb8'},heroTag:{fontSize:10,fontWeight:'700',letterSpacing:1.3,color:'#ddf5a1'},heroTitle:{fontSize:16,fontWeight:'700',color:'#f4f7f1',marginTop:2},progressTrack:{flexDirection:'row',gap:6},progressBar:{flex:1,height:6,borderRadius:999,backgroundColor:'#e4ebe2'},progressDone:{backgroundColor:'#183f35'},progress:{fontSize:12,fontWeight:'700',letterSpacing:1,color:'#526349'},heading:{fontSize:28,lineHeight:35,fontWeight:'700',color:'#183f35'},body:{fontSize:15,lineHeight:23,color:'#40594c'},button:{padding:17,minHeight:54,borderWidth:1,borderColor:'#bacab8',borderRadius:14},pressed:{transform:[{scale:0.97}]},link:{fontSize:16,color:'#183f35',fontWeight:'600'},primary:{backgroundColor:'#183f35',borderColor:'#183f35'},white:{color:'#fff',textAlign:'center'},disabled:{opacity:.5},summaryBox:{padding:16,gap:8,backgroundColor:'#f3f6f1',borderRadius:14},summary:{fontSize:20,fontWeight:'700',color:'#183f35'},label:{fontSize:12,fontWeight:'700',color:'#40594c'},row:{flexDirection:'row',flexWrap:'wrap',gap:10},quickBox:{gap:8},quickChip:{paddingHorizontal:14,paddingVertical:10,minHeight:42,borderRadius:999,backgroundColor:'#eef3eb',borderWidth:1,borderColor:'#cfdbc4',justifyContent:'center'},quickText:{fontSize:14,fontWeight:'600',color:'#183f35'},distance:{padding:16,minHeight:52,borderRadius:12,borderWidth:1,borderColor:'#cfdbc4'},modePill:{flexDirection:'row',alignItems:'center',gap:8},current:{backgroundColor:'#ddf5a1',borderColor:'#507168'},input:{padding:15,fontSize:16,color:'#183f35',borderWidth:1,borderColor:'#cfdbc4',borderRadius:12},error:{fontSize:15,lineHeight:23,color:'#9b302b'},success:{fontSize:17,fontWeight:'700',color:'#234e43'},help:{paddingVertical:12,minHeight:48,justifyContent:'center'}});
