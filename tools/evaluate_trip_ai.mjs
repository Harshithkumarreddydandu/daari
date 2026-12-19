// Explicit opt-in: this command makes billable provider requests only with --live.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {memorySafetyStore} from '../backend/safety-store.mjs';
import {handleCloudRequest} from '../backend/cloud-service.mjs';
import {createPlaceSearch} from '../place-search.mjs';
if(!process.argv.includes('--live')||!process.env.OPENAI_API_KEY){console.error('Requires --live and a server-side OPENAI_API_KEY. This makes 12 billable requests; use a restricted project key and billing cap.');process.exit(1)}
const cases=JSON.parse(await readFile(new URL('../data/evaluations/trip-intents.json',import.meta.url),'utf8'));
const search=createPlaceSearch(JSON.parse(await readFile(new URL('../data/india-places.json',import.meta.url),'utf8')));
const token='e'.repeat(64),store=memorySafetyStore(),now=Date.now();
await store.transaction(db=>{db.accounts.eval={id:'eval',tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:now+86400000}});
const results=[];
for(const [index,item] of cases.entries()){
 const req=new Request('https://eval.daari.test/api/ai/trip',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({message:item.message,consent:true})});
 const response=await handleCloudRequest(req,{store,search,env:{...process.env,AI_TRIP_ENABLED:'true'},now:now+index*5000});
 const data=await response.json();
 const ok=response.ok&&data.intent.mode===item.mode&&data.intent.radiusMeters===item.radiusMeters&&(item.city?data.candidates.some(p=>p.label===item.city):data.candidates.length===0)&&(!item.clarificationRequired||data.intent.clarification.trim().length>0);
 results.push({id:item.id,pass:!!ok,status:response.status,...(!ok?{actual:data}:{})});
}
console.log(JSON.stringify({model:process.env.OPENAI_TRIP_MODEL||'gpt-6.1-terra',passed:results.filter(r=>r.pass).length,total:results.length,results},null,2));
process.exitCode=results.every(r=>r.pass)?0:1;
