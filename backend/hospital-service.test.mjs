import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {handleHospitalRequest,activeHospitalPartners} from './hospital-service.mjs';
import {createFileHospitalStore} from './hospital-stores.mjs';
globalThis.crypto??=webcrypto;
const now=Date.UTC(2026,11,14),location={latitude:17.4,longitude:78.5};
const partner={id:'test-hospital',name:'Test receiving service',...location,phone:'+919000000001',verifiedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+86400000).toISOString(),alertEndpoint:'https://partner.example/alerts',tokenEnv:'TEST_PROVIDER_TOKEN'};
const secrets={HOSPITAL_ALERTS_ENABLED:'true',TEST_PROVIDER_TOKEN:'test-only-not-a-live-token'};
const request=(route,body,token)=>new Request('https://daari.test'+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
const payload={consent:true,location,capturedAt:now,accuracyMeters:20,callbackNumber:'+919000000002'};
async function fixture(run){const directory=await mkdtemp(path.join(tmpdir(),'daari-hospital-test-'));try{await run({partners:[partner],secrets,store:createFileHospitalStore(directory),now,limit:false},directory)}finally{await rm(directory,{recursive:true,force:true})}}
test('only configured, unexpired verified partners appear; no partner is fabricated',async()=>{
 assert.equal(activeHospitalPartners([partner],{},now).length,0);
 assert.equal(activeHospitalPartners([{...partner,expiresAt:new Date(now-1).toISOString()}],secrets,now).length,0);
 const response=await handleHospitalRequest(request('/api/hospitals/search',{location}),{partners:[],now,limit:false});const body=await response.json();assert.equal(body.status,'not-connected');assert.deepEqual(body.hospitals,[]);
});
test('accepted provider alerts are idempotent, authorized and do not persist location/phone',async()=>fixture(async(options,directory)=>{
 let sends=0;options.fetcher=async(url,init)=>{sends++;assert.equal(url,partner.alertEndpoint);assert.equal(init.redirect,'error');assert.equal(JSON.parse(init.body).callbackNumber,payload.callbackNumber);return Response.json({accepted:true,receiptId:'test-receipt'})};
 const ticket=await(await handleHospitalRequest(request('/api/hospitals/alert-tickets',{partnerId:partner.id}),options)).json();const route='/api/hospitals/alerts/'+ticket.requestId;
 assert.equal((await handleHospitalRequest(request(route,payload,'wrong-token'),options)).status,404);
 const first=await handleHospitalRequest(request(route,payload,ticket.token),options);assert.equal((await first.json()).status,'accepted');
 const second=await handleHospitalRequest(request(route,payload,ticket.token),options);assert.equal((await second.json()).receiptId,'test-receipt');assert.equal(sends,1);
 const status=await handleHospitalRequest(request(route,undefined,ticket.token),options);assert.equal((await status.json()).status,'accepted');
 const stored=await readFile(path.join(directory,ticket.requestId+'.json'),'utf8');assert.ok(!stored.includes(payload.callbackNumber));assert.ok(!stored.includes(String(location.latitude)));assert.ok(!stored.includes(ticket.token));
 assert.ok((await readdir(directory)).some(name=>name.endsWith('.lock')));
}));
test('no consent, stale location, expired tickets and unknown recipients never dispatch',async()=>fixture(async options=>{
 let sends=0;options.fetcher=async()=>{sends++;return Response.json({accepted:true,receiptId:'test'})};
 const ticket=await(await handleHospitalRequest(request('/api/hospitals/alert-tickets',{partnerId:partner.id}),options)).json(),route='/api/hospitals/alerts/'+ticket.requestId;
 assert.equal((await handleHospitalRequest(request(route,{...payload,consent:false},ticket.token),options)).status,400);
 assert.equal((await handleHospitalRequest(request(route,{...payload,capturedAt:now-121000},ticket.token),options)).status,400);
 assert.equal((await handleHospitalRequest(request(route,payload,ticket.token),{...options,now:now+600001})).status,410);
 assert.equal((await handleHospitalRequest(request('/api/hospitals/alert-tickets',{partnerId:'unknown'}),options)).status,503);assert.equal(sends,0);
}));
test('a timeout or unclear provider response remains unknown and is never retried',async()=>fixture(async options=>{
 let sends=0;options.fetcher=async()=>{sends++;throw Error('Connection lost after provider may have received the request')};
 const ticket=await(await handleHospitalRequest(request('/api/hospitals/alert-tickets',{partnerId:partner.id}),options)).json(),route='/api/hospitals/alerts/'+ticket.requestId;
 assert.equal((await(await handleHospitalRequest(request(route,payload,ticket.token),options)).json()).status,'unknown');
 assert.equal((await(await handleHospitalRequest(request(route,payload,ticket.token),options)).json()).status,'unknown');assert.equal(sends,1);
}));
test('concurrent requests cannot dispatch twice',async()=>fixture(async options=>{
 let sends=0;options.fetcher=async()=>{sends++;return Response.json({accepted:true,receiptId:'one'})};
 const ticket=await(await handleHospitalRequest(request('/api/hospitals/alert-tickets',{partnerId:partner.id}),options)).json(),route='/api/hospitals/alerts/'+ticket.requestId;
 await Promise.all([handleHospitalRequest(request(route,payload,ticket.token),options),handleHospitalRequest(request(route,payload,ticket.token),options)]);assert.equal(sends,1);
}));
