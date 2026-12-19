import {validAlertDistance} from './alert-distance.mjs';
/** @typedef {{latitude:number,longitude:number}} Point */
/** @typedef {{coords:Point & {accuracy:number|null},timestamp:number,mocked?:boolean}} Fix */
/** @typedef {{id:string,label:string,destination:Point,radiusMeters:number,armedAt:number,lastTimestamp:number,lastFixAt:number|null,lastDistance:number|null,lastAccuracy:number|null,insideSince:number|null,insideCount:number,triggeredAt:number|null,notified:boolean,health:string,origin?:Point,originLabel?:string,locationMocked?:boolean,error?:string,travelMode?:'bus'|'train'|'other',prepRadiusMeters?:number,prepTriggeredAt?:number|null,prepNotified?:boolean,prepInsideSince?:number|null,prepInsideCount?:number}} Alarm */
/** @param {Point} a @param {Point} b */
export function distanceMeters(a,b){
  const rad=Math.PI/180,dlat=(b.latitude-a.latitude)*rad,dlng=(b.longitude-a.longitude)*rad;
  const h=Math.sin(dlat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dlng/2)**2;
  return 6371008.8*2*Math.atan2(Math.sqrt(Math.min(1,h)),Math.sqrt(Math.max(0,1-h)));
}
/** @param {unknown} point @returns {point is Point} */
export function validPoint(point){const p=/** @type {Point} */(point);return !!p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180}
/** @param {Point} destination @param {number} radiusMeters @param {string} label @param {number} now @param {'bus'|'train'|'other'} travelMode @returns {Alarm} */
export function createAlarm(destination,radiusMeters,label,now=Date.now(),travelMode='bus'){
  if(!validPoint(destination)||!validAlertDistance(radiusMeters))throw Error('Choose valid coordinates and an alert radius between 0.5 and 100 km.');
  if(!['bus','train','other'].includes(travelMode))throw Error('Choose Bus, Train or Other.');
  return {travelMode,id:String(now),label:label.trim().slice(0,120)||'Your destination',destination,radiusMeters,armedAt:now,lastTimestamp:0,lastFixAt:null,lastDistance:null,lastAccuracy:null,insideSince:null,insideCount:0,triggeredAt:null,notified:false,health:'waiting'};
}
/** @param {Alarm} alarm @param {Fix} fix @param {number} now @param {'bus'|'train'|'other'} travelMode @returns {Alarm} */
export function evaluateFix(alarm,fix,now=Date.now()){
  if(alarm.triggeredAt)return alarm;
  if(!fix||!validPoint(fix.coords)||!Number.isFinite(fix.timestamp)||fix.timestamp<=alarm.lastTimestamp)return alarm;
  const next={...alarm,lastTimestamp:fix.timestamp};
  if(now-fix.timestamp>30000||fix.timestamp>now+5000)return {...alarm,health:'stale',insideSince:null,insideCount:0,prepInsideSince:null,prepInsideCount:0};
  const accuracy=fix.coords.accuracy;
  if(accuracy===null||!Number.isFinite(accuracy)||accuracy<0||accuracy>Math.min(100,alarm.radiusMeters/2))return {...next,health:'inaccurate',insideSince:null,insideCount:0,prepInsideSince:null,prepInsideCount:0};
  const distance=distanceMeters(fix.coords,alarm.destination);
  let fresh={...next,locationMocked:fix.mocked===true,lastFixAt:fix.timestamp,lastDistance:distance,lastAccuracy:accuracy,health:'tracking',error:undefined};
  if(alarm.travelMode==='train'&&!alarm.prepTriggeredAt&&alarm.prepRadiusMeters&&distance+accuracy<=alarm.prepRadiusMeters){
    const since=alarm.prepInsideSince==null||fix.timestamp-alarm.prepInsideSince>60000?fix.timestamp:alarm.prepInsideSince;
    const count=since===fix.timestamp?1:(alarm.prepInsideCount??0)+1;
    if(count>=2&&fix.timestamp-since>=5000)fresh={...fresh,prepTriggeredAt:now,prepNotified:false,prepInsideSince:since,prepInsideCount:count};
    else fresh={...fresh,prepInsideSince:since,prepInsideCount:count};
  }
  if(alarm.travelMode==='train'&&!alarm.prepTriggeredAt&&(!alarm.prepRadiusMeters||distance+accuracy>alarm.prepRadiusMeters))fresh={...fresh,prepInsideSince:null,prepInsideCount:0};
  // Require the entire accuracy circle inside the zone and two fixes at least 5s apart.
  if(distance+accuracy<=alarm.radiusMeters){
    const since=alarm.insideSince===null||fix.timestamp-alarm.insideSince>60000?fix.timestamp:alarm.insideSince;
    const count=since===fix.timestamp?1:alarm.insideCount+1;
    const triggered=count>=2&&fix.timestamp-since>=5000;
    return {...fresh,insideSince:since,insideCount:count,triggeredAt:triggered?now:null,health:triggered?'triggered':'confirming'};
  }
  // Leaving the fully-inside zone resets confirmation, avoiding boundary oscillations.
  return {...fresh,insideSince:null,insideCount:0};
}

