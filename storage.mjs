import {stops} from './route.mjs';
export function readStored(storage,key,fallback){try{const value=JSON.parse(storage.getItem(key));return value===null?fallback:value}catch{return fallback}}
export function writeStored(storage,key,value){try{if(value===null)storage.removeItem(key);else storage.setItem(key,JSON.stringify(value));return true}catch{return false}}
export function validProgress(record){
  if(!record||!Number.isInteger(record.start)||!Number.isInteger(record.destination)||record.start<0||record.destination<0||record.start>=stops.length||record.destination>=stops.length||record.start===record.destination)return false;
  return Number.isInteger(record.position)&&record.position>=0&&record.position<=Math.abs(record.destination-record.start)+1;
}
export function cleanHistory(records){return Array.isArray(records)?records.filter(record=>validProgress(record)&&['ended','arrived','missed'].includes(record.status)&&Number.isFinite(record.endedAt)&&record.endedAt>0&&record.endedAt<=8640000000000000).slice(0,20):[]}
