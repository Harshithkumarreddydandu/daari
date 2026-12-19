import {managedAuthEnabled} from './managed-auth';
import React,{useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
export function PrivacyInfo(){
 const [open,setOpen]=useState(false),[error,setError]=useState('');
 const privacy=process.env.EXPO_PUBLIC_DAARI_PRIVACY_URL,support=process.env.EXPO_PUBLIC_DAARI_SUPPORT_URL;
 const link=(label:string,url:string)=><Pressable accessibilityRole="link" style={s.button} onPress={()=>{setError('');void Linking.openURL(url).catch(()=>setError('Could not open this page. Check your connection and try again.'))}}><Text style={s.link}>{label} ↗</Text></Pressable>;
 return <View style={s.card}><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={s.button} onPress={()=>setOpen(!open)}><Text style={s.title}>Privacy & your data {open?'−':'+'}</Text></Pressable>{open&&<>
 <Text style={s.body}>Your destination alerts, saved places and journey history are stored on this phone. GPS is used during an active journey or separately enabled SOS. You can end tracking, remove saved places, clear history and delete emergency contacts in the app.</Text>
 <Text style={s.body}>Online maps, place search and nearby directories send map areas or search terms to their configured providers. Opening directions, calls, SMS and sharing hands off to another app.</Text>
 <Text style={s.body}>AI trip setup sends only the text you submit to your Daari server and OpenAI, with your agreement. Do not include medical details or contact information. Daari does not save your AI request text. The provider may retain data under its own policies.</Text>
 <Text style={s.body}>{managedAuthEnabled?'Email/password and enabled phone/Apple sign-in use Supabase Auth. Passwords go directly to the provider over HTTPS and are not saved by Daari. Phone sign-in sends your number to Supabase and its SMS provider. Apple may provide a private relay email. Cloud backup sends saved destination labels, coordinates and alert settings to our Supabase database, protected by per-user access policies. Refresh credentials are saved in this phone’s secure storage. You can restore places on another phone with the same account. Delete your account in Settings to remove its cloud destinations and sign-in identity. Provider backups may retain deleted records under the published retention policy. This is not end-to-end encryption.':'Cloud backup is optional and sends saved destination labels, coordinates and alert settings to your server. Cloud records are encrypted at rest; the server can decrypt them. This is not end-to-end encryption. Private device accounts expire after 30 days. Delete the private cloud account to remove its backup and connected emergency records.'}</Text>
 <Text style={s.body}>Cloud SOS, contact uploads and live sharing have separate opt-ins. Revoking a live link or deleting an account cannot recall messages already delivered through other services.</Text>
 {privacy?link('Full privacy policy',privacy):<Text style={s.body}>A published privacy policy is required before store release. This development build has no policy URL configured.</Text>}
 {support&&link('Support',support)}
 {!!error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
 </>}</View>
}
const s=StyleSheet.create({card:{padding:14,gap:12,borderRadius:20,backgroundColor:'#f3f6f1'},title:{fontSize:18,fontWeight:'700',color:'#183f35'},body:{fontSize:14,lineHeight:22,color:'#40594c'},button:{minHeight:48,justifyContent:'center',paddingVertical:8},link:{color:'#183f35',fontSize:16,fontWeight:'600'}});
