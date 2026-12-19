import {serverOrigin} from './server-origin.mjs';
import {managedAuth,managedAuthEnabled} from './managed-auth';
import {safetyApi} from './safety-api';
export async function cloudApi(route:string,body?:unknown,method=body===undefined?'GET':'POST'){
 if(!/^\/api\/(cloud\/|ai\/)/.test(route))throw Error('Invalid cloud endpoint.');
 if(!managedAuthEnabled)return safetyApi(route,body,method);
 const base=serverOrigin(process.env.EXPO_PUBLIC_DAARI_API_URL||'');if(!base)throw Error('Daari cloud is not connected yet.');
 const access=await managedAuth().accessToken(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{const r=await fetch(base+route,{method,signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await r.json();if(!r.ok)throw Object.assign(Error(data.error||'Cloud request unavailable.'),{status:r.status});return data}finally{clearTimeout(timer)}
}
