import {cloudPlaces} from './cloud-model.mjs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {parseLibrary,validPlace,validJourney} from './library-model.mjs';
import type {Place,Journey} from './library-model.mjs';
import type {Alarm,Point} from './alarm-engine.mjs';
const KEY='daari-native-library-v1';
let pending:Promise<unknown>=Promise.resolve();
export async function readLibrary(){return parseLibrary(await AsyncStorage.getItem(KEY))}
function update(change:(library:Awaited<ReturnType<typeof readLibrary>>)=>void){
  const next=pending.then(async()=>{const library=await readLibrary();change(library);await AsyncStorage.setItem(KEY,JSON.stringify({version:1,...library}));return library});
  pending=next.catch(()=>{});return next;
}
export function savePlace(label:string,destination:Point,radiusMeters:number,travelMode:'bus'|'train'|'other'='bus',origin?:Point,originLabel?:string){
  const place:Place={...(origin?{origin,originLabel}:{}),travelMode,id:`${destination.latitude},${destination.longitude}`,label:label.trim().slice(0,120)||'Your destination',destination,radiusMeters};
  if(!validPlace(place))throw Error('Enter valid coordinates and a radius between 0.5 and 100 km before saving.');
  return update(library=>{library.places=[place,...library.places.filter(p=>p.id!==place.id)].slice(0,50)})
}
export function removePlace(id:string){return update(library=>{library.places=library.places.filter(p=>p.id!==id)})}
export function clearHistory(){return update(library=>{library.journeys=[]})}
export function archiveJourney(alarm:Alarm){
  const journey:Journey={...(alarm.origin?{origin:alarm.origin,originLabel:alarm.originLabel}:{}),travelMode:alarm.travelMode,id:alarm.id,label:alarm.label,destination:alarm.destination,radiusMeters:alarm.radiusMeters,startedAt:alarm.armedAt,endedAt:Date.now(),outcome:alarm.notified?'alert-delivered':'ended-before-alert'};
  if(!validJourney(journey))throw Error('Could not save the journey history.');
  return update(library=>{library.journeys=[journey,...library.journeys.filter(j=>j.id!==journey.id)].slice(0,50)})
}

export function restoreCloudPlaces(value:unknown){
  const places=cloudPlaces(value);
  return update(library=>{const ids=new Set(places.map(p=>p.id));library.places=[...places,...library.places.filter(p=>!ids.has(p.id))].slice(0,50)})
}
