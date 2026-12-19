import {cloudPlaces} from '../mobile/src/cloud-model.mjs';
const fail=(message,status)=>Object.assign(Error(message),{status});
export function managedCloudConfig(env={}){
 try{
  const url=new URL(env.SUPABASE_URL||'');
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')||!env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'))return null;
  return {origin:url.origin,key:env.SUPABASE_PUBLISHABLE_KEY,secret:env.SUPABASE_SECRET_KEY};
 }catch{return null}
}
export async function managedCloud(req,{env={},fetcher=fetch}={}){
 const config=managedCloudConfig(env);if(!config)throw fail('Managed cloud is not configured.',503);
 const access=req.headers.get('authorization')?.replace(/^Bearer /,'')||'';
 if(!access||access.length>16000)throw fail('Sign in to your Daari account.',401);
 async function call(path,{method='GET',body,admin=false}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  try{
   const key=admin?config.secret:config.key;
   const r=await fetcher(config.origin+path,{method,redirect:'error',signal:controller.signal,headers:{apikey:key,...(!admin?{Authorization:'Bearer '+access}:{}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const data=await r.json().catch(()=>null);
   if(!r.ok){
    if(data?.code==='PT409')throw fail('Cloud backup changed. Refresh it before trying again.',409);
    if(data?.code==='PT429')throw fail('AI request limit reached. Use the map or try later.',429);
    if(r.status===401||r.status===403)throw fail('Your account session is unavailable. Sign in again.',401);
    throw fail('Managed cloud is unavailable. Try again later.',503);
   }
   return data;
  }catch(e){if(e.status)throw e;throw fail('Managed cloud is unavailable. Try again later.',503)}finally{clearTimeout(timer)}
 }
 // The identity comes from the auth server, never decoded client claims or a body userId.
 const user=await call('/auth/v1/user');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(user?.id||'')||!(user.email&&user.email_confirmed_at||user.phone&&user.phone_confirmed_at)||user.is_anonymous)throw fail('Verify your email or phone before using cloud features.',401);
 return {
  user:{id:user.id,email:user.email||'',...(user.phone?{phone:user.phone}:{})},
  async getBackup(){const rows=await call('/rest/v1/daari_place_backups?select=places,revision,updated_at&user_id=eq.'+user.id+'&limit=1');if(!Array.isArray(rows))throw fail('Invalid cloud backup response.',502);const row=rows[0];if(!row)return {places:[],revision:0,updatedAt:null};if(!Number.isSafeInteger(row.revision)||row.revision<0||!Number.isFinite(Date.parse(row.updated_at)))throw fail('Invalid cloud backup response.',502);let places;try{places=cloudPlaces(row.places)}catch{throw fail('Invalid cloud backup response.',502)}return {places,revision:row.revision,updatedAt:Date.parse(row.updated_at)}},
  async saveBackup(places,revision){return call('/rest/v1/rpc/daari_save_places',{method:'POST',body:{p_places:places,p_revision:revision}})},
  async reserveAI(limit){return call('/rest/v1/rpc/daari_reserve_ai',{method:'POST',admin:true,body:{p_user_id:user.id,p_limit:limit}})},
  async deleteAccount(){await call('/auth/v1/admin/users/'+user.id,{method:'DELETE',admin:true});return {deleted:true}}
 };
}
