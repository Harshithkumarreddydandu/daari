import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {emergencyParse,emergencyContacts} from './emergency-model.mjs';
const KEY='daari-emergency-secure-v2';
type State=ReturnType<typeof emergencyParse>;
let queue:Promise<unknown>=Promise.resolve();
export async function readEmergency(retry=0):Promise<State>{
 const manifest=await SecureStore.getItemAsync(KEY);
 if(manifest){const {version,count}=JSON.parse(manifest);if(!/^[a-f\d-]{36}$/.test(version)||!Number.isInteger(count)||count<1||count>100)throw Error('Emergency storage is damaged.');const chunks=await Promise.all(Array.from({length:count},(_,i)=>SecureStore.getItemAsync(`${KEY}-${version}-${i}`)));if(chunks.some(c=>c===null)){if(retry<2&&(await SecureStore.getItemAsync(KEY))!==manifest)return readEmergency(retry+1);throw Error('Emergency storage is incomplete.')}return emergencyParse(chunks.join(''))}
 const state=emergencyParse(null);const old=await AsyncStorage.getItem('daari-emergency-contact-v1');if(old){try{const c=JSON.parse(old);state.contacts=emergencyContacts([{...c,id:Crypto.randomUUID(),primary:true}])}catch{/* Invalid legacy contact is not imported. */}}
 return state;
}
async function writeEmergency(state:State){
 const old=await SecureStore.getItemAsync(KEY),version=Crypto.randomUUID(),raw=JSON.stringify(state),chunks=raw.match(/[\s\S]{1,500}/g)||[''];
 await Promise.all(chunks.map((value,i)=>SecureStore.setItemAsync(`${KEY}-${version}-${i}`,value)));
 await SecureStore.setItemAsync(KEY,JSON.stringify({version,count:chunks.length}));
 await AsyncStorage.removeItem('daari-emergency-contact-v1');
 if(old){const m=JSON.parse(old);await Promise.all(Array.from({length:m.count},(_,i)=>SecureStore.deleteItemAsync(`${KEY}-${m.version}-${i}`))).catch(()=>{})}
 return state;
}
export function updateEmergency(change:(state:State)=>State):Promise<State>{const next=queue.then(async()=>writeEmergency(change(await readEmergency())));queue=next.catch(()=>{});return next}
