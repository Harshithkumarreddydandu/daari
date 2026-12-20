import {validPoint,distanceMeters} from './alarm-engine.mjs';
import {emergencyText} from './emergency-model.mjs';
export function directoryPhone(raw){const phone=String(raw||'').split(';')[0].replace(/[\s()-]/g,'');return /^\+?\d{7,15}$/.test(phone)?phone:null}
/** @typedef {{id:string,type:'hospital'|'police'|'ambulance',name:string,latitude:number,longitude:number,distanceMeters:number,phone:string|null,mapsUrl:string,source:string}} NearbyPlace */
/** @returns {NearbyPlace[]} */
export function nearbyEmergencyResults(data,origin,source='OpenStreetMap'){
 if(!validPoint(origin))return [];
 return (Array.isArray(data?.elements)?data.elements:[]).flatMap(item=>{
  const tags=item.tags||{},point={latitude:item.lat??item.center?.lat,longitude:item.lon??item.center?.lon};
  const type=tags.amenity==='police'?'police':tags.emergency==='ambulance_station'?'ambulance':tags.amenity==='hospital'||tags.healthcare==='hospital'?'hospital':null;
  if(!type||!validPoint(point))return [];
  const distance=distanceMeters(origin,point);if(distance>10000)return [];
  return [{id:`${item.type}-${item.id}`,type,name:String(tags['name:en']||tags.name||`Mapped ${type}`),...point,distanceMeters:distance,phone:directoryPhone(tags['contact:phone']||tags.phone),mapsUrl:`https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}`,source}];
 }).sort((a,b)=>a.distanceMeters-b.distanceMeters).slice(0,40);
}
/**
 * Return the closest valid listing for each emergency category without inventing entries.
 * @param {NearbyPlace[]} results
 * @returns {{hospital: NearbyPlace|null, police: NearbyPlace|null, ambulance: NearbyPlace|null}}
 */
export function closestByEmergencyType(results){
 const list=Array.isArray(results)?results:[];
 const pick=/** @param {'hospital'|'police'|'ambulance'} type */type=>list.reduce((best,item)=>item?.type===type&&Number.isFinite(item.distanceMeters)&&item.distanceMeters>=0&&(!best||item.distanceMeters<best.distanceMeters)?item:best,/** @type {NearbyPlace|null} */(null));
 return {hospital:pick('hospital'),police:pick('police'),ambulance:pick('ambulance')};
}
const INCIDENT_HEADLINES={accident:'Accident SOS active','possible-accident':'Possible-accident SOS active',medical:'Medical SOS active',unsafe:'Safety SOS active',manual:'SOS active'};
/**
 * Build an explicit, consent-gated call readout so a user or bystander can relay accurate location and medical facts.
 * @param {import('./emergency-model.mjs').EmergencyIncident|null|undefined} incident
 * @param {import('./emergency-model.mjs').EmergencyProfile|null|undefined} profile
 * @param {number} [now]
 * @param {'en'|'te'|string} [language]
 */
export function responderCallCard(incident,profile,now=Date.now(),language='en'){
 if(!incident||!['countdown','activated'].includes(incident.status))return null;
 const safeProfile=profile||{name:'',bloodGroup:'',allergies:'',notes:'',shareLocation:false,shareMedical:false,autoCallPrimary:false};
 const headline=INCIDENT_HEADLINES[/** @type {keyof typeof INCIDENT_HEADLINES} */(incident.type)]||'SOS active';
 const p=safeProfile.shareLocation?incident.location:null;
 let locationText='Location sharing is off or GPS fix is not available yet.';
 /** @type {string|null} */let mapsUrl=null;
 if(p&&validPoint(p)&&Number.isFinite(p.timestamp)&&p.timestamp>0&&Number.isFinite(now)&&p.timestamp<=now+5000){
  const stale=now-p.timestamp>120000;
  const accuracy=Number.isFinite(p.accuracy)&&p.accuracy>=0?`±${Math.round(p.accuracy)} m`:'accuracy unknown';
  locationText=`GPS: ${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)} (${accuracy})${stale?' · last known (>2 min old)':''}`;
  mapsUrl=`https://www.google.com/maps?q=${p.latitude},${p.longitude}`;
 }
 const medicalParts=[];
 if(safeProfile.shareMedical){
  if(safeProfile.name)medicalParts.push(`Name: ${safeProfile.name}`);
  if(safeProfile.bloodGroup)medicalParts.push(`Blood: ${safeProfile.bloodGroup}`);
  if(safeProfile.allergies)medicalParts.push(`Allergies: ${safeProfile.allergies}`);
  if(safeProfile.notes)medicalParts.push(`Notes: ${safeProfile.notes}`);
 }
 return {headline,locationText,mapsUrl,medicalText:medicalParts.length?`User-provided: ${medicalParts.join(' · ')}`:null,shareText:emergencyText(incident,safeProfile,now,language)};
}
