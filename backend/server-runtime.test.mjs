import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
test('server exposes release resources on an ephemeral port and drains on SIGTERM',async()=>{
 const child=spawn(process.execPath,['server.mjs'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,HOST:'127.0.0.1',PORT:'0',SAFETY_ENCRYPTION_KEY:'',SUPABASE_URL:'',SUPABASE_SECRET_KEY:''},stdio:['ignore','pipe','pipe']});
 const exited=once(child,'exit');let output='';
 try{
  const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server did not start in time')),8000);child.stdout.on('data',chunk=>{output+=chunk;const match=/Daari: http:\/\/localhost:(\d+)/.exec(output);if(match){clearTimeout(timer);resolve(Number(match[1]))}});child.once('error',e=>{clearTimeout(timer);reject(e)})});
  const base=`http://127.0.0.1:${port}`;
  for(const path of ['/delete-account','/privacy','/support']){const r=await fetch(base+path);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.ok(r.headers.get('content-security-policy').includes("frame-ancestors 'none'"));await r.text()}
  const privateFile=await fetch(base+'/.env');assert.equal(privateFile.status,404);await privateFile.text();
  child.kill('SIGTERM');const [code,signal]=await exited;assert.equal(signal,null);assert.equal(code,0);
 }finally{if(child.exitCode===null&&!child.killed)child.kill('SIGKILL')}
});
