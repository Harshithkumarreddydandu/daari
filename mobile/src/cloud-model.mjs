import {validPlace} from './library-model.mjs';
/** Store only saved destination fields, never arbitrary profile or motion data. */
export function cloudPlaces(value){
 if(!Array.isArray(value)||value.length>50||!value.every(p=>validPlace(p)&&p.id.length<=200)||new Set(value.map(p=>p.id)).size!==value.length)throw Error('Provide up to 50 unique, valid saved destinations.');
 return value.map(p=>({id:p.id,label:p.label,destination:{latitude:p.destination.latitude,longitude:p.destination.longitude},radiusMeters:p.radiusMeters,travelMode:p.travelMode||'other',...(p.origin?{origin:{latitude:p.origin.latitude,longitude:p.origin.longitude},originLabel:p.originLabel}:{})}));
}
export function validTripIntent(value){
 return !!value&&typeof value==='object'&&Array.isArray(value.queries)&&value.queries.length<=3&&value.queries.every(q=>typeof q==='string'&&q.trim().length>=2&&q.length<=120)&&['bus','train','other'].includes(value.mode)&&(value.radiusMeters===null||(Number.isFinite(value.radiusMeters)&&value.radiusMeters>=500&&value.radiusMeters<=100000))&&typeof value.clarification==='string'&&value.clarification.length<=240;
}
function formatUpdated(updatedAt){
 if(updatedAt===null||updatedAt===undefined||updatedAt==='')return '';
 const date=new Date(updatedAt);
 return Number.isFinite(date.getTime())?date.toLocaleString():'';
}
/**
 * Build an honest read-only cloud library summary for cross-device sign-in.
 * @param {{checking?:boolean,errorStatus?:number|null,localCount?:number,backup?:{places?:unknown[],updatedAt?:number|string|null}|null}} input
 * @returns {{tone:'loading'|'ready'|'empty'|'warning'|'muted',title:string,detail:string}}
 */
export function cloudBackupBannerState(input){
 if(input?.checking){
  return {tone:'loading',title:'Checking cloud backup…',detail:'Looking for destinations backed up with this account.'};
 }
 if(input?.errorStatus!==undefined&&input?.errorStatus!==null){
  if(input.errorStatus===503){
   return {tone:'warning',title:'Cloud server awaiting setup',detail:'Account sign-in works across phones, while cloud backup/restore needs the server key on Render. Local stops and alarms still work offline.'};
  }
  return {tone:'muted',title:'Cloud backup unavailable right now',detail:'Check your connection to inspect or restore cloud destinations. Your local destinations stay available offline.'};
 }
 const cloudCount=Array.isArray(input?.backup?.places)?input.backup.places.length:0;
 const local=Math.max(0,Number.isFinite(input?.localCount)?Math.floor(/** @type {number} */(input.localCount)):0);
 const plural=(/** @type {number} */n)=>n===1?'destination':'destinations';
 if(cloudCount>0){
  const updated=formatUpdated(input?.backup?.updatedAt);
  return {
   tone:'ready',
   title:`Cloud backup ready: ${cloudCount} saved ${plural(cloudCount)}`,
   detail:`${updated?`Last backed up ${updated}. `:''}This phone currently has ${local} ${plural(local)}. Tap Restore on this device below to bring your cloud destinations here.`,
  };
 }
 if(local>0){
  return {
   tone:'empty',
   title:'No cloud backup saved yet',
   detail:`You have ${local} saved ${plural(local)} on this phone. Tap Back up saved places to store them for login on another phone.`,
  };
 }
 return {
  tone:'empty',
  title:'Cloud library connected',
  detail:'Save destinations on any phone with this account, then back them up to access them across devices.',
 };
}
