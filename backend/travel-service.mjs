import {validPoint,distanceMeters} from '../mobile/src/alarm-engine.mjs';
import {validRouteGeometry} from '../mobile/src/route-model.mjs';
const response=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const limits=new Map();
function validOsrmBase(value){
 try{const url=new URL(String(value||''));return url.protocol==='https:'&&!url.username&&!url.password?url.href.replace(/\/+$/,''):null}catch{return null}
}
export function travelCapabilities(env={}){
 const osrm=validOsrmBase(env.OSRM_BASE_URL);
 return {addressSearch:!!env.MAPBOX_ACCESS_TOKEN&&env.MAPBOX_PERMANENT_GEOCODING==='true',roadRouting:!!env.MAPBOX_ACCESS_TOKEN||!!osrm,hospitalDirectory:!!env.GOOGLE_PLACES_API_KEY,verifiedTransitFeeds:0,productionMapTiles:!!env.PUBLIC_MAP_TILE_URL,mapTileUrl:env.PUBLIC_MAP_TILE_URL||null,mapAttribution:env.PUBLIC_MAP_ATTRIBUTION||'© OpenStreetMap contributors'};
}
export async function handleTravelRequest(req,{env={},fetcher=fetch,services=[],now=Date.now(),clientKey='unknown',limit=true}={}){
 try{const url=new URL(req.url);if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return response({error:'Cross-origin requests are not allowed.'},403);
 if(limit){for(const [k,v]of limits)if(now-v.at>60000)limits.delete(k);const b=limits.get(clientKey)||{at:now,n:0};if(++b.n>20)return response({error:'Please wait a minute before searching again.'},429);if(limits.size>10000)limits.delete(limits.keys().next().value);limits.set(clientKey,b)}
 const caps=travelCapabilities(env);if(url.pathname==='/api/travel/capabilities'&&req.method==='GET')return response(caps);
 if(req.method!=='POST')return response({error:'Unknown travel endpoint.'},404);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return response({error:'Use application/json.'},415);
 const raw=await req.text();if(Buffer.byteLength(raw)>4096)return response({error:'Request too large.'},413);let input;try{input=JSON.parse(raw)}catch{return response({error:'Invalid JSON.'},400)}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  if(url.pathname==='/api/travel/geocode'){
   if(!caps.addressSearch)return response({error:'Address provider: Not connected. Use city shortcuts, coordinates or native device search.'},503);
   if(typeof input?.query!=='string'||input.query.trim().length<3||input.query.length>256||input.query.includes(';')||input.query.trim().split(/\s+/).length>20)return response({error:'Enter an address of 3–256 characters and at most 20 words.'},400);
   const endpoint=new URL('https://api.mapbox.com/search/geocode/v6/forward');endpoint.search=new URLSearchParams({q:input.query,country:'in',limit:'5',permanent:'true',access_token:env.MAPBOX_ACCESS_TOKEN}).toString();
   const r=await fetcher(endpoint,{signal:controller.signal,redirect:'error'});if(!r.ok)throw Error();const d=await r.json();return response({source:'Mapbox',attribution:d.attribution||'© Mapbox',places:(d.features||[]).map(f=>({label:f.properties?.full_address||f.properties?.name,latitude:f.geometry?.coordinates?.[1],longitude:f.geometry?.coordinates?.[0]})).filter(p=>validPoint(p)&&typeof p.label==='string').slice(0,5)});
  }
  if(url.pathname==='/api/travel/route'){
   if(!caps.roadRouting)return response({error:'Road routing: Not connected. External Maps directions remain available.'},503);
   if(!validPoint(input?.origin)||!validPoint(input?.destination)||!['driving','walking','cycling'].includes(input.mode))return response({error:'Provide valid endpoints and driving, walking or cycling mode. Bus/train routing requires verified transit data.'},400);
   const osrm=validOsrmBase(env.OSRM_BASE_URL);
   const wantGeometry=input.geometry===true;
   const coords=`${input.origin.longitude},${input.origin.latitude};${input.destination.longitude},${input.destination.latitude}`;
   let endpoint,source;
   if(osrm){
    const profile=({driving:'driving',walking:'foot',cycling:'bike'})[input.mode];
    endpoint=new URL(`${osrm}/route/v1/${profile}/${coords}`);
    endpoint.search=new URLSearchParams({overview:wantGeometry?'full':'false',...(wantGeometry?{geometries:'geojson'}:{})}).toString();
    source='Self-hosted OSM routing';
   }else{
    endpoint=new URL(`https://api.mapbox.com/directions/v5/mapbox/${input.mode}/${coords}`);
    endpoint.search=new URLSearchParams({overview:wantGeometry?'full':'false',...(wantGeometry?{geometries:'geojson'}:{}),access_token:env.MAPBOX_ACCESS_TOKEN}).toString();
    source='Mapbox';
   }
   const r=await fetcher(endpoint,{signal:controller.signal,redirect:'error'});if(!r.ok)throw Error();const d=await r.json(),route=d.routes?.[0];if(!route||!Number.isFinite(route.distance)||!Number.isFinite(route.duration)||route.distance<0||route.duration<0)return response({error:'No route available for this mode.'},404);
   const geometry=wantGeometry&&validRouteGeometry(route.geometry)?route.geometry:undefined;
   return response({source,mode:input.mode,distanceMeters:route.distance,durationSeconds:route.duration,straightLineMeters:Math.round(distanceMeters(input.origin,input.destination)),...(geometry?{geometry}:{}),generatedAt:now,message:'Route estimate, not a destination alarm trigger or verified bus/train service.'});
  }
  if(url.pathname==='/api/travel/hospitals'){
   if(!caps.hospitalDirectory)return response({error:'Hospital directory: Not connected. Call 112, use Maps search, or check connected partners.'},503);
   if(input?.consent!==true||!validPoint(input.location))return response({error:'Confirm sharing a location for hospital directory search.'},400);
   const r=await fetcher('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',signal:controller.signal,redirect:'error',headers:{'Content-Type':'application/json','X-Goog-Api-Key':env.GOOGLE_PLACES_API_KEY,'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.location,places.internationalPhoneNumber,places.googleMapsUri,places.businessStatus,places.attributions'},body:JSON.stringify({includedTypes:['hospital'],maxResultCount:10,rankPreference:'DISTANCE',locationRestriction:{circle:{center:input.location,radius:20000}}})});if(!r.ok)throw Error();const d=await r.json();return response({source:'Google Maps',fetchedAt:now,hospitals:(d.places||[]).filter(p=>validPoint(p.location)).map(p=>({id:p.id,name:p.displayName?.text||'Hospital',address:p.formattedAddress||'',location:p.location,phone:/^\+\d{7,15}$/.test(p.internationalPhoneNumber?.replace(/[\s()-]/g,''))?p.internationalPhoneNumber.replace(/[\s()-]/g,''):null,mapsUrl:typeof p.googleMapsUri==='string'&&p.googleMapsUri.startsWith('https://')?p.googleMapsUri:`https://www.google.com/maps/search/?api=1&query=${p.location.latitude},${p.location.longitude}`,distanceMeters:Math.round(distanceMeters(input.location,p.location)),businessStatus:p.businessStatus||'unknown',verificationStatus:'directory-listed; emergency capacity and current availability unverified',attributions:p.attributions||[]})),message:'Google Maps directory results. Call to confirm emergency capacity and availability. No alert has been sent.'});
  }
  if(url.pathname==='/api/travel/ambulance'){
   const region=typeof input?.region==='string'?input.region.trim().toLowerCase():'';
   const matches=services.filter(s=>s&&s.type==='ambulance'&&typeof s.region==='string'&&s.region.toLowerCase()===region&&typeof s.name==='string'&&/^\+?\d{3,15}$/.test(s.phone)&&typeof s.source==='string'&&s.source.startsWith('https://')&&Number.isFinite(Date.parse(s.verifiedAt))&&Date.parse(s.verifiedAt)<=now&&Date.parse(s.expiresAt)>now).map(({name,phone,region,source,verifiedAt,expiresAt})=>({name,phone,region,source,verifiedAt,expiresAt}));return response({services:matches,message:matches.length?'Official-source contacts; current availability must be confirmed by calling.':'No current verified regional ambulance contact is configured. Call 112.'});
  }
  return response({error:'Unknown travel endpoint.'},404);
 }finally{clearTimeout(timer)}
 }catch{return response({error:'Provider unavailable. Use direct calling, native search or external Maps.'},503)}
}
