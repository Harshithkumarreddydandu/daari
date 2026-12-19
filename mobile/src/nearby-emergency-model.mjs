import {validPoint,distanceMeters} from './alarm-engine.mjs';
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