/** Validate persisted alarms before restoring background tracking state.
 * @param {string|null} raw @returns {Alarm|null}
 */
export function parseAlarm(raw){
  try{
    const a=JSON.parse(raw??'null');
    const finite=(n)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
    const optional=(n)=>n===null||finite(n);
    if(!a||typeof a.id!=='string'||!a.id.length||typeof a.label!=='string'||!a.label.trim()||a.label.length>120||!validPoint(a.destination)||!validAlertDistance(a.radiusMeters)||!finite(a.armedAt)||a.armedAt===0||!finite(a.lastTimestamp)||!optional(a.lastFixAt)||!optional(a.lastDistance)||!optional(a.lastAccuracy)||!optional(a.insideSince)||!Number.isSafeInteger(a.insideCount)||a.insideCount<0||!optional(a.triggeredAt)||typeof a.notified!=='boolean'||!['waiting','tracking','confirming','triggered','stale','inaccurate','error','notification-error','outside-region'].includes(a.health))return null;
    if(a.origin!==undefined&&(!validPoint(a.origin)||typeof a.originLabel!=='string'||!a.originLabel.trim()||a.originLabel.length>120))return null;
    if(a.locationMocked!==undefined&&typeof a.locationMocked!=='boolean')return null;
    if(a.travelMode!==undefined&&!['bus','train','other'].includes(a.travelMode))return null;
    if(a.travelMode==='train'||a.prepRadiusMeters!==undefined){
      if(a.prepRadiusMeters!==undefined&&(!finite(a.prepRadiusMeters)||a.prepRadiusMeters<500||a.prepRadiusMeters>5000))return null;
      if(a.prepTriggeredAt!==undefined&&!optional(a.prepTriggeredAt))return null;
      if(a.prepNotified!==undefined&&typeof a.prepNotified!=='boolean')return null;
      if(a.prepInsideSince!==undefined&&!optional(a.prepInsideSince))return null;
      if(a.prepInsideCount!==undefined&&(!Number.isSafeInteger(a.prepInsideCount)||a.prepInsideCount<0))return null;
    }
    if((a.insideSince===null)!==(a.insideCount===0))return null;
    if(a.lastFixAt===null&&(a.lastDistance!==null||a.lastAccuracy!==null||a.triggeredAt!==null))return null;
    if(a.lastFixAt!==null&&(a.lastDistance===null||a.lastAccuracy===null||a.lastTimestamp<a.lastFixAt))return null;
    if(a.insideSince!==null&&(a.lastFixAt===null||a.insideSince>a.lastFixAt))return null;
    if(a.lastAccuracy!==null&&a.lastAccuracy>100)return null;
    if(a.health==='triggered'&&a.triggeredAt===null)return null;
    if(a.triggeredAt!==null&&(a.triggeredAt<a.armedAt||a.insideCount<2||a.lastFixAt===null))return null;
    if(a.notified&&a.triggeredAt===null)return null;
    return a;
  }catch{return null}
}
