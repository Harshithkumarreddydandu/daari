import {distanceMeters} from './alarm-engine.mjs';
import type {Point} from './alarm-engine.mjs';
import {nearbyEmergencyResults} from './nearby-emergency-model.mjs';
const directory=process.env.EXPO_PUBLIC_EMERGENCY_DIRECTORY_URL||'';
const photon=process.env.EXPO_PUBLIC_DAARI_SEARCH_URL||'https://photon.komoot.io/api/';
let cache:{point:Point,time:number,data:{elements:unknown[]}}|null=null,pending:Promise<unknown>=Promise.resolve();
async function request(url:string,body?:string){
 if(!url.startsWith('https://'))throw Error('Directory requires HTTPS.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const r=await fetch(url,{signal:controller.signal,headers:{'User-Agent':'Daari/0.1 (com.daari.journey)'},...(body?{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'Daari/0.1 (com.daari.journey)'}}:{})});if(!r.ok)throw Error(`Provider unavailable (HTTP ${r.status}).`);return await r.json()}finally{clearTimeout(timer)}
}
export function findNearbyHelp(point:Point){
 const next=pending.then(async()=>{
  if(cache&&Date.now()-cache.time<300000&&distanceMeters(cache.point,point)<250)return nearbyEmergencyResults(cache.data,point);
  let data:{elements:unknown[]};
  if(directory){
   const query=`[out:json][timeout:8];(nwr[amenity~"^(hospital|police)$"](around:10000,${point.latitude},${point.longitude});nwr[emergency=ambulance_station](around:10000,${point.latitude},${point.longitude}););out center 150;`;
   data=await request(directory,'data='+encodeURIComponent(query));
  }else{
   const elements:unknown[]=[],deltaLat=10000/111195,deltaLon=Math.min(180,10000/(111195*Math.max(.01,Math.cos(point.latitude*Math.PI/180))));let failures=0;
   for(const [index,[keyword,tag]] of [['hospital','amenity:hospital'],['police','amenity:police'],['ambulance','emergency:ambulance_station']].entries()){
    if(index)await new Promise(resolve=>setTimeout(resolve,1100));
    try{
     const url=new URL(photon);url.searchParams.set('q',keyword);url.searchParams.set('osm_tag',tag);url.searchParams.set('lat',String(point.latitude));url.searchParams.set('lon',String(point.longitude));url.searchParams.set('limit','8');url.searchParams.set('lang','en');
     if(point.longitude-deltaLon>=-180&&point.longitude+deltaLon<=180)url.searchParams.set('bbox',[point.longitude-deltaLon,Math.max(-90,point.latitude-deltaLat),point.longitude+deltaLon,Math.min(90,point.latitude+deltaLat)].join(','));
     const result=await request(url.toString());
     for(const f of result.features||[]){const p=f.properties||{},coords=f.geometry?.coordinates;if(f.geometry?.type!=='Point'||!Array.isArray(coords))continue;elements.push({type:p.osm_type||'node',id:p.osm_id,lat:coords[1],lon:coords[0],tags:{name:p.name,phone:p.phone||p.extra?.phone,[p.osm_key]:p.osm_value}})}
    }catch(error){failures++;console.warn('[Daari nearby]',error instanceof Error?error.message:'Request failed')}
   }
   if(failures===3)throw Error('Nearby directory unavailable. Use Maps or direct calling.');data={elements};
  }
  cache={point:{...point},time:Date.now(),data};return nearbyEmergencyResults(data,point);
 });pending=next.catch(()=>{});return next;
}
