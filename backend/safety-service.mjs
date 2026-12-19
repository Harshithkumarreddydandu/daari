import {randomBytes,randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {emergencyContacts,emergencyProfile,emergencyText,emergencyLocation} from '../mobile/src/emergency-model.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const error=(message,status=400)=>Object.assign(Error(message),{status});
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
const bearer=req=>req.headers.get('authorization')?.replace(/^Bearer /,'')||'';
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v);
const buckets=new Map();
function rate(key,now){for(const [k,v] of buckets)if(now-v.at>60000)buckets.delete(k);const b=buckets.get(key)||{at:now,n:0};if(++b.n>40)throw error('Please wait a minute. Calling remains available.',429);if(buckets.size>10000)buckets.delete(buckets.keys().next().value);buckets.set(key,b)}
export function safetyCapabilities(env={},store){const gateway=!!store&&env.SAFETY_GATEWAY_ENABLED==='true'&&/^https:\/\//.test(env.SAFETY_GATEWAY_URL||'')&&(env.SAFETY_GATEWAY_TOKEN||'').length>=24&&(env.SAFETY_WEBHOOK_SECRET||'').length>=32;return {storage:!!store,enrollment:!!store&&(env.SAFETY_ENROLLMENT_CODE||'').length>=16,contactAlerts:gateway,contactVerification:gateway,liveSharing:!!store,agencyDispatch:false,accidentDetection:'experimental-foreground-only',message:gateway?'Contact gateway configured. Agency dispatch is not connected.':'Automatic contact alerts: Not connected. Use SMS, sharing, or direct calling.'}}
async function gateway(env,route,body,fetcher=fetch){
 const base=new URL(env.SAFETY_GATEWAY_URL);if(base.protocol!=='https:'||base.username||base.password)throw error('Invalid gateway configuration.',503);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const r=await fetcher(new URL(route,base.href.endsWith('/')?base:base.href+'/'),{method:'POST',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SAFETY_GATEWAY_TOKEN,'Idempotency-Key':body.id},body:JSON.stringify(body)});const result=await r.json();if(!r.ok)throw error('Contact gateway request failed.',503);return result}finally{clearTimeout(timer)}
}
function publicIncident(i){return {id:i.id,status:i.status,createdAt:i.createdAt,resolvedAt:i.resolvedAt||null,events:i.events,deliveries:i.deliveries}}
function cleanup(db,now){for(const [id,s] of Object.entries(db.shares))if(s.expiresAt<=now||s.revoked)delete db.shares[id];for(const [id,a] of Object.entries(db.accounts)){if(a.expiresAt<=now){delete db.accounts[id];for(const [j,v]of Object.entries(db.jobs))if(v.accountId===id)delete db.jobs[j];for(const [j,v]of Object.entries(db.shares))if(v.accountId===id)delete db.shares[j];continue}for(const [j,i]of Object.entries(a.incidents))if(now-i.createdAt>86400000)delete a.incidents[j]}for(const [id,j]of Object.entries(db.jobs))if(now-j.createdAt>86400000)delete db.jobs[id];for(const [id,at]of Object.entries(db.webhookEvents))if(now-at>86400000)delete db.webhookEvents[id]}
export async function handleSafetyRequest(req,{store,env={},now=Date.now(),clientKey='unknown',fetcher=fetch,limit=true}={}){
 try{
  const url=new URL(req.url),p=url.pathname;if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)throw error('Cross-origin requests are not allowed.',403);
  if(limit)rate(clientKey,now);
  const capabilities=safetyCapabilities(env,store);
  if(p==='/api/safety/capabilities'&&req.method==='GET')return reply(capabilities);
  if(!store)throw error('Safety backend is not connected. Direct calling remains available.',503);
  if(url.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw error('HTTPS is required.',403);
  let raw='';if(!['GET','HEAD'].includes(req.method)){if(!req.headers.get('content-type')?.startsWith('application/json'))throw error('Use application/json.',415);const reader=req.body?.getReader();if(reader){const chunks=[];let size=0;for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw error('Request too large.',413)}chunks.push(Buffer.from(value))}raw=Buffer.concat(chunks).toString('utf8')}}
  let input={};if(raw){try{input=JSON.parse(raw);if(!input||Array.isArray(input)||typeof input!=='object')throw Error()}catch{throw error('Invalid JSON.')}}
  if(p==='/api/safety/webhook'&&req.method==='POST'){
   const stamp=req.headers.get('x-daari-timestamp')||'',signature=req.headers.get('x-daari-signature')||'';
   if((env.SAFETY_WEBHOOK_SECRET||'').length<32||!/^\d+$/.test(stamp)||Math.abs(now-Number(stamp))>300000||!equal(signature,createHmac('sha256',env.SAFETY_WEBHOOK_SECRET).update(stamp+'.'+raw).digest('hex')))throw error('Invalid webhook signature.',401);
   if(!uuid(input.eventId)||!uuid(input.jobId)||!['provider-accepted','delivered','failed','acknowledged'].includes(input.status))throw error('Invalid delivery event.');
   return reply(await store.transaction(db=>{cleanup(db,now);if(db.webhookEvents[input.eventId])return {duplicate:true};const job=db.jobs[input.jobId];if(!job)throw error('Delivery not found.',404);const incident=db.accounts[job.accountId]?.incidents[job.incidentId],d=incident?.deliveries.find(d=>d.jobId===job.id);if(!d)throw error('Delivery expired.',410);const rank={'queued':0,'unknown':0,'provider-accepted':1,'delivered':2,'acknowledged':3,'failed':0};if(d.status==='acknowledged'||(input.status!=='failed'&&rank[input.status]<rank[d.status]))return {ignored:true};if(input.status==='failed'&&['delivered','acknowledged'].includes(d.status))return {ignored:true};d.status=input.status;d.updatedAt=now;job.state='done';incident.events.push({at:now,status:input.status});db.webhookEvents[input.eventId]=now;return {ok:true}}));
  }
  if(p==='/api/safety/sessions'&&req.method==='POST'){
   if(!capabilities.enrollment||!equal(input.enrollmentCode,env.SAFETY_ENROLLMENT_CODE))throw error('A deployment enrollment code is required.',403);
   const secret=token(),id=randomUUID();await store.transaction(db=>{cleanup(db,now);if(Object.keys(db.accounts).length>=1000)throw error('Deployment capacity reached.',503);db.accounts[id]={id,tokenHash:hash(secret),createdAt:now,expiresAt:now+30*86400000,profile:emergencyProfile({}),contacts:[],incidents:{},autoEscalation:false}});return reply({id,token:secret,expiresAt:now+30*86400000},201);
  }
  // Share links carry an expiring capability in the URL fragment, sent as a bearer header.
  if(p==='/api/safety/shared'&&['GET','POST'].includes(req.method))return reply(await store.transaction(db=>{cleanup(db,now);const s=Object.values(db.shares).find(s=>equal(s.tokenHash,hash(bearer(req))));if(!s||s.revoked||s.expiresAt<=now)throw error('Sharing expired or was revoked.',404);if(req.method==='POST'){s.acknowledgedAt=now;return {acknowledgedAt:now,message:'Viewer acknowledged this shared journey; emergency dispatch is not confirmed.'}}return {label:s.label,location:s.location,expiresAt:s.expiresAt,acknowledgedAt:s.acknowledgedAt||null,checkInAt:s.checkInAt||null,checkInOverdue:!!s.checkInAt&&now>s.checkInAt,message:'Shared location may be stale. This is not emergency dispatch.'}}));
  const access=bearer(req);if(!/^[a-f0-9]{64}$/.test(access))throw error('Safety access token required.',401);
  return await store.transaction(async db=>{
   cleanup(db,now);const a=Object.values(db.accounts).find(a=>equal(a.tokenHash,hash(access)));if(!a)throw error('Safety session expired or unavailable.',401);
   if(p==='/api/safety/account'&&req.method==='GET')return reply({profile:a.profile,contacts:a.contacts.map(({challenge,...c})=>c),autoEscalation:a.autoEscalation,expiresAt:a.expiresAt});
   if(p==='/api/safety/account'&&req.method==='DELETE'){delete db.accounts[a.id];for(const [id,s]of Object.entries(db.shares))if(s.accountId===a.id)delete db.shares[id];for(const [id,j]of Object.entries(db.jobs))if(j.accountId===a.id)delete db.jobs[id];return reply({deleted:true,message:'Backend records deleted. Previously sent messages cannot be recalled.'})}
   if(p==='/api/safety/profile'&&req.method==='PUT'){
    if(input.consent!==true)throw error('Confirm profile upload.');let contacts;try{contacts=emergencyContacts(input.contacts)}catch(e){throw error(e.message)}a.profile=emergencyProfile(input.profile);a.contacts=contacts.map(c=>{const previous=a.contacts.find(v=>v.id===c.id&&v.phone===c.phone);return {...c,verifiedAt:previous?.verifiedAt||null,challenge:previous?.challenge||null}});if(!a.contacts.some(c=>c.verifiedAt))a.autoEscalation=false;
    for(const job of Object.values(db.jobs))if(job.accountId===a.id&&job.state==='queued'&&!a.contacts.some(c=>c.id===job.contactId&&c.phone===job.phone&&c.verifiedAt)){job.state='cancelled';const d=a.incidents[job.incidentId]?.deliveries.find(d=>d.jobId===job.id);if(d)d.status='cancelled'}
    return reply({saved:true});
   }
   if(p==='/api/safety/automatic'&&req.method==='PUT'){
    if(input.enabled===true&&(!capabilities.contactAlerts||!a.contacts.some(c=>c.verifiedAt)||input.consent!==true))throw error('Automatic escalation needs a connected gateway, a verified contact, and explicit consent.',409);a.autoEscalation=input.enabled===true;return reply({enabled:a.autoEscalation});
   }
   const verify=/^\/api\/safety\/contacts\/([\w-]{1,80})\/(challenge|verify)$/.exec(p);
   if(verify&&req.method==='POST'){
    if(!capabilities.contactVerification)throw error('Contact verification: Not connected.',503);const c=a.contacts.find(c=>c.id===verify[1]);if(!c)throw error('Contact not found.',404);
    if(verify[2]==='challenge'){if(input.consent!==true)throw error('Confirm sending a verification code.');if(c.challenge&&now-c.challenge.createdAt<60000)throw error('Wait before requesting another code.',429);const r=await gateway(env,'verification/start',{id:randomUUID(),phone:c.phone},fetcher);if(typeof r.challengeId!=='string'||r.challengeId.length>200)throw error('Gateway did not confirm verification.',503);c.challenge={id:r.challengeId,createdAt:now,attempts:0};return reply({sent:true})}
    if(!c.challenge||now-c.challenge.createdAt>600000||c.challenge.attempts>=5||typeof input.code!=='string'||!/^\d{4,8}$/.test(input.code))throw error('Verification expired or invalid. Request a new code.');c.challenge.attempts++;const r=await gateway(env,'verification/check',{id:randomUUID(),challengeId:c.challenge.id,phone:c.phone,code:input.code},fetcher);if(r.verified!==true)return reply({error:'Code was not verified.'},400);c.verifiedAt=now;c.challenge=null;return reply({verified:true});
   }
   if(p==='/api/safety/incidents'&&req.method==='GET')return reply({incidents:Object.values(a.incidents).map(publicIncident)});
   if(p==='/api/safety/incidents'&&req.method==='POST'){
    if(!uuid(input.id)||!['manual','medical','accident','unsafe','possible-accident'].includes(input.type))throw error('Invalid incident.');
    if(a.incidents[input.id])return reply(publicIncident(a.incidents[input.id]));
    if(!capabilities.contactAlerts)throw error('Automatic contact alerts: Not connected. Use SMS or direct calling.',503);
    if(input.consent!==true&&!(input.automatic===true&&a.autoEscalation))throw error('Explicit contact alert consent required.',403);
    if(input.automatic===true&&!a.autoEscalation)throw error('Automatic escalation is disabled.',403);
    const contacts=a.contacts.filter(c=>c.verifiedAt);if(!contacts.length)throw error('Verify a trusted contact first.',409);
    if(Object.keys(a.incidents).length>=20)throw error('Incident limit reached. Use direct calling.',429);
    const profile=input.sharing?{...a.profile,shareLocation:a.profile.shareLocation&&input.sharing.location===true,shareMedical:a.profile.shareMedical&&input.sharing.medical===true}:a.profile;
    const location=profile.shareLocation?emergencyLocation({coords:input.location,timestamp:input.location?.timestamp},now):null;
    const i={id:input.id,type:input.type,createdAt:now,deadline:now,status:'activated',location,events:[{at:now,status:'activated'}],deliveries:[]};
    const message=emergencyText(i,profile,now,input.language);
    for(const c of contacts){const id=randomUUID();db.jobs[id]={id,accountId:a.id,incidentId:i.id,contactId:c.id,phone:c.phone,message,kind:'sos',createdAt:now,nextAt:now,attempts:0,state:'queued'};i.deliveries.push({jobId:id,contactId:c.id,status:'queued',updatedAt:now})}a.incidents[i.id]=i;return reply(publicIncident(i),201);
   }
   const incident=/^\/api\/safety\/incidents\/([a-f0-9-]{36})$/.exec(p);
   if(incident){const i=a.incidents[incident[1]];if(!i)throw error('Incident not found.',404);if(req.method==='GET')return reply(publicIncident(i));if(req.method==='PUT'&&input.action==='resolve'){
    if(i.status!=='resolved'){i.status='resolved';i.resolvedAt=now;i.events.push({at:now,status:'resolved'});for(const j of Object.values(db.jobs))if(j.accountId===a.id&&j.incidentId===i.id&&j.state==='queued'){j.state='cancelled';const d=i.deliveries.find(d=>d.jobId===j.id);if(d)d.status='cancelled'}
    // Resolution updates are separate idempotent jobs, only for contacts possibly already alerted.
    for(const d of i.deliveries.filter(d=>d.status!=='cancelled')){const c=a.contacts.find(c=>c.id===d.contactId);if(c){const id=randomUUID();db.jobs[id]={id,accountId:a.id,incidentId:i.id,contactId:c.id,phone:c.phone,message:`Daari incident ${i.id} was marked resolved by the user. This does not confirm emergency responders have stopped.`,kind:'resolution',createdAt:now,nextAt:now,attempts:0,state:'queued'};i.deliveries.push({jobId:id,contactId:c.id,status:'queued',updatedAt:now,kind:'resolution'})}}}
    return reply(publicIncident(i));}throw error('Unsupported incident action.',405)}
   if(p==='/api/safety/shares'&&req.method==='POST'){
    if(input.consent!==true||!uuid(input.journeyId)||typeof input.label!=='string'||input.label.length>120||!Number.isInteger(input.minutes)||input.minutes<5||input.minutes>240)throw error('Confirm sharing a journey for 5–240 minutes.');
    const owned=Object.values(db.shares).filter(s=>s.accountId===a.id);if(owned.length>=5)throw error('Revoke an existing share first.',409);
    const id=randomUUID(),secret=token();db.shares[id]={id,accountId:a.id,journeyId:input.journeyId,label:input.label,tokenHash:hash(secret),expiresAt:now+input.minutes*60000,location:null,revoked:false,checkInAt:Number.isInteger(input.checkInMinutes)&&input.checkInMinutes>=1&&input.checkInMinutes<=input.minutes?now+input.checkInMinutes*60000:null};return reply({id,token:secret,expiresAt:db.shares[id].expiresAt},201);
   }
   const share=/^\/api\/safety\/shares\/([a-f0-9-]{36})$/.exec(p);
   if(share){const s=db.shares[share[1]];if(!s||s.accountId!==a.id)throw error('Share not found.',404);if(req.method==='GET')return reply({id:s.id,expiresAt:s.expiresAt,acknowledgedAt:s.acknowledgedAt||null,checkInAt:s.checkInAt,location:s.location});if(req.method==='DELETE'){s.revoked=true;s.location=null;return reply({revoked:true})}if(req.method==='PUT'){if(input.consent!==true)throw error('Location-sharing consent required.');const location=emergencyLocation({coords:input.location,timestamp:input.location?.timestamp},now);if(!location||now-location.timestamp>120000)throw error('A fresh location is required.');s.location=location;return reply({updated:true})}}
   throw error('Unknown safety endpoint.',404);
  });
 }catch(e){return reply({error:e.status?e.message:'Safety service unavailable. Call directly.'},e.status||503)}
}
export async function runSafetyJobs({store,env={},fetcher=fetch,now=Date.now()}){
 if(!store)return;
 if(!safetyCapabilities(env,store).contactAlerts){await store.transaction(db=>cleanup(db,now));return;}
 // Claim before network I/O. Expired leases retry only under the gateway idempotency contract.
 const jobs=await store.transaction(db=>{cleanup(db,now);for(const j of Object.values(db.jobs))if(j.state==='queued'&&!db.accounts[j.accountId]?.contacts.some(c=>c.id===j.contactId&&c.phone===j.phone&&c.verifiedAt)){j.state='cancelled';const d=db.accounts[j.accountId]?.incidents[j.incidentId]?.deliveries.find(d=>d.jobId===j.id);if(d)d.status='cancelled'}const jobs=Object.values(db.jobs).filter(j=>((j.state==='queued'&&j.nextAt<=now)||(j.state==='sending'&&now-j.claimedAt>30000))&&j.attempts<3).slice(0,10);for(const j of jobs){j.state='sending';j.claimedAt=now;j.attempts++}return structuredClone(jobs)});
 for(const job of jobs){
  let result;try{const r=await gateway(env,'messages',{id:job.id,phone:job.phone,message:job.message,incidentId:job.incidentId,kind:job.kind},fetcher);result=r.accepted===true&&typeof r.receiptId==='string'?{status:'provider-accepted',receiptId:r.receiptId.slice(0,200)}:r.accepted===false?{status:'failed'}:{status:'unknown'}}catch{result={status:'unknown'}}
  await store.transaction(db=>{const j=db.jobs[job.id];if(!j||j.state!=='sending')return;const i=db.accounts[j.accountId]?.incidents[j.incidentId],d=i?.deliveries.find(d=>d.jobId===j.id);if(!d)return;if(['delivered','acknowledged'].includes(d.status)){j.state='done';return}d.status=result.status;d.updatedAt=now;if(result.receiptId)d.receiptId=result.receiptId;j.state=result.status==='unknown'&&j.attempts<3?'queued':'done';j.nextAt=now+Math.pow(2,j.attempts)*15000;i.events.push({at:now,status:result.status});if(i.events.length>100)i.events=i.events.slice(-100)})
 }
}
