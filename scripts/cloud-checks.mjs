/** Read-only deployment checks. Never sends email, invokes a model or mutates user data. */
export async function inspectCloud(origin,{fetcher=fetch,accessToken='',allowLocal=false}={}){
 const checks=[];const add=(name,ok,detail)=>checks.push({name,ok,detail});
 let base;try{const url=new URL(origin);const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||(url.protocol!=='https:'&&!(allowLocal&&local&&url.protocol==='http:')))throw Error();base=url.origin}catch{return {ready:false,checks:[{name:'API origin',ok:false,detail:'Use a bare HTTPS origin. Local HTTP requires --allow-local.'}]}}
 async function request(path,headers={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetcher(base+path,{redirect:'error',cache:'no-store',headers,signal:controller.signal});
   const reader=response.body?.getReader(),chunks=[];let size=0;
   if(reader)for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();throw Error('Response too large')}chunks.push(value)}
   return new Response(response.body?Buffer.concat(chunks):null,{status:response.status,headers:response.headers});
  }finally{clearTimeout(timer)}
 }
 async function check(name,task){try{await task()}catch{add(name,false,'Request failed or timed out. Check the service privately; credentials and provider errors are not printed.')}}
 await check('Process health',async()=>{const r=await request('/api/health');const d=await r.json();add('Process health',r.ok&&d.status==='ok','Process response only; this does not establish provider health.')});
 await check('Managed account configuration',async()=>{const r=await request('/api/cloud/capabilities');const d=await r.json();add('Managed account configuration',r.ok&&d.authentication==='supabase-email-otp'&&d.savedPlaceBackup===true,'Managed auth and saved-place backup must be configured. No email was sent.')});
 await check('Published operator details',async()=>{const r=await request('/api/public-config');const d=await r.json();add('Published operator details',r.ok&&d.policyConfigured===true&&d.accountDeletion?.enabled===true,'Operator contact, effective date, retention and managed deletion must be configured; manual policy review is still required.')});
 for(const path of ['/privacy','/support','/delete-account'])await check(path,async()=>{const r=await request(path);add(path,r.ok&&r.headers.get('content-type')?.includes('text/html')&&!!r.headers.get('content-security-policy'),'Public HTML resource with a content security policy.')});
 await check('Unauthorized account access',async()=>{const r=await request('/api/cloud/account');add('Unauthorized account access',r.status===401,'Account endpoints must reject an unauthenticated request.')});
 if(accessToken)await check('Authenticated backup access',async()=>{const r=await request('/api/cloud/places',{Authorization:'Bearer '+accessToken});const d=await r.json();add('Authenticated backup access',r.ok&&Array.isArray(d.places)&&Number.isSafeInteger(d.revision),'Read-only account/schema check. No identity, token or destinations are printed.')});
 else add('Authenticated backup access',false,'Set DAARI_SMOKE_ACCESS_TOKEN privately to verify a staging account and migration. This check is read-only.');
 return {ready:checks.every(check=>check.ok),checks};
}
