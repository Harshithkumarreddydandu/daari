import React,{useState} from 'react';
import {Linking,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
const androidGuide='https://support.google.com/android/answer/9319337';
const appleGuide='https://support.apple.com/en-in/guide/iphone/iph3c99374c/ios';
const mapsGuide='https://support.google.com/maps/answer/15437054';
export function SystemEmergencyHelp(){
 const [open,setOpen]=useState(false),[status,setStatus]=useState('');
 async function link(url:string){try{await Linking.openURL(url)}catch{setStatus('Could not open this page. Open your phone settings or Google Maps manually.')}}
 return <View style={s.card}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={s.button} onPress={()=>setOpen(!open)}><Text style={s.title}>Power-button SOS & live sharing {open?'−':'+'}</Text></Pressable>
  {open&&<>
   <Text style={s.heading}>Set up your phone’s Emergency SOS</Text>
   <Text style={s.body}>{Platform.OS==='ios'?'In India, Apple documents three quick Side-button presses. Other regions may use five presses or Side + Volume. Review Settings → Emergency SOS and your Medical ID emergency contacts for your phone.':'On supported Android phones, open Settings → Safety & emergency → Emergency SOS. Google documents five or more Power-button presses; manufacturer options can differ. Configure the actions and emergency contacts there.'}</Text>
   <Text style={s.body}>This starts your phone’s built-in emergency service. Phone emergency contacts and Daari trusted contacts are configured separately. Review the official instructions without making emergency test calls.</Text>
   {Platform.OS==='android'&&<Pressable accessibilityRole="button" style={s.button} onPress={()=>void IntentLauncher.startActivityAsync('android.settings.SETTINGS').catch(()=>setStatus('Open Settings → Safety & emergency on your phone.'))}><Text style={s.link}>Open phone settings</Text></Pressable>}
   <Pressable accessibilityRole="link" style={s.button} onPress={()=>void link(Platform.OS==='ios'?appleGuide:androidGuide)}><Text style={s.link}>Official phone SOS instructions ↗</Text></Pressable>
   <Text style={s.heading}>Share a moving location with someone</Text>
   <Text style={s.body}>In Google Maps, open your profile → Location sharing → New share. Choose a trusted person and duration, then confirm sharing there. Your phone needs internet and appropriate location permissions. Daari does not switch this on automatically.</Text>
   <Text style={s.body}>Daari updates GPS on this phone during an active SOS with permission. An SMS map pin is a timestamped snapshot; it will not move on the recipient’s phone.</Text>
   <Pressable accessibilityRole="link" style={s.button} onPress={()=>void link('https://www.google.com/maps/')}><Text style={s.link}>Open Google Maps to set up sharing ↗</Text></Pressable>
   <Pressable accessibilityRole="link" style={s.button} onPress={()=>void link(mapsGuide)}><Text style={s.link}>Google Maps live-sharing instructions ↗</Text></Pressable>
   {!!status&&<Text accessibilityRole="alert" style={s.body}>{status}</Text>}
  </>}
 </View>;
}
const s=StyleSheet.create({card:{padding:14,gap:10,borderWidth:1,borderColor:'#d9dfd1',borderRadius:16,backgroundColor:'#f3f6f1'},title:{fontSize:17,fontWeight:'700',color:'#183f35'},heading:{fontSize:16,fontWeight:'700',color:'#183f35',marginTop:6},body:{fontSize:14,lineHeight:22,color:'#40594c'},button:{minHeight:48,paddingVertical:10,justifyContent:'center'},link:{fontSize:14,fontWeight:'700',color:'#183f35'}});
