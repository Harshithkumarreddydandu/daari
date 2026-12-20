import {validPoint,distanceMeters} from './alarm-engine.mjs';

export function trustworthyLocation(fix,now=Date.now()){
 return !!fix&&validPoint(fix.coords)&&Number.isFinite(fix.timestamp)&&now-fix.timestamp<=30000&&fix.timestamp<=now+5000&&Number.isFinite(fix.coords.accuracy)&&fix.coords.accuracy>=0&&fix.coords.accuracy<=100;
}

/**
 * Inspect foreground location permission precision on Android 12+ and iOS 14+.
 * @param {{granted?:boolean,android?:{accuracy?:string},ios?:{accuracy?:string}}|null|undefined} permission
 * @returns {'precise'|'approximate'|'denied'}
 */
export function locationPrecisionStatus(permission){
 if(!permission?.granted)return 'denied';
 if(permission.android?.accuracy==='coarse'||permission.ios?.accuracy==='reduced')return 'approximate';
 return 'precise';
}

/**
 * Resolve fresh straight-line distance from live foreground GPS or a recent (<30s) background alarm fix.
 * Never surfaces stale or inaccurate persisted distances as live.
 * @param {{destination:{latitude:number,longitude:number},lastFixAt:number|null,lastDistance:number|null}|null|undefined} alarm
 * @param {import('./alarm-engine.mjs').Fix|null|undefined} currentFix
 * @param {number} [now]
 * @returns {{distanceMeters:number,source:'foreground'|'background'}|null}
 */
export function resolveLiveDistance(alarm,currentFix,now=Date.now()){
 if(!alarm)return null;
 if(trustworthyLocation(currentFix,now))return {distanceMeters:distanceMeters(currentFix.coords,alarm.destination),source:'foreground'};
 if(alarm.lastFixAt!==null&&Number.isFinite(alarm.lastFixAt)&&now-alarm.lastFixAt<=30000&&alarm.lastFixAt<=now+5000&&alarm.lastDistance!==null&&Number.isFinite(alarm.lastDistance)&&alarm.lastDistance>=0){
  return {distanceMeters:alarm.lastDistance,source:'background'};
 }
 return null;
}

/**
 * Compute an honest status pill and visual approach progress ratio (0..1) from live GPS distance.
 * Never fabricates arrival time estimates.
 * @param {{radiusMeters:number,triggeredAt:number|null,health:string}|null|undefined} alarm
 * @param {number|null} liveDistance
 * @param {{healthy:boolean,reason:string}} health
 * @returns {{badge:string,tone:'alert'|'confirm'|'warn'|'live'|'neutral',ratio:number,detail:string}}
 */
export function approachSummary(alarm,liveDistance,health){
 if(!alarm)return {badge:'NO ACTIVE ALERT',tone:'neutral',ratio:0,detail:'No destination alert is running.'};
 if(alarm.triggeredAt)return {badge:'ARRIVAL ALERT · WAKE UP',tone:'alert',ratio:1,detail:'Inside your alert zone — check your stop.'};
 if(!health.healthy)return {badge:'CHECK GPS / PERMISSIONS',tone:'warn',ratio:0,detail:health.reason};
 if(alarm.health==='confirming')return {badge:'CONFIRMING ZONE',tone:'confirm',ratio:0.92,detail:'Inside zone — verifying second GPS fix.'};
 if(liveDistance===null||!Number.isFinite(liveDistance))return {badge:'FINDING GPS',tone:'neutral',ratio:0.1,detail:'Waiting for a fresh accurate GPS fix.'};
 const horizon=Math.max(alarm.radiusMeters*8,20000);
 const ratio=Math.max(0.08,Math.min(1,1-(liveDistance-alarm.radiusMeters)/Math.max(1,horizon-alarm.radiusMeters)));
 if(liveDistance<=alarm.radiusMeters*1.5)return {badge:'ALMOST IN ZONE',tone:'confirm',ratio,detail:'Approaching your selected alert radius.'};
 return {badge:'● LIVE TRACKING',tone:'live',ratio,detail:health.reason};
}

/**
 * Map raw native location exceptions into clear user-facing guidance while preserving intentional prompts.
 * @param {unknown} error
 * @returns {string}
 */
export function friendlyGpsError(error){
 const raw=error instanceof Error?error.message:typeof error==='string'?error:'';
 const text=raw.trim();
 if(!text)return 'GPS unavailable right now. Check Location is on and tap Refresh.';
 if(/kCLErrorDomain|getCurrentPositionAsync|Cannot obtain current location|Location provider is unavailable|NSLocation/i.test(text)){
  return 'Waiting for GPS signal. Check Location is on or move near a window, then tap Refresh.';
 }
 return text;
}
