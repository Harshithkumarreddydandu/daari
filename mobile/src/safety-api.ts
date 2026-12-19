import * as SecureStore from 'expo-secure-store';
import {serverOrigin} from './server-origin.mjs';
const ORIGIN_KEY='daari-safety-origin-v1';
export let safetyOrigin=process.env.EXPO_PUBLIC_DAARI_API_URL||'';
const KEY='daari-safety-access-v1';
export async function loadSafetyOrigin(){
 const saved=await SecureStore.getItemAsync(ORIGIN_KEY);
 safetyOrigin=serverOrigin(saved??process.env.EXPO_PUBLIC_DAARI_API_URL??'');
 return safetyOrigin;
}
export async function configureSafetyOrigin(value:string){
 const origin=serverOrigin(value),previous=await loadSafetyOrigin();
 if(origin!==previous){
  if(await SecureStore.getItemAsync(KEY))throw Error('Delete the current backend account before changing servers. This protects your access token.');
  if(await SecureStore.getItemAsync('daari-journey-share-v1'))throw Error('Revoke the saved live-sharing link before changing servers.');
 }
 await SecureStore.setItemAsync(ORIGIN_KEY,origin);safetyOrigin=origin;return origin;
}
export async function safetyApi(route:string,body?:unknown,method=body===undefined?'GET':'POST',access?:string){
 const BASE=await loadSafetyOrigin();
 if(!BASE.startsWith('https://'))throw Error('Safety backend: Not connected. Configure an HTTPS API URL.');
 const token=access??await SecureStore.getItemAsync(KEY),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{const r=await fetch(BASE+route,{method,signal:controller.signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Safety request unavailable.'),{status:r.status});return d}finally{clearTimeout(timer)}
}
export async function enrollSafety(enrollmentCode:string){
 if(await SecureStore.getItemAsync(KEY)){
  let connected=false;
  try{await safetyApi('/api/safety/account');connected=true}catch(error){if((error as {status?:number}).status!==401)throw error}
  if(connected)throw Error('This device is already connected. Delete its cloud account before replacing the session.');
 }
 const d=await safetyApi('/api/safety/sessions',{enrollmentCode});await SecureStore.setItemAsync(KEY,d.token);return d;
}
export async function deleteSafety(){await safetyApi('/api/safety/account',undefined,'DELETE');await SecureStore.deleteItemAsync(KEY)}
export async function escalatePossibleAccident(incident:{id:string,type:string,location:unknown},sharing:{location:boolean,medical:boolean}){return safetyApi('/api/safety/incidents',{...incident,automatic:true,sharing})}
