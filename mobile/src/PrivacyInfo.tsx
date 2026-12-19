import {managedAuthEnabled} from './managed-auth';
import React,{useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
export function PrivacyInfo(){
 const [open,setOpen]=useState(false),[error,setError]=useState('');
 const privacy=process.env.EXPO_PUBLIC_DAARI_PRIVACY_URL,support=process.env.EXPO_PUBLIC_DAARI_SUPPORT_URL;
 const link=(label:string,url:string)=><Pressable accessibilityRole="link" style={s.button} onPress={()=>{setError('');void Linking.openURL(url).catch(()=>setError('Could not open this page. Check your connection and try again.'))}}><Text style={s.link}>{label} ↗</Text></Pressable>;
 return <View style={s.card}><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={s.button} onPress={()=>setOpen(!open)}><Text style={s.title}>Privacy & data {open?'−':'+'}</Text></Pressable>{open&&<>
 <Text style={s.body}>• Alarms, saved stops, history & contacts stay on this phone unless you back up places to your account.</Text>
 <Text style={s.body}>• Live GPS is used only during an active journey or SOS. Online maps, search, and AI only receive the area or text you submit.</Text>
 <Text style={s.body}>{managedAuthEnabled?'• Sign-in & backups use Supabase Auth/Postgres (not end-to-end encrypted). Deleting your account removes cloud data, not previously sent messages.':'• Cloud backups are optional and off until signed in.'}</Text>
 {privacy?link('Privacy policy',privacy):<Text style={s.body}>Privacy policy URL not configured in this build.</Text>}
 {support&&link('Support page',support)}
 {!!error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
 </>}</View>
}
const s=StyleSheet.create({card:{padding:14,gap:12,borderRadius:20,backgroundColor:'#f3f6f1'},title:{fontSize:18,fontWeight:'700',color:'#183f35'},body:{fontSize:14,lineHeight:22,color:'#40594c'},button:{minHeight:48,justifyContent:'center',paddingVertical:8},link:{color:'#183f35',fontSize:16,fontWeight:'600'}});
