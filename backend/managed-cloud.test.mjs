import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleCloudRequest,cloudCapabilities} from './cloud-service.mjs';
const user={id:'11111111-1111-4111-8111-111111111111',email:'rider@example.test',email_confirmed_at:'2026-12-18T00:00:00Z'};
const env={SUPABASE_URL:'https://identity.example.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',SUPABASE_SECRET_KEY:'sb_secret_server-only',AI_TRIP_ENABLED:'true',OPENAI_API_KEY:'model-secret'};
const req=(path,body,method=body?'POST':'GET')=>new Request('https://daari.test'+path,{method,headers:{Authorization:'Bearer user.jwt','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
test('managed accounts enable cloud without a local file store and use a verified remote identity',async()=>{
 assert.equal(cloudCapabilities(env).authentication,'supabase-email-otp');assert.equal(cloudCapabilities(env).storage,true);
 const r=await handleCloudRequest(req('/api/cloud/places'),{env,fetcher:async(url,options)=>{
  assert.equal(options.headers.apikey,'sb_publishable_test');assert.equal(options.headers.Authorization,'Bearer user.jwt');
  if(url.endsWith('/auth/v1/user'))return Response.json(user);
  assert.ok(url.includes('user_id=eq.'+user.id));return Response.json([]);
 }});assert.deepEqual(await r.json(),{places:[],revision:0,updatedAt:null});
 const denied=await handleCloudRequest(req('/api/cloud/places'),{env,fetcher:async()=>new Response('{}',{status:401})});assert.equal(denied.status,401);
});
test('account deletion targets only the authenticated user and keeps the secret server-side',async()=>{
 const calls=[];const r=await handleCloudRequest(req('/api/cloud/account',{confirm:true,userId:'attacker-controlled'},'DELETE'),{env,fetcher:async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('/auth/v1/user')?user:{})}});
 assert.equal(r.status,200);assert.equal(calls[1].url,'https://identity.example.test/auth/v1/admin/users/'+user.id);assert.equal(calls[1].options.headers.apikey,'sb_secret_server-only');assert.equal(calls[1].options.headers.Authorization,undefined);assert.equal((await r.text()).includes('sb_secret'),false);
 const denied=await handleCloudRequest(req('/api/cloud/account',{},'DELETE'),{env,fetcher:async()=>Response.json(user)});assert.equal(denied.status,400);
});
test('database conflicts and AI quota failures preserve status codes without exposing provider details',async()=>{
 const fetcher=code=>async url=>url.endsWith('/auth/v1/user')?Response.json(user):Response.json({code,message:'internal-secret-details'},{status:400});
 const place={id:'one',label:'Home',destination:{latitude:17,longitude:78},radiusMeters:2000};
 const conflict=await handleCloudRequest(req('/api/cloud/places',{places:[place],revision:0,consent:true},'PUT'),{env,fetcher:fetcher('PT409')});assert.equal(conflict.status,409);assert.ok(!(await conflict.text()).includes('internal-secret'));
 const quota=await handleCloudRequest(req('/api/ai/trip',{message:'Train to Hyderabad',consent:true}),{env,fetcher:fetcher('PT429')});assert.equal(quota.status,429);
});
test('managed AI reserves a database quota before inference and never sends identity secrets to the model',async()=>{
 const calls=[];const r=await handleCloudRequest(req('/api/ai/trip',{message:'Train to Hyderabad',consent:true}),{env,search:()=>[{id:'city',name:'Hyderabad',latitude:17,longitude:78}],fetcher:async(url,options)=>{
  calls.push(url);
  if(url.endsWith('/auth/v1/user'))return Response.json(user);
  if(url.endsWith('/rpc/daari_reserve_ai')){assert.equal(JSON.parse(options.body).p_user_id,user.id);assert.equal(options.headers.apikey,'sb_secret_server-only');return Response.json(null)}
  assert.equal(options.headers.Authorization,'Bearer model-secret');assert.ok(!options.body.includes('rider@example.test'));assert.ok(!options.body.includes('user.jwt'));return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({queries:['Hyderabad'],mode:'train',radiusMeters:null,clarification:''})}]}]});
 }});assert.equal(r.status,200);assert.ok(calls[1].endsWith('/rpc/daari_reserve_ai'));assert.equal(calls[2],'https://api.openai.com/v1/responses');
});
test('verified phone-only users own cloud backups while unverified and anonymous identities are rejected',async()=>{
 const phoneUser={id:user.id,phone:'+919876543210',phone_confirmed_at:'2026-12-18T00:00:00Z'};
 for(const [identity,status] of [[phoneUser,200],[{...phoneUser,phone_confirmed_at:null},401],[{...phoneUser,is_anonymous:true},401],[{id:user.id,email:'unverified@example.test'},401]]){
  const result=await handleCloudRequest(req('/api/cloud/places'),{env,fetcher:async url=>Response.json(url.endsWith('/auth/v1/user')?identity:[])});assert.equal(result.status,status);
 }
 const account=await handleCloudRequest(req('/api/cloud/account'),{env,fetcher:async()=>Response.json(phoneUser)});const data=await account.json();assert.equal(data.phone,phoneUser.phone);assert.equal(data.id,user.id);
});
