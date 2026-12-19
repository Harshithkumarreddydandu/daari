import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

// Only resources created by this run are removed. No provider accounts or emails are used.
const suffix=randomUUID().slice(0,8),name=`daari-smoke-${suffix}`,volume=`${name}-data`;
const image=process.env.DAARI_CONTAINER_TEST_IMAGE||'daari-container-check:local';
const docker=(args,options={})=>(execFileSync('docker',args,{encoding:'utf8',timeout:30000,...options})||'').trim();
const report={checks:[]};
const passed=name=>{report.checks.push(name);console.log(`PASS ${name}`)};
let volumeCreated=false,containerCreated=false;
async function healthy(origin){
 for(let attempt=0;attempt<30;attempt++){
  try{const r=await fetch(origin+'/api/health',{signal:AbortSignal.timeout(1000)});if(r.ok){await r.text();return}}catch{}
  await delay(250);
 }
 throw Error('Container did not become healthy.');
}
const readFeedback=()=>JSON.parse(docker(['exec',name,'node','--input-type=module','-e',"import {readFile} from 'node:fs/promises'; console.log(JSON.stringify((await readFile('data/private/feedback.jsonl','utf8')).trim().split('\\n').map(line=>JSON.parse(line))))"]));
try{
 docker(['info','--format','{{.ServerVersion}}']);
 if(!process.argv.includes('--skip-build'))docker(['build','-f','deploy/Dockerfile','-t',image,'.'],{timeout:180000,stdio:'inherit'});
 passed('Deployment image available');
 docker(['volume','create',volume]);volumeCreated=true;
 docker(['run','-d','--name',name,'-p','127.0.0.1::4173','--mount',`type=volume,source=${volume},target=/app/data/private`,image]);containerCreated=true;
 const getOrigin=()=>'http://'+docker(['port',name,'4173/tcp']).split('\n')[0];
 let origin=getOrigin();
 await healthy(origin);passed('HTTP health and startup');
 assert.notEqual(docker(['exec',name,'id','-u']),'0');passed('Runs without root privileges');
 for(const path of ['/','/privacy','/support','/delete-account','/icons/icon-192.png']){
  const r=await fetch(origin+path,{signal:AbortSignal.timeout(5000)});assert.equal(r.status,200,path);await r.arrayBuffer();
 }
 passed('Public app, support, privacy, deletion and logo resources');
 const denied=await fetch(origin+'/api/cloud/account',{signal:AbortSignal.timeout(5000)});assert.ok([401,403,503].includes(denied.status));await denied.text();passed('Unconfigured account access is rejected');
 const config=await fetch(origin+'/api/public-config',{signal:AbortSignal.timeout(5000)}).then(r=>r.json());assert.equal(config.policyConfigured,false);passed('Missing operator configuration remains explicit');
 const message=`Synthetic container persistence check ${suffix}`;
 const saved=await fetch(origin+'/api/feedback',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify({category:'issue',message}),signal:AbortSignal.timeout(5000)});
 assert.equal(saved.status,201);await saved.text();assert.equal(readFeedback()[0].message,message);passed('Writable private data volume');
 docker(['restart','--time','10',name]);origin=getOrigin();await healthy(origin);assert.equal(readFeedback()[0].message,message);passed('Data survives a container restart');
 docker(['stop','--time','10',name]);assert.equal(docker(['inspect','--format','{{.State.ExitCode}}',name]),'0');passed('Graceful shutdown');
 console.log(JSON.stringify({passed:true,...report},null,2));
}finally{
 if(containerCreated)docker(['rm','-f',name]);
 if(volumeCreated)docker(['volume','rm',volume]);
}
