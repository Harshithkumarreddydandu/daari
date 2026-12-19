import {validPlace} from './library-model.mjs';
/** Store only saved destination fields, never arbitrary profile or motion data. */
export function cloudPlaces(value){
 if(!Array.isArray(value)||value.length>50||!value.every(p=>validPlace(p)&&p.id.length<=200)||new Set(value.map(p=>p.id)).size!==value.length)throw Error('Provide up to 50 unique, valid saved destinations.');
 return value.map(p=>({id:p.id,label:p.label,destination:{latitude:p.destination.latitude,longitude:p.destination.longitude},radiusMeters:p.radiusMeters,travelMode:p.travelMode||'other',...(p.origin?{origin:{latitude:p.origin.latitude,longitude:p.origin.longitude},originLabel:p.originLabel}:{})}));
}
export function validTripIntent(value){
 return !!value&&typeof value==='object'&&Array.isArray(value.queries)&&value.queries.length<=3&&value.queries.every(q=>typeof q==='string'&&q.trim().length>=2&&q.length<=120)&&['bus','train','other'].includes(value.mode)&&(value.radiusMeters===null||(Number.isFinite(value.radiusMeters)&&value.radiusMeters>=500&&value.radiusMeters<=100000))&&typeof value.clarification==='string'&&value.clarification.length<=240;
}
