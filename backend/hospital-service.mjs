// Shared by the local Node server and hosted Worker. No patient payload is persisted.
const hospitalLimits=new Map();
const hospitalUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hospitalPoint=p=>p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;
const hospitalReply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function hospitalDistance(a,b){const r=Math.PI/180,h=Math.sin((b.latitude-a.latitude)*r/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin((b.longitude-a.longitude)*r/2)**2;return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,h)))}
export function activeHospitalPartners(partners,secrets,now=Date.now()){
 if(secrets.HOSPITAL_ALERTS_ENABLED!=='true')return [];
 return (Array.isArray(partners)?partners:[]).filter(p=>{
  if(!p||typeof p.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>160||!hospitalPoint(p)||!/^\+?[0-9]{7,15}$/.test(p.phone)||!Number.isFinite(Date.parse(p.verifiedAt))||Date.parse(p.verifiedAt)>now||Date.parse(p.expiresAt)<=now||!Number.isFinite(Date.parse(p.expiresAt)))return false;
  try{const url=new URL(p.alertEndpoint);return url.protocol==='https:'&&!url.username&&!url.password&&typeof secrets[p.tokenEnv]==='string'&&secrets[p.tokenEnv].length>=16}catch{return false}
 });
}
async function hospitalBody(request){
 if(!request.headers.get('content-type')?.startsWith('application/json'))throw Object.assign(Error('Use application/json.'),{status:415});
 const reader=request.body?.getReader();if(!reader)throw Object.assign(Error('A JSON body is required.'),{status:400});
 const chunks=[];let size=0;
 while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>4096){await reader.cancel();throw Object.assign(Error('Request is too large.'),{status:413})}chunks.push(part.value)}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 try{return JSON.parse(new TextDecoder().decode(bytes))}catch{throw Object.assign(Error('Invalid JSON.'),{status:400})}
}
async function hospitalHash(token){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')}
function hospitalPublic(record,now){return {requestId:record.id,partnerId:record.partnerId,status:record.status==='sending'&&now-record.updatedAt>30000?'unknown':record.status,receiptId:record.receiptId||null,message:record.message||'Alert has not been sent.'}}
export async function handleHospitalRequest(request,{partners=[],secrets={},store,fetcher=fetch,now=Date.now(),clientKey='unknown',limit=true}={}){
 try{
  const url=new URL(request.url),path=url.pathname;
  const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return hospitalReply({error:'Cross-origin requests are not allowed.'},403);
  if(limit){for(const [key,b]of hospitalLimits)if(now-b.at>60000)hospitalLimits.delete(key);if(hospitalLimits.size>10000)hospitalLimits.delete(hospitalLimits.keys().next().value);const b=hospitalLimits.get(clientKey)||{at:now,count:0};if(b.count>=20)return hospitalReply({error:'Please wait a minute. Direct calling remains available.'},429);b.count++;hospitalLimits.set(clientKey,b)}
  const active=activeHospitalPartners(partners,secrets,now);
  if(path==='/api/hospitals/search'&&request.method==='POST'){
   const input=await hospitalBody(request);if(!hospitalPoint(input?.location))return hospitalReply({error:'Provide valid location coordinates.'},400);
   const hospitals=active.map(p=>({id:p.id,name:p.name,phone:p.phone,latitude:p.latitude,longitude:p.longitude,distanceMeters:Math.round(hospitalDistance(input.location,p)),verifiedAt:p.verifiedAt,expiresAt:p.expiresAt})).filter(p=>p.distanceMeters<=100000).sort((a,b)=>a.distanceMeters-b.distanceMeters).slice(0,10);
   return hospitalReply({status:hospitals.length?'available':'not-connected',hospitals,message:hospitals.length?'Distance is straight-line. Availability and dispatch must be confirmed by the provider.':'No verified receiving hospital partner is connected within 100 km. Call directly or use nearby hospital search in Maps.'});
  }
  if(path==='/api/hospitals/alert-tickets'&&request.method==='POST'){
   const input=await hospitalBody(request),partner=active.find(p=>p.id===input?.partnerId);
   if(!partner)return hospitalReply({error:'This receiving partner is not connected. Use direct calling.'},503);
   if(!store)return hospitalReply({error:'Alert tracking is unavailable. Use direct calling.'},503);
   const id=crypto.randomUUID(),token=crypto.randomUUID()+crypto.randomUUID();
   await store.cleanup?.(now);
   await store.create({id,tokenHash:await hospitalHash(token),partnerId:partner.id,status:'ready',createdAt:now,updatedAt:now,expiresAt:now+600000,receiptId:null,message:'Awaiting your confirmation. Nothing has been sent.'});
   return hospitalReply({requestId:id,token,expiresAt:now+600000},201);
  }
  const match=/^\/api\/hospitals\/alerts\/([^/]+)$/.exec(path);
  if(!match||!['GET','POST'].includes(request.method))return hospitalReply({error:'Unknown hospital endpoint.'},404);
  if(!hospitalUUID.test(match[1])||!store)return hospitalReply({error:'Request not found.'},404);
  const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
  if(!token||token.length>160)return hospitalReply({error:'Alert access token is required.'},401);
  const record=await store.get(match[1]);if(!record||record.tokenHash!==await hospitalHash(token)||now-record.createdAt>86400000)return hospitalReply({error:'Request not found or expired.'},404);
  if(request.method==='GET')return hospitalReply(hospitalPublic(record,now));
  if(record.status!=='ready')return hospitalReply(hospitalPublic(record,now),record.status==='accepted'?200:202);
  if(record.expiresAt<=now)return hospitalReply({error:'Confirmation expired. Nothing was sent. Prepare a new request.'},410);
  const input=await hospitalBody(request),partner=active.find(p=>p.id===record.partnerId);
  if(!partner)return hospitalReply({error:'The receiving partner is no longer connected. Use direct calling.'},503);
  if(input?.consent!==true)return hospitalReply({error:'Confirm sharing this location and callback number with the selected partner.'},400);
  const callbackNumber=typeof input.callbackNumber==='string'?input.callbackNumber.replace(/[\s()-]/g,''):'';
  if(!/^\+?[0-9]{7,15}$/.test(callbackNumber)||!hospitalPoint(input.location)||!Number.isFinite(input.capturedAt)||now-input.capturedAt>120000||input.capturedAt>now+5000||!Number.isFinite(input.accuracyMeters)||input.accuracyMeters<0||input.accuracyMeters>10000)return hospitalReply({error:'Use a fresh location (under 2 minutes old), its accuracy and a valid callback phone number.'},400);
  if(hospitalDistance(input.location,partner)>100000)return hospitalReply({error:'The selected partner is more than 100 km away. Search again or call directly.'},400);
  const claimed=await store.claim(record.id,now);if(!claimed)return hospitalReply(hospitalPublic({...record,status:'sending',message:'A request is already being processed. Check status; do not assume help is on its way.'},now),202);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  let result;
  try{
   const response=await fetcher(partner.alertEndpoint,{method:'POST',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:`Bearer ${secrets[partner.tokenEnv]}`,'Idempotency-Key':record.id},body:JSON.stringify({requestId:record.id,type:'assistance-request',location:input.location,capturedAt:input.capturedAt,accuracyMeters:input.accuracyMeters,callbackNumber,consentedAt:now})});
   const receipt=await response.json().catch(()=>null);
   if(response.ok&&receipt?.accepted===true&&typeof receipt.receiptId==='string'&&receipt.receiptId.length>0&&receipt.receiptId.length<=200)result={status:'accepted',receiptId:receipt.receiptId,message:'The receiving service accepted your request. This does not confirm ambulance dispatch or arrival. Call to confirm assistance.'};
   else if(receipt?.accepted===false)result={status:'rejected',receiptId:null,message:'The receiving service did not accept your request. Call directly now.'};
   else result={status:'unknown',receiptId:null,message:'The receiving service did not provide a clear acknowledgement. Delivery is unknown. Call directly; do not assume help is on its way.'};
  }catch{result={status:'unknown',receiptId:null,message:'Connection failed or timed out. Delivery is unknown. Call directly; do not assume help is on its way.'}}
  finally{clearTimeout(timer)}
  await store.finish(record.id,{...result,updatedAt:now});
  return hospitalReply(hospitalPublic({...record,...result,updatedAt:now},now),result.status==='accepted'?200:202);
 }catch(error){return hospitalReply({error:error.status?error.message:'Could not confirm the request. Delivery may be unknown. Use direct calling.'},error.status||503)}
}
