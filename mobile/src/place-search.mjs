import {validPoint,distanceMeters} from './alarm-engine.mjs';
/** Parse an exact map location without depending on address-provider coverage. */
export function parseCoordinates(text){
 const match=/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
 if(!match)return null;
 const point={latitude:Number(match[1]),longitude:Number(match[2])};
 return validPoint(point)?point:null;
}
/** @param {unknown} origin @param {unknown} destination */
export function plannedDistance(origin,destination){return validPoint(origin)&&validPoint(destination)?distanceMeters(origin,destination):null}
/** Use the returned address rather than labelling all results with the user's query. */
export function addressLabel(address,fallback){
 const parts=[address?.name,address?.street,address?.district,address?.city,address?.region,address?.country].filter(p=>typeof p==='string'&&p.trim());
 return [...new Set(parts)].join(', ')||fallback;
}
