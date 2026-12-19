import {validAlertDistance} from './alert-distance.mjs';
import {validPoint} from './alarm-engine.mjs';
/** @typedef {{id:string,label:string,destination:import('./alarm-engine.mjs').Point,radiusMeters:number,origin?:import('./alarm-engine.mjs').Point,originLabel?:string,travelMode?:'bus'|'train'|'other'}} Place */
/** @typedef {Place & {startedAt:number,endedAt:number,outcome:'alert-delivered'|'ended-before-alert'}} Journey */
/** @param {unknown} value @returns {value is Place} */
export function validPlace(value){const p=/** @type {Place} */(value);return !!p&&(p.origin===undefined||(validPoint(p.origin)&&typeof p.originLabel==='string'&&p.originLabel.length>0&&p.originLabel.length<=120))&&(p.travelMode===undefined||['bus','train','other'].includes(p.travelMode))&&typeof p.id==='string'&&p.id.length>0&&typeof p.label==='string'&&p.label.length>0&&p.label.length<=120&&validPoint(p.destination)&&validAlertDistance(p.radiusMeters)}
/** @param {unknown} value @returns {value is Journey} */
export function validJourney(value){const j=/** @type {Journey} */(value);return validPlace(j)&&Number.isFinite(j.startedAt)&&j.startedAt>0&&Number.isFinite(j.endedAt)&&j.endedAt>=j.startedAt&&['alert-delivered','ended-before-alert'].includes(j.outcome)}
/** @param {string|null} raw @returns {{places:Place[],journeys:Journey[]}} */
export function parseLibrary(raw){
  try{const data=JSON.parse(raw??'null');if(data?.version!==1)return {places:[],journeys:[]};return {places:Array.isArray(data.places)?data.places.filter(validPlace).slice(0,50):[],journeys:Array.isArray(data.journeys)?data.journeys.filter(validJourney).slice(0,50):[]}}catch{return {places:[],journeys:[]}}
}
