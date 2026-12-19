import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import {safetyApi,safetyOrigin} from './safety-api';
import {emergencyLocation} from './emergency-model.mjs';
const KEY='daari-journey-share-v1';
export type ShareTicket={id:string,token:string,expiresAt:number,alarmId:string,lastUpdate:number,reminderId?:string};
export async function readJourneyShare():Promise<ShareTicket|null>{const raw=await SecureStore.getItemAsync(KEY);if(!raw)return null;const d=JSON.parse(raw);if(typeof d.id!=='string'||!/^[a-f0-9]{64}$/.test(d.token)||!Number.isFinite(d.expiresAt))throw Error('Saved share reference is invalid.');return d}
export async function startJourneyShare(alarm:{id:string,label:string},minutes:number,checkInMinutes:number){
 if(await readJourneyShare())throw Error('Revoke the previous journey share first.');
 const d=await safetyApi('/api/safety/shares',{journeyId:Crypto.randomUUID(),label:alarm.label,minutes,checkInMinutes,consent:true});
 const ticket:ShareTicket={...d,alarmId:alarm.id,lastUpdate:0};await SecureStore.setItemAsync(KEY,JSON.stringify(ticket));
 if(checkInMinutes>0){try{ticket.reminderId=await Notifications.scheduleNotificationAsync({content:{title:'Daari journey check-in',body:'Check in with your trusted contact or revoke sharing when your journey ends.',sound:'default'},trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:checkInMinutes*60}});await SecureStore.setItemAsync(KEY,JSON.stringify(ticket))}catch{/* Sharing remains available even if reminders are denied. */}}
 return ticket;
}
let pending=Promise.resolve();
export function publishJourneyLocation(alarmId:string,fix:unknown){const next=pending.then(async()=>{const ticket=await readJourneyShare();if(!ticket||ticket.alarmId!==alarmId||ticket.expiresAt<=Date.now()||Date.now()-ticket.lastUpdate<30000)return;const location=emergencyLocation(fix);if(!location)return;await safetyApi('/api/safety/shares/'+ticket.id,{location,consent:true},'PUT');await SecureStore.setItemAsync(KEY,JSON.stringify({...ticket,lastUpdate:Date.now()}));});pending=next.catch(()=>{});return next}
export function revokeJourneyShare(alarmId?:string){const next=pending.then(async()=>{const ticket=await readJourneyShare();if(!ticket||alarmId&&ticket.alarmId!==alarmId)return;
 // Disable local publishing before attempting network revocation. Keep reference on failure.
 await SecureStore.setItemAsync(KEY,JSON.stringify({...ticket,alarmId:'revoked'}));
 if(ticket.reminderId)await Notifications.cancelScheduledNotificationAsync(ticket.reminderId).catch(()=>{});
 if(ticket.expiresAt>Date.now())await safetyApi('/api/safety/shares/'+ticket.id,undefined,'DELETE');await SecureStore.deleteItemAsync(KEY);
 });pending=next.catch(()=>{});return next}
export const journeyShareUrl=(ticket:ShareTicket)=>`${safetyOrigin}/share.html#${ticket.token}`;
