import {SupportCenter} from './src/SupportCenter';
import {AccountWelcome} from './src/AccountWelcome';
import {PrivacyInfo} from './src/PrivacyInfo';
import {AITripSetup} from './src/AITripSetup';
import type {TripDraft} from './src/AITripSetup';
import {CloudSettings} from './src/CloudSettings';
import React,{useEffect,useRef,useState} from 'react';
import {Alert,AppState,Image,Linking,Platform,Pressable,ScrollView,Share,StatusBar,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {LogoReveal} from './src/LogoReveal';
import {shouldSkipLogoReveal,shouldStartForegroundLocation} from './src/logo-reveal-model.mjs';
import {tapSelection,tapSuccess} from './src/motion';
import {recordEmergencyFix} from './src/emergency-background';
import {CurrentLocation} from './src/CurrentLocation';
import {isEmulator} from './src/device-location';
import {approachSummary,resolveLiveDistance} from './src/location-model.mjs';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
void SplashScreen.preventAutoHideAsync().catch(()=>{});
import {readEmergency} from './src/emergency-storage';
import type {LocationObject} from 'expo-location';
import {JourneySetup} from './src/JourneySetup';
import {UserGuide} from './src/UserGuide';
import {journeyMode,journeyModes} from './src/journey-options.mjs';
import type {JourneyMode} from './src/journey-options.mjs';
import {loadSafetyOrigin} from './src/safety-api';
import {JourneySharing} from './src/JourneySharing';
import {Brand} from './src/Brand';
import {Readiness} from './src/Readiness';
import {AlarmSoundCheck} from './src/AlarmSoundCheck';
import {alarmTestBlocker,alarmTestSummary} from './src/alarm-test-model.mjs';
import appInfo from './app.json';
import {EmergencyContactSetup} from './src/EmergencyContactSetup';
import {EmergencyBanner} from './src/EmergencyBanner';
import {Emergency} from './src/Emergency';
import {MapPicker} from './src/MapPicker';
import {LiveJourneyMap} from './src/LiveJourneyMap';
import {LiveLocationMap} from './src/LiveLocationMap';
import {armAlarm,endAlarm,getHealth,stopAlertVibration,testNotification,triggerAlertVibration,recordForegroundFix} from './src/background';
import {readLibrary,savePlace,removePlace,clearHistory} from './src/library';
import type {Place} from './src/library-model.mjs';
import {validPoint} from './src/alarm-engine.mjs';

type Health=Awaited<ReturnType<typeof getHealth>>;
export default function App(){return <SafeAreaProvider><DaariApp/></SafeAreaProvider>}
function DaariApp(){
  const [showReveal,setShowReveal]=useState(true);
  const [welcomeBlocking,setWelcomeBlocking]=useState(true);
  const [contactBlocking,setContactBlocking]=useState(true);
  const [urgentEmergency,setUrgentEmergency]=useState(false);
  const [contactSetupRequest,setContactSetupRequest]=useState(0);
  const [locateRequest,setLocateRequest]=useState(0);
  const [currentFix,setCurrentFix]=useState<LocationObject|null>(null);
  const [tab,setTab]=useState<'journey'|'places'|'history'|'settings'|'help'>('journey');
  const [tripDetails,setTripDetails]=useState(false),[guideOpen,setGuideOpen]=useState(false),[sleepView,setSleepView]=useState(false);
  const [mode,setMode]=useState<JourneyMode>('other');
  const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null),working=useRef(false);
  const scrollTop=()=>scroll.current?.scrollTo({y:0,animated:true});
  const [mapOpen,setMapOpen]=useState(false);
  const [aiDraft,setAiDraft]=useState<TripDraft|null>(null);
  const [label,setLabel]=useState('My destination'),[latitude,setLatitude]=useState(''),[longitude,setLongitude]=useState(''),[radius,setRadius]=useState('2000');
  const [tested,setTested]=useState(false),[busy,setBusy]=useState(false),[health,setHealth]=useState<Health>({alarm:null,healthy:false,reason:'No destination alert is running.'}),[message,setMessage]=useState('');
  const [library,setLibrary]=useState<Awaited<ReturnType<typeof readLibrary>>>({places:[],journeys:[]});
  async function refresh(){try{const [status,saved,emergency]=await Promise.all([getHealth(),readLibrary(),readEmergency()]);setHealth(status);setLibrary(saved);setUrgentEmergency(emergency.incidents.some(i=>['countdown','activated'].includes(i.status)))}catch{setMessage('Could not read tracking status. Check permissions and keep a backup alarm.')}}
  useEffect(()=>{void loadSafetyOrigin().catch(()=>{});void refresh();const timer=setInterval(()=>void refresh(),5000);const listener=AppState.addEventListener('change',state=>{if(state==='active')void refresh()});return()=>{clearInterval(timer);listener.remove()}},[]);
  useEffect(()=>{
    async function openDestination(url:string|null|undefined){
      if(!url)return;
      if(url==='daari://emergency-contact'){setContactSetupRequest(v=>v+1);return}
      if(url==='daari://sos'){setTab('help');return}
      if(url==='daari://guide'){setGuideOpen(true);return}
      const travel=/^daari:\/\/journey\?mode=(bus|train|other)$/.exec(url);
      if(travel){if((await getHealth()).alarm){setTab('journey');setMessage('End your current journey before setting up another.');return}const next=journeyMode(travel[1]);setMode(next);setRadius(String(journeyModes[next].defaultRadius));setLatitude('');setLongitude('');setLabel('My destination');setTested(false);setTab('journey');setMessage('');return}

      const match=/^daari:\/\/destination\?latitude=(-?\d+(?:\.\d+)?)&longitude=(-?\d+(?:\.\d+)?)(?:&label=([^&]*))?$/.exec(url);
      if(!match)return;
      const point={latitude:Number(match[1]),longitude:Number(match[2])};if(!validPoint(point))return;
      if((await getHealth()).alarm){setMessage('End the current alarm before choosing another destination.');return}
      setTab('journey');setLatitude(match[1]);setLongitude(match[2]);setTested(false);
      try{setLabel(match[3]?decodeURIComponent(match[3]):'Selected destination')}catch{setLabel('Selected destination')}
      setMessage('Destination received from the map. Test your alert and confirm Start to arm it.');
    }
    void Linking.getInitialURL().then(openDestination).catch(()=>{});
    const listener=Linking.addEventListener('url',event=>void openDestination(event.url).catch(()=>{}));return()=>listener.remove();
  },[]);
  useEffect(()=>{
    async function emergencyResponse(response:Notifications.NotificationResponse|null){const id=response?.notification.request.content.data?.incidentId;if(response?.notification.request.content.data?.screen!=='sos'||typeof id!=='string')return;const s=await readEmergency();if(s.incidents.some(i=>i.id===id&&['countdown','activated'].includes(i.status)))setTab('help')}
    void Notifications.getLastNotificationResponseAsync().then(emergencyResponse).catch(()=>{});
    const sub=Notifications.addNotificationResponseReceivedListener(response=>void emergencyResponse(response).catch(()=>{}));return()=>sub.remove();
  },[]);
  async function action(run:()=>Promise<unknown>){if(working.current)return;working.current=true;setBusy(true);setMessage('');try{await run();await refresh()}catch(error){setMessage(error instanceof Error?error.message:String(error))}finally{working.current=false;setBusy(false)}
  }
  function chooseMode(next:JourneyMode){setMode(next)}
  async function testAlert(){setBusy(true);setMessage('');setTested(false);try{const diag=await testNotification();const summary=alarmTestSummary(diag);if(alarmTestBlocker(diag))throw Error(summary);setMessage(summary)}catch(e){setMessage(e instanceof Error?e.message:'Could not test the alert.');throw e}finally{setBusy(false)}}
  async function start(){
    if(!latitude.trim()||!longitude.trim())throw Error('Choose your destination on the map first.');
    if(!tested)throw Error('Test sound and vibration, then confirm you heard the test.');
    const consent=await new Promise<boolean>(resolve=>Alert.alert('Background location for destination alerts','Daari collects location data to enable destination alerts while the app is closed or not in use. Tracking starts only after you continue and stops when you end the journey. GPS fixes stay on this device unless you separately enable location sharing. Force-closing the app or system restrictions can stop alerts.',[{text:'Cancel',style:'cancel',onPress:()=>resolve(false)},{text:'Continue',onPress:()=>resolve(true)}],{cancelable:true,onDismiss:()=>resolve(false)}));
    if(!consent)return;
    const alarmLabel=label;
    await armAlarm({latitude:Number(latitude),longitude:Number(longitude)},Number(radius),alarmLabel,mode);
  }
  function choosePlace(place:Place){
    if(health.alarm){setMessage('End the current alarm before choosing another destination.');return}
    setTab('journey');setMode(journeyMode(place.travelMode));setLabel(place.originLabel&&place.label.startsWith(`${place.originLabel} → `)?place.label.slice(place.originLabel.length+3):place.label);setLatitude(String(place.destination.latitude));setLongitude(String(place.destination.longitude));setRadius(String(place.radiusMeters));setTested(false);setMessage('Stop selected. Test your sound, then start your alert.');
  }
  async function saveDestination(){
    if(!latitude.trim()||!longitude.trim())throw Error('Enter destination coordinates before saving.');
    await savePlace(label,{latitude:Number(latitude),longitude:Number(longitude)},Number(radius),mode);setMessage('Destination saved on this device.');
  }
  const alarm=health.alarm;
  const live=resolveLiveDistance(alarm,currentFix);
  const liveDistance=live?.distanceMeters??null;
  const approach=approachSummary(alarm,liveDistance,health);
  const selected=!!latitude.trim()&&!!longitude.trim()&&validPoint({latitude:Number(latitude),longitude:Number(longitude)});
  const skipReveal=shouldSkipLogoReveal({alarmTriggered:!!alarm?.triggeredAt,emergencyActive:urgentEmergency});
  const allowForegroundLocation=shouldStartForegroundLocation({showReveal,skipReveal,welcomeBlocking,contactBlocking,hasAlarm:!!alarm,urgentEmergency});
  useEffect(()=>{
    if(!alarm?.triggeredAt){stopAlertVibration();return}
    triggerAlertVibration(true);
    return ()=>stopAlertVibration();
  },[alarm?.triggeredAt]);
  useEffect(()=>{scrollTop()},[tab]);
  return <View style={[styles.root,showReveal&&!skipReveal&&{backgroundColor:'#0d261f'}]}>
    <StatusBar barStyle={showReveal&&!skipReveal?'light-content':'dark-content'}/>
    <SafeAreaView style={styles.safe}>
    <AccountWelcome allowed={!showReveal&&!skipReveal&&!alarm&&!urgentEmergency} onRefresh={()=>void refresh()} onBlockingChange={setWelcomeBlocking}/>
    <EmergencyContactSetup request={contactSetupRequest} allowed={!showReveal&&!skipReveal&&!welcomeBlocking&&!alarm&&!urgentEmergency} onBlockingChange={setContactBlocking}/>
    <UserGuide visible={guideOpen} onClose={()=>setGuideOpen(false)}/>
    {mapOpen&&<MapPicker travelMode={mode} currentFix={currentFix} initial={aiDraft?{...aiDraft.point,label:aiDraft.point.label}:latitude.trim()&&longitude.trim()&&validPoint({latitude:Number(latitude),longitude:Number(longitude)})?{latitude:Number(latitude),longitude:Number(longitude),label}:null} onClose={()=>{setMapOpen(false);setAiDraft(null)}} onChoose={point=>{if(aiDraft){setMode(aiDraft.mode);if(aiDraft.radiusMeters!==null)setRadius(String(aiDraft.radiusMeters));setAiDraft(null)}setLabel(point.label);setLatitude(String(point.latitude));setLongitude(String(point.longitude));setTested(false);setMessage('');setMapOpen(false)}}/>}
    <View style={styles.topbar}><Brand/><Pressable accessibilityRole="button" accessibilityLabel="Open account and settings" style={styles.secondary} onPress={()=>setTab('settings')}><Ionicons name="person-circle-outline" size={25} color="#183f35"/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="How to use Daari" style={styles.secondary} onPress={()=>setGuideOpen(true)}><Ionicons name="help-circle-outline" size={25} color="#183f35"/></Pressable></View>
    <EmergencyBanner onOpen={()=>setTab('help')}/>
    <ScrollView ref={scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
    {tab!=='journey'&&<Text accessibilityRole="header" style={styles.title}>{tab==='places'?'Saved stops & stations':tab==='history'?'Past journeys':tab==='help'?'Emergency help':'Your account & settings'}</Text>}
    {tab!=='journey'&&<Text style={styles.body}>{tab==='places'?'Choose a saved place, review your alert, then start.':tab==='history'?'Choose a past journey to set it up again.':tab==='help'?'Call for help or prepare a message for someone you trust.':'Sign in, manage your saved places and make Daari yours.'}</Text>}
    <View style={{display:tab==='help'?'flex':'none'}}><Emergency onSetupContact={()=>setContactSetupRequest(v=>v+1)}/></View>
    {tab==='settings'&&<><Text style={styles.body}>Daari {appInfo.expo.version} · build {Platform.OS==='android'?appInfo.expo.android.versionCode:appInfo.expo.ios.buildNumber}</Text><AlarmSoundCheck activeJourney={!!alarm}/><CloudSettings onRefresh={()=>void refresh()}/><Readiness/><PrivacyInfo/><Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>setGuideOpen(true)}><Text style={styles.secondaryText}>User guide · English / తెలుగు</Text></Pressable><Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>setTab('help')}><Text style={styles.secondaryText}>Emergency contacts & car/crash alerts</Text></Pressable></>}
    <View style={{display:tab==='journey'?'flex':'none'}}><CurrentLocation compact allowed={allowForegroundLocation} refreshRequest={locateRequest} onFix={fix=>{setCurrentFix(fix);void recordEmergencyFix(fix).catch(()=>{});if(health.alarm)void recordForegroundFix(fix).then(refresh).catch(()=>setMessage('Could not update the destination alert. Check location permissions.'))}}/></View>
    {tab==='journey'&&!alarm&&<LiveLocationMap fix={currentFix} pinned={selected?{latitude:Number(latitude),longitude:Number(longitude),label}:null} onLocate={()=>setLocateRequest(v=>v+1)} onOpenMap={()=>setMapOpen(true)} onUsePin={point=>{setLabel(point.label);setLatitude(String(point.latitude));setLongitude(String(point.longitude));setTested(false);setMessage('')}}/>}
    {tab==='journey'&&(alarm?<View style={[styles.card,sleepView&&styles.sleepCard]}>
      {sleepView&&<View style={styles.sleepHeroFrame}><Image accessible={false} source={require('./assets/brand/sleep-horizon.jpg')} resizeMode="cover" style={styles.sleepHeroArt}/><View style={sOverlay.sleepBadge}><Text style={sOverlay.sleepBadgeText}>NIGHT SLEEP GUARD · LOW GLARE</Text></View></View>}
      <View style={styles.statusRow}>
        <Text style={[styles.eyebrow,sleepView&&styles.sleepEyebrow]}>{journeyMode(alarm.travelMode)==='other'?'DESTINATION ALERT':`${journeyModes[journeyMode(alarm.travelMode)].title.toUpperCase()} JOURNEY`}</Text>
        <View style={styles.statusActions}>
          <Pressable accessibilityRole="switch" accessibilityState={{checked:sleepView}} style={[styles.sleepToggle,sleepView&&styles.sleepToggleOn]} onPress={()=>{tapSelection();setSleepView(!sleepView)}}>
            <Text style={[styles.sleepToggleText,sleepView&&styles.sleepToggleTextOn]}>{sleepView?'☀ Day view':'🌙 Sleep view'}</Text>
          </Pressable>
          <View style={[styles.statusPill,approach.tone==='live'&&styles.pillLive,approach.tone==='confirm'&&styles.pillConfirm,approach.tone==='alert'&&styles.pillAlert,approach.tone==='warn'&&styles.pillWarn]}>
            <Text style={styles.statusPillText}>{approach.badge}</Text>
          </View>
        </View>
      </View>
      <Text style={[styles.subtitle,sleepView&&styles.sleepTitle]}>{alarm.label}</Text>
      <Text style={[styles.heroDistance,sleepView&&styles.sleepDistance]}>{liveDistance===null?'Checking GPS…':liveDistance>=1000?`${(liveDistance/1000).toFixed(1)} km`:`${Math.round(liveDistance)} m`}</Text>
      <Text style={[styles.body,sleepView&&styles.sleepBody]}>{liveDistance===null?'Waiting for fresh accurate GPS':`${(isEmulator||currentFix?.mocked||alarm.locationMocked)?'From simulated GPS':'From you (straight line)'} · Alert within ${alarm.radiusMeters>=1000?`${alarm.radiusMeters/1000} km`:`${alarm.radiusMeters} m`}`}</Text>
      <View style={[styles.progressTrack,sleepView&&styles.sleepTrack]}><View style={[styles.progressFill,sleepView&&styles.sleepFill,{width:`${Math.round(approach.ratio*100)}%`},approach.tone==='alert'&&styles.progressAlert]}/></View>
      {alarm.locationMocked&&<Text style={[styles.warning,sleepView&&styles.sleepWarn]}>Test GPS location · not your real phone location</Text>}
      <Text style={[styles.body,sleepView&&styles.sleepBody,!health.healthy&&(sleepView?styles.sleepWarn:styles.warning)]} accessibilityLiveRegion="polite">{health.reason}</Text>
      {sleepView?<Text style={styles.sleepBody}>Keep your phone powered on & set a backup alarm. Tap Day view for map and sharing.</Text>:<>
      <LiveJourneyMap alarm={alarm} currentFix={currentFix} onLocate={()=>setLocateRequest(v=>v+1)}/>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:tripDetails}} style={styles.secondary} onPress={()=>setTripDetails(!tripDetails)}><Text style={styles.secondaryText}>{tripDetails?'Hide trip details':'Trip details & sharing'}</Text></Pressable>{tripDetails&&<><JourneySharing alarm={alarm}/><Text style={styles.body}>Distance to your stop (straight line): {liveDistance===null?'Unavailable':`${Math.round(liveDistance)} m (${live?.source==='background'?'recent background GPS':'live GPS'})`}{"\n"}Alert when within: {alarm.radiusMeters} m{"\n"}GPS accuracy: {alarm.lastAccuracy===null?'Unavailable':`±${Math.round(alarm.lastAccuracy)} m`}{"\n"}Location last updated: {alarm.lastFixAt?new Date(alarm.lastFixAt).toLocaleTimeString():"Unavailable"}</Text>
      <Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>void action(()=>Share.share({message:liveDistance===null?`I'm travelling to ${alarm.label}. Destination: https://www.google.com/maps?q=${alarm.destination.latitude},${alarm.destination.longitude}. Daari alert zone: ${alarm.radiusMeters} m. This is my planned destination, not live location.`:`I'm travelling to ${alarm.label} — currently ${liveDistance>=1000?`${(liveDistance/1000).toFixed(1)} km`:`${Math.round(liveDistance)} m`} away (straight line). Alert zone: ${alarm.radiusMeters>=1000?`${alarm.radiusMeters/1000} km`:`${alarm.radiusMeters} m`}. Stop pin: https://www.google.com/maps?q=${alarm.destination.latitude},${alarm.destination.longitude}`}))}><Text style={styles.secondaryText}>Share trip status</Text></Pressable>
      <Pressable accessibilityRole="link" style={styles.secondary} onPress={()=>void action(()=>Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${alarm.destination.latitude},${alarm.destination.longitude}`))}><Text style={styles.secondaryText}>Open directions in Maps</Text></Pressable></>}
      </>}
      <Pressable accessibilityRole="button" disabled={busy} style={({pressed})=>[styles.button,sleepView&&styles.sleepButton,pressed&&styles.pressed]} onPress={()=>{tapSuccess();void action(()=>endAlarm())}}><Text style={[styles.buttonText,sleepView&&styles.sleepButtonText]}>{alarm.triggeredAt?'Stop alert & end trip':'End my journey'}</Text></Pressable>
    </View>:<JourneySetup mode={mode} onMode={chooseMode} label={label} onLabel={setLabel} latitude={latitude} longitude={longitude} onLatitude={setLatitude} onLongitude={setLongitude} radius={radius} onRadius={setRadius} selected={selected} tested={tested} onTested={setTested} busy={busy} message={message} savedPlaces={library.places} onQuickPlace={choosePlace} onMap={()=>setMapOpen(true)} onTest={testAlert} onStart={()=>void action(start)} onSave={()=>void action(saveDestination)} onGuide={()=>setGuideOpen(true)} onStep={scrollTop}/>)}
    {tab==='journey'&&!alarm&&<AITripSetup disabled={busy} onConnect={()=>setTab('settings')} onReview={draft=>{setAiDraft(draft);setMapOpen(true)}}/>}
    {tab!=='journey'&&alarm&&<Pressable accessibilityRole="button" style={styles.button} onPress={()=>setTab('journey')}><Text style={styles.buttonText}>Active journey · {alarm.label}</Text></Pressable>}
    {tab==='places'&&<View style={styles.card}>
      <Text style={styles.subtitle}>Saved places</Text><Text style={styles.body}>Keep up to 50 destinations on this device.</Text>
      {library.places.length===0?<Text style={styles.body}>Your saved destinations will appear here.</Text>:library.places.map(place=><View key={place.id} style={styles.savedRow}>
        <Text style={styles.body}>{place.label} · {place.radiusMeters} m</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${place.label}`} disabled={busy} style={styles.secondary} onPress={()=>choosePlace(place)}><Text style={styles.secondaryText}>Choose destination</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${place.label}`} disabled={busy} style={styles.secondary} onPress={()=>void action(()=>removePlace(place.id))}><Text style={styles.secondaryText}>Remove</Text></Pressable>
      </View>)}
    </View>}
    {tab==='history'&&<View style={styles.card}>
      <Text style={styles.subtitle}>Recent journeys</Text><Text style={styles.body}>Last 50 ended journeys. “Notification requested” means the system accepted the request; it does not confirm display or sound.</Text>
      {library.journeys.length===0?<Text style={styles.body}>Your ended journeys will appear here.</Text>:library.journeys.map(journey=><View key={journey.id} style={styles.savedRow}>
        <Text style={styles.body}>{journey.label}{"\n"}{journey.outcome==='alert-delivered'?'Notification requested':'Ended before alert'} · {new Date(journey.endedAt).toLocaleString()}</Text>
        {!alarm&&<Pressable accessibilityRole="button" accessibilityLabel={`Replan ${journey.label}`} disabled={busy} style={styles.secondary} onPress={()=>choosePlace(journey)}><Text style={styles.secondaryText}>Plan again</Text></Pressable>}
      </View>)}
      {library.journeys.length>0&&<Pressable accessibilityRole="button" disabled={busy} style={styles.secondary} onPress={()=>Alert.alert('Clear journey history?','This removes ended journeys from this device.',[{text:'Cancel',style:'cancel'},{text:'Clear history',style:'destructive',onPress:()=>void action(clearHistory)}])}><Text style={styles.secondaryText}>Clear history</Text></Pressable>}
    </View>
    }
    {!!message&&(tab!=='journey'||!!alarm)&&<Text style={styles.warning} accessibilityLiveRegion="assertive">{message}</Text>}
    {tab==='settings'&&<Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>void Linking.openSettings().catch(()=>setMessage('Open Daari permissions from your phone settings.'))}><Text style={styles.secondaryText}>Open device settings</Text></Pressable>}
    {tab==='settings'&&<Text style={styles.footer}>Force-closing, restarting, or battery restrictions can interrupt background alerts. Keep a backup alarm until tested on your phone.</Text>}
    <SupportCenter onGuide={()=>setGuideOpen(true)} onEmergency={()=>setTab('help')}/>
  </ScrollView><View style={styles.tabbar}>{([['journey','compass','compass-outline','Journey'],['places','bookmark','bookmark-outline','Saved'],['history','time','time-outline','History'],['settings','options','options-outline','Settings'],['help','medkit','medkit-outline','SOS']] as const).map(([key,activeIcon,idleIcon,title])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:tab===key}} onPress={()=>{tapSelection();setTab(key)}} style={[styles.tab,tab===key&&styles.tabActive]}><Ionicons name={tab===key?activeIcon:idleIcon} size={21} color={key==='help'&&tab!==key?'#9c302b':'#183f35'}/><Text style={[styles.tabLabel,key==='help'&&tab!==key&&styles.tabLabelSos]}>{title}</Text></Pressable>)}</View></SafeAreaView>
    <LogoReveal visible={showReveal} skip={skipReveal} onDone={()=>setShowReveal(false)}/>
  </View>;
}
const sOverlay=StyleSheet.create({sleepBadge:{position:'absolute',left:10,bottom:10,paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:'#0a1d18cc',borderWidth:1,borderColor:'#2c5d4e'},sleepBadgeText:{fontSize:10,fontWeight:'700',letterSpacing:1.1,color:'#ddf5a1'}});
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#f3f6f1'},topbar:{paddingHorizontal:20,paddingVertical:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},tag:{fontSize:9,fontWeight:'700',color:'#507168',letterSpacing:1},tabbar:{flexDirection:'row',padding:10,gap:6,borderTopWidth:1,borderColor:'#dce6df',backgroundColor:'#ffffff'},tab:{flex:1,alignItems:'center',paddingVertical:9,gap:4,borderRadius:18},tabActive:{backgroundColor:'#ddf5a1'},tabLabel:{fontSize:11,fontWeight:'700',color:'#183f35'},tabLabelSos:{color:'#9c302b'},savedRow:{gap:10,paddingVertical:12,borderTopWidth:1,borderTopColor:'#dfe5d6'},safe:{flex:1,backgroundColor:'#f3f6f1'},container:{padding:24,gap:16,paddingBottom:50},brand:{fontSize:38,fontWeight:'800',color:'#234e43'},eyebrow:{fontSize:10,fontWeight:'700',letterSpacing:1.5,color:'#687e57'},statusRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},statusActions:{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'},sleepHeroFrame:{height:118,borderRadius:16,overflow:'hidden',backgroundColor:'#0a1d18',borderWidth:1,borderColor:'#244b40'},sleepHeroArt:{width:'100%',height:'100%'},sleepToggle:{paddingHorizontal:10,paddingVertical:5,borderRadius:999,borderWidth:1,borderColor:'#cfdbc4',backgroundColor:'#fafbf7'},sleepToggleOn:{backgroundColor:'#204a3e',borderColor:'#4c7a69'},sleepToggleText:{fontSize:11,fontWeight:'700',color:'#183f35'},sleepToggleTextOn:{color:'#ddf5a1'},statusPill:{paddingHorizontal:10,paddingVertical:5,borderRadius:999,backgroundColor:'#eef3eb'},pillLive:{backgroundColor:'#ddf5a1'},pillConfirm:{backgroundColor:'#f3eddb'},pillAlert:{backgroundColor:'#fbe5df'},pillWarn:{backgroundColor:'#fbe5df'},statusPillText:{fontSize:11,fontWeight:'700',color:'#183f35'},heroDistance:{fontSize:36,lineHeight:42,fontWeight:'800',color:'#183f35'},progressTrack:{height:8,borderRadius:999,backgroundColor:'#e4ebe2',overflow:'hidden'},progressFill:{height:8,borderRadius:999,backgroundColor:'#234e43'},progressAlert:{backgroundColor:'#aa342e'},sleepCard:{backgroundColor:'#0f2922',borderColor:'#244b40'},sleepEyebrow:{color:'#9ec2b0'},sleepTitle:{color:'#ffffff'},sleepDistance:{color:'#ddf5a1'},sleepBody:{color:'#c8ddd0'},sleepWarn:{color:'#f7b8ad',fontSize:14,lineHeight:22},sleepTrack:{backgroundColor:'#244b40'},sleepFill:{backgroundColor:'#ddf5a1'},sleepButton:{backgroundColor:'#ddf5a1'},sleepButtonText:{color:'#183f35'},title:{fontSize:28,lineHeight:36,fontWeight:'700',color:'#263c35'},subtitle:{fontSize:22,fontWeight:'700',color:'#263c35'},body:{fontSize:16,lineHeight:25,color:'#526349'},notice:{padding:16,borderRadius:12,backgroundColor:'#f3eddb'},card:{gap:14,padding:20,borderWidth:1,borderColor:'#dfe5d6',borderRadius:26,backgroundColor:'#fff'},label:{fontSize:10,letterSpacing:1,color:'#67775c'},input:{borderWidth:1,borderColor:'#dfe5d6',borderRadius:14,padding:16,fontSize:16,color:'#263c35',backgroundColor:'#fafbf7'},button:{padding:16,borderRadius:16,backgroundColor:'#183f35',alignItems:'center',minHeight:48},buttonText:{color:'#fff',fontWeight:'700',fontSize:15},secondary:{padding:14,borderRadius:9,borderWidth:1,borderColor:'#cfdbc4',alignItems:'center',minHeight:48},secondaryText:{color:'#234e43',fontWeight:'600'},check:{paddingVertical:10},warning:{color:'#973f29',fontSize:14,lineHeight:22},footer:{color:'#6a765f',fontSize:12,lineHeight:20},disabled:{opacity:.6},pressed:{transform:[{scale:0.97}]}});
