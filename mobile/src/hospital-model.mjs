import {validPoint} from './alarm-engine.mjs';
/** @typedef {{id:string,name:string,phone:string,latitude:number,longitude:number,distanceMeters:number,verifiedAt:string,expiresAt:string}} Hospital */
/** @typedef {{requestId:string,token:string,partnerId:string,partnerName:string,createdAt:number}} HospitalTicket */
/** @param {unknown} value @returns {value is Hospital} */
export function validHospital(value){const p=/** @type {Hospital} */(value);return !!p&&typeof p.id==='string'&&/^[a-z0-9-]{1,80}$/.test(p.id)&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=160&&typeof p.phone==='string'&&/^\+?\d{7,15}$/.test(p.phone)&&validPoint(p)&&Number.isFinite(p.distanceMeters)&&p.distanceMeters>=0&&p.distanceMeters<=100000&&Number.isFinite(Date.parse(p.expiresAt))&&Number.isFinite(Date.parse(p.verifiedAt))}
/** @param {string|null} raw @returns {HospitalTicket|null} */
export function parseHospitalTicket(raw){try{const p=JSON.parse(raw??'null');return p&&typeof p.requestId==='string'&&/^[a-f\d-]{36}$/i.test(p.requestId)&&typeof p.token==='string'&&/^[a-f\d-]{72}$/i.test(p.token)&&typeof p.partnerId==='string'&&typeof p.partnerName==='string'&&Number.isFinite(p.createdAt)?p:null}catch{return null}}
/** @param {import('./alarm-engine.mjs').Fix} fix @param {number} now */
export function hospitalLocation(fix,now=Date.now()){
 if(!fix||!validPoint(fix.coords)||!Number.isFinite(fix.timestamp)||now-fix.timestamp>120000||fix.timestamp>now+5000||fix.coords.accuracy===null||!Number.isFinite(fix.coords.accuracy)||fix.coords.accuracy<0||fix.coords.accuracy>10000)throw Error('A fresh location and its accuracy are needed. Try locating again or call directly.');
 return {location:{latitude:fix.coords.latitude,longitude:fix.coords.longitude},capturedAt:fix.timestamp,accuracyMeters:fix.coords.accuracy};
}
