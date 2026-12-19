import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createManagedAuthClient} from '../src/managed-auth-model.mjs';
const now=1800000000000;
const session={access_token:'access.jwt',refresh_token:'rotating-token',expires_at:now/1000+3600,user:{id:'user-one',email:'rider@example.test'}};
function setup(fetcher,initial=null){let saved=initial;const storage={get:async()=>saved,set:async value=>{saved=value},clear:async()=>{saved=null}};return {client:createManagedAuthClient({origin:'https://identity.example.test',key:'sb_publishable_test',fetcher,storage,now:()=>now}),get:()=>saved}}
test('OTP onboarding sends only the requested email and verifies before storing credentials',async()=>{
 const calls=[];const {client,get}=setup(async(url,options)=>{calls.push({url,body:JSON.parse(options.body),headers:options.headers});return Response.json(url.endsWith('/verify')?session:{})});
 assert.equal(await client.sendCode(' Rider@Example.Test '),'rider@example.test');assert.equal(get(),null);
 assert.deepEqual(await client.verifyCode('rider@example.test','123456'),session.user);
 assert.equal(get().refresh_token,'rotating-token');assert.equal(calls[0].headers.Authorization,undefined);assert.equal(calls[0].body.create_user,true);assert.equal(calls[1].body.type,'email');
 await assert.rejects(client.verifyCode('other@example.test','123456'),/Sign out/);
});
test('concurrent calls perform one refresh and persist the rotated refresh token',async()=>{
 let calls=0;const {client,get}=setup(async(url,options)=>{calls++;assert.ok(url.endsWith('/token?grant_type=refresh_token'));assert.equal(JSON.parse(options.body).refresh_token,'rotating-token');return Response.json({...session,access_token:'new.jwt',refresh_token:'new-refresh'})},{...session,expires_at:now/1000-1});
 assert.deepEqual(await Promise.all([client.accessToken(),client.accessToken(),client.accessToken()]),['new.jwt','new.jwt','new.jwt']);assert.equal(calls,1);assert.equal(get().refresh_token,'new-refresh');
});
test('rejected refresh clears invalid credentials, but transient failures keep the session',async()=>{
 const expired={...session,expires_at:now/1000-1};
 const invalid=setup(async()=>new Response('{}',{status:400}),expired);await assert.rejects(invalid.client.accessToken());assert.equal(invalid.get(),null);
 const offline=setup(async()=>{throw Error('offline')},expired);await assert.rejects(offline.client.accessToken());assert.equal(offline.get().refresh_token,'rotating-token');
});
test('signing out offline removes this phone’s session without claiming server revocation',async()=>{
 const {client,get}=setup(async()=>{throw Error('offline')},session);assert.equal((await client.signOut()).revoked,false);assert.equal(get(),null);
});
test('secret keys, malformed URLs, invalid emails/codes and invalid sessions fail safely',async()=>{
 assert.throws(()=>createManagedAuthClient({origin:'https://a.test',key:'sb_secret_never-ship',storage:{}}),/Never use a secret/);
 const {client,get}=setup(async()=>Response.json({access_token:'incomplete'}));
 await assert.rejects(client.sendCode('not-email'));await assert.rejects(client.verifyCode('rider@example.test','bad'));await assert.rejects(client.verifyCode('rider@example.test','123456'),/Invalid account session/);assert.equal(get(),null);
});
test('password signup waits for email verification and never persists the password',async()=>{
 const calls=[];const {client,get}=setup(async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});return Response.json(url.endsWith('/verify')?session:{id:'new-user'})});
 assert.equal(await client.signUp('Rider@Example.Test','StrongPass123','Rider'),'rider@example.test');assert.equal(get(),null);
 assert.deepEqual(calls[0].body,{email:'rider@example.test',password:'StrongPass123',data:{display_name:'Rider'}});
 await client.verifyCode('rider@example.test','123456');assert.ok(!JSON.stringify(get()).includes('StrongPass123'));
});
test('password login survives a fresh client on another device and stores only session credentials',async()=>{
 for(let device=0;device<2;device++){
  const {client,get}=setup(async(url,opts)=>{assert.ok(url.endsWith('grant_type=password'));assert.equal(JSON.parse(opts.body).password,'StrongPass123');return Response.json(session)});
  assert.deepEqual(await client.signIn('rider@example.test','StrongPass123'),session.user);assert.equal(get().user.id,session.user.id);assert.equal(get().password,undefined);
 }
});
test('weak passwords and mismatched provider configuration do not save a session',async()=>{
 let calls=0;const {client,get}=setup(async()=>{calls++;return Response.json(session)});
 await assert.rejects(client.signUp('rider@example.test','short'),/10–128/);assert.equal(calls,0);
 await assert.rejects(client.signUp('rider@example.test','StrongPass123'),/confirmation must be enabled/);assert.equal(get(),null);
});
test('recovery is scoped, resumes after restart, and blocks cloud access until password is updated',async()=>{
 const calls=[];const {client,get}=setup(async(url,opts)=>{calls.push({url,...opts,body:JSON.parse(opts.body)});return Response.json(url.endsWith('/verify')?session:url.endsWith('/user')?session.user:{})});
 await client.sendRecovery('rider@example.test');await client.verifyRecovery('rider@example.test','123456');
 assert.equal(calls[1].body.type,'recovery');assert.equal(await client.user(),null);assert.equal((await client.state()).recoveryRequired,true);
 await assert.rejects(client.accessToken(),/Finish resetting/);assert.equal(get().recoveryRequired,true);
 await client.updatePassword('AnotherStrong123');assert.equal(calls[2].method,'PUT');assert.equal(calls[2].headers.Authorization,'Bearer access.jwt');assert.equal(get().recoveryRequired,undefined);assert.equal(await client.accessToken(),'access.jwt');assert.ok(!JSON.stringify(get()).includes('AnotherStrong123'));
});
test('an incorrect recovery code cannot update a password or create a session',async()=>{
 const {client,get}=setup(async()=>Response.json({message:'private provider detail'},{status:403}));
 await assert.rejects(client.verifyRecovery('rider@example.test','123456'),/invalid or expired/);assert.equal(get(),null);await assert.rejects(client.updatePassword('AnotherStrong123'),/Sign in/);
});
test('phone-only accounts are securely persisted and use SMS verification',async()=>{
 const calls=[];const phoneSession={...session,user:{id:'phone-user',phone:'+919876543210'}};
 const {client,get}=setup(async(url,opts)=>{calls.push(JSON.parse(opts.body));return Response.json(url.endsWith('/verify')?phoneSession:{})});
 await client.sendPhoneCode('+919876543210');const user=await client.verifyPhone('+919876543210','123456');assert.equal(user.phone,'+919876543210');assert.equal(user.email,'');assert.equal(calls[0].channel,'sms');assert.equal(calls[1].type,'sms');assert.equal(get().user.id,'phone-user');await assert.rejects(client.sendPhoneCode('9876543210'),/country code/);
});
test('linking a verified phone keeps the existing account ID and requires provider confirmation',async()=>{
 const calls=[];const {client,get}=setup(async(url,opts)=>{calls.push({url,...opts,body:JSON.parse(opts.body)});return Response.json(url.endsWith('/verify')?{user:{...session.user,phone:'+919876543210',phone_confirmed_at:'2026-12-18'}}:session.user)},session);
 await client.linkPhone('+919876543210');assert.equal(calls[0].method,'PUT');await client.verifyLinkedPhone('+919876543210','123456');assert.equal(calls[1].body.type,'phone_change');assert.equal(get().user.id,session.user.id);assert.equal(get().user.phone,'+919876543210');
});
test('Apple token exchange passes nonce and saves the provider-verified session only',async()=>{
 const {client,get}=setup(async(url,opts)=>{assert.ok(url.endsWith('grant_type=id_token'));assert.deepEqual(JSON.parse(opts.body),{provider:'apple',id_token:'signed.apple.token',nonce:'raw-nonce'});return Response.json(session)});
 await client.signInApple('signed.apple.token','raw-nonce');assert.equal(get().user.id,session.user.id);assert.ok(!JSON.stringify(get()).includes('signed.apple.token'));
});
test('Apple browser sign-in uses PKCE and sends the verifier only to the token endpoint',async()=>{
 const {client}=setup(async(url,opts)=>{assert.ok(url.endsWith('grant_type=pkce'));assert.deepEqual(JSON.parse(opts.body),{auth_code:'one-use-code',code_verifier:'private-verifier'});return Response.json(session)});
 const url=new URL(client.appleAuthorizeUrl('daari://auth/callback?flow=random','public-challenge'));assert.equal(url.searchParams.get('code_challenge_method'),'s256');assert.equal(url.searchParams.has('code_verifier'),false);await client.exchangeAppleCode('one-use-code','private-verifier');
});
test('provider errors are redacted and signup resend never changes an email identity',async()=>{
 const {client}=setup(async(url,opts)=>{assert.deepEqual(JSON.parse(opts.body),{email:'rider@example.test',type:'signup'});return Response.json({message:'internal-secrets'},{status:429})});await assert.rejects(client.resendSignup('rider@example.test'),e=>!e.message.includes('internal-secrets')&&e.status===429);
});
