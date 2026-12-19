import AsyncStorage from '@react-native-async-storage/async-storage';
import {photonResults} from './place-provider.mjs';
// Public demo is for occasional development searches; configure a hosted service for release.
const endpoint=process.env.EXPO_PUBLIC_DAARI_SEARCH_URL||'https://photon.komoot.io/api/';
let pending:Promise<unknown>=Promise.resolve(),lastRequest=0;
export function searchPlaces(query:string){
 const next=pending.then(async()=>{
  const key='daari-place-search-v2:'+endpoint+':'+query.toLowerCase().trim();
  try{const cache=JSON.parse(await AsyncStorage.getItem(key)||'null');if(cache&&Date.now()-cache.time<86400000&&Array.isArray(cache.results))return cache.results as ReturnType<typeof photonResults>}catch{}
  const delay=1100-(Date.now()-lastRequest);if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);lastRequest=Date.now();
  try{
   if(!endpoint.startsWith('https://'))throw Error('Search provider requires HTTPS.');
   const url=new URL(endpoint);url.searchParams.set('q',query);url.searchParams.set('limit','8');url.searchParams.set('lang','en');
   const response=await fetch(url.toString(),{signal:controller.signal,headers:{'User-Agent':'Daari/0.1 (com.daari.journey; development)'}});
   if(!response.ok)throw Error('Online place search unavailable. Try again or tap the exact point on the map.');
   const results=photonResults(await response.json(),query);
   if(results.length)await AsyncStorage.setItem(key,JSON.stringify({time:Date.now(),results})).catch(()=>{});
   return results;
  }finally{clearTimeout(timer)}
 });pending=next.catch(()=>{});return next;
}
