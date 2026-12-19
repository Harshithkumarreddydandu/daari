import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {memorySafetyStore} from './safety-store.mjs';
import {handleCloudRequest} from './cloud-service.mjs';
const token='a'.repeat(64),now=1800000000000;
const env={AI_TRIP_ENABLED:'true',OPENAI_API_KEY:'test-only',OPENAI_TRIP_MODEL:'gpt-6.1-terra'};
async function setup(){const store=memorySafetyStore();await store.transaction(db=>{db.accounts.a={id:'a',tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:now+86400000}});return store}
function request(path,body,method=body?'POST':'GET',auth=token){return new Request('https://daari.test'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth},...(body?{body:JSON.stringify(body)}:{})})}
const place={id:'one',label:'Home',destination:{latitude:17,longitude:78},radiusMeters:2000};
const provider=intent=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(intent)}]}]});
const intent={queries:['Hyderabad'],mode:'train',radiusMeters:2000,clarification:''};
test('cloud requires authentication and explicit backup consent, isolates accounts and detects conflicts',async()=>{
 const store=await setup();
 assert.equal((await handleCloudRequest(request('/api/cloud/places',null,'GET','bad'),{store,now})).status,401);
 assert.equal((await handleCloudRequest(request('/api/cloud/places',{places:[place],revision:0},'PUT'),{store,now})).status,400);
 const save=()=>handleCloudRequest(request('/api/cloud/places',{places:[{...place,medical:'must not persist'}],revision:0,consent:true},'PUT'),{store,now});
 const saved=await (await save()).json();assert.equal(saved.revision,1);assert.equal(saved.places[0].medical,undefined);
 assert.equal((await save()).status,409);
 const result=await (await handleCloudRequest(request('/api/cloud/places'),{store,now})).json();assert.equal(result.places.length,1);
 const other='b'.repeat(64);await store.transaction(db=>{db.accounts.b={id:'b',tokenHash:createHash('sha256').update(other).digest('hex'),expiresAt:now+10000}});
 assert.equal((await (await handleCloudRequest(request('/api/cloud/places',null,'GET',other),{store,now})).json()).places.length,0);
 assert.equal((await handleCloudRequest(request('/api/cloud/places'),{store,now:now+86400001})).status,401);
});
test('AI sends only consented text with structured output and grounds coordinates in real data',async()=>{
 const store=await setup();let called=0;
 const fetcher=async(url,options)=>{called++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(options.body);assert.equal(body.store,false);assert.equal(body.input,'Train to Hyderabad, 2km');assert.equal(body.location,undefined);assert.equal(body.text.format.strict,true);return Response.json(provider(intent))};
 const search=()=>[{id:'real',name:'Hyderabad',latitude:17.385,longitude:78.4867}];
 const result=await handleCloudRequest(request('/api/ai/trip',{message:'Train to Hyderabad, 2km',consent:true,location:{latitude:0,longitude:0}}),{store,now,env,fetcher,search});
 assert.equal(result.status,200);const data=await result.json();assert.equal(data.candidates[0].latitude,17.385);assert.equal(data.intent.radiusMeters,2000);assert.equal(called,1);
 assert.equal((await handleCloudRequest(request('/api/ai/trip',{message:'Train to Hyderabad',consent:false}),{store,now,env,fetcher})).status,400);assert.equal(called,1);
 assert.equal((await handleCloudRequest(request('/api/ai/trip',{message:'Train to Hyderabad',consent:true}),{store,now:now+100,env,fetcher})).status,429);assert.equal(called,1);
 const stored=await store.transaction(db=>JSON.stringify(db));assert.ok(!stored.includes('Train to Hyderabad'));assert.ok(!stored.includes('test-only'));
});
test('AI fails closed for invalid, incomplete and refused responses without fabricating places',async()=>{
 for(const output of [{status:'incomplete'}, {status:'completed',output:[{type:'message',content:[{type:'refusal'}]}]},provider({...intent,radiusMeters:1}),provider({...intent,queries:['x'.repeat(121)]})]){
  const store=await setup();const result=await handleCloudRequest(request('/api/ai/trip',{message:'Take me somewhere',consent:true}),{store,env,now,fetcher:async()=>Response.json(output)});assert.ok([422,502].includes(result.status));
 }
 const store=await setup();const result=await handleCloudRequest(request('/api/ai/trip',{message:'Hyderabad',consent:true}),{store,env,now,fetcher:async()=>Response.json(provider(intent))});assert.equal((await result.json()).candidates.length,0);
});
test('persistent deployment AI budget blocks provider calls and missing configuration is honest',async()=>{
 const store=await setup();let calls=0;const fetcher=async()=>{calls++;return new Response('',{status:500})};
 const opts={store,env:{...env,AI_DAILY_REQUEST_LIMIT:'1'},now,fetcher};
 assert.equal((await handleCloudRequest(request('/api/ai/trip',{message:'Hyderabad',consent:true}),opts)).status,503);
 assert.equal((await handleCloudRequest(request('/api/ai/trip',{message:'Hyderabad',consent:true}),{...opts,now:now+4000})).status,429);assert.equal(calls,1);
 assert.equal((await handleCloudRequest(request('/api/ai/trip',{message:'Hyderabad',consent:true}),{store,now,env:{}})).status,503);
});
