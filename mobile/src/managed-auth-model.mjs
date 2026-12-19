import {serverOrigin} from './server-origin.mjs';
const failure=(message,status)=>Object.assign(Error(message),{status});
function emailAddress(input){const value=String(input).trim().toLowerCase();if(value.length>254||!/^\S+@\S+\.\S+$/.test(value))throw Error('Enter a valid email address.');return value}
function phoneNumber(input){if(!/^\+[1-9]\d{7,14}$/.test(input))throw Error('Enter a valid phone number with its country code.');return input}
export function validatePassword(value){if(typeof value!=='string'||value.length<10||value.length>128)throw Error('Use a password with 10–128 characters.');if(!/[a-z]/.test(value)||!/[A-Z]/.test(value)||!/[0-9]/.test(value))throw Error('Include an uppercase letter, a lowercase letter and a number.');return value}
function numericCode(code){if(!/^\d{6,10}$/.test(code))throw Error('Enter the numeric verification code.');return code}
/** Supabase owns password hashing. Only access/refresh credentials enter secure storage. */
export function createManagedAuthClient({origin,key,storage,fetcher=fetch,now=Date.now}){
 const base=serverOrigin(origin);
 if(!base||typeof key!=='string'||!key.startsWith('sb_publishable_'))throw Error('Configure a Supabase HTTPS origin and a publishable key. Never use a secret key in the app.');
 let pending=Promise.resolve();
 /** @template T @param {()=>Promise<T>} task @returns {Promise<T>} */
 function serial(task){const next=pending.then(task);pending=next.catch(()=>{});return next}
 async function call(path,body,access,method='POST'){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await fetcher(base+'/auth/v1'+path,{method,redirect:'error',signal:controller.signal,headers:{apikey:key,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const data=await r.json().catch(()=>null);
   if(!r.ok){
    let message='Account request unavailable. Try again later.';
    if(r.status===429)message='Too many attempts. Please wait before trying again.';
    else if(data?.error_code==='email_not_confirmed'||data?.code==='email_not_confirmed')message='Verify your email first. Choose Email code to request a fresh code.';
    else if(path==='/verify')message='That verification code is invalid or expired. Request another code.';
    else if(path==='/token?grant_type=password')message='Email or password is incorrect. Try again or reset your password.';
    else if(data?.code==='weak_password'||data?.error_code==='weak_password')message='Choose a stronger password that meets the account password requirements.';
    else if(data?.code==='reauthentication_needed')message='Sign out and sign in again before changing your password.';
    throw failure(message,r.status);
   }
   return data;
  }catch(e){if(e.status)throw e;throw failure('Account connection unavailable. Check your connection and try again.',503)}finally{clearTimeout(timer)}
 }
 async function save(data,recoveryRequired=false){
  const expires_at=Number.isFinite(data?.expires_at)?data.expires_at:Math.floor(now()/1000)+Number(data?.expires_in);
  const user=data?.user;
  if(typeof data?.access_token!=='string'||!data.access_token||data.access_token.length>16000||typeof data.refresh_token!=='string'||!data.refresh_token||data.refresh_token.length>16000||!Number.isFinite(expires_at)||expires_at*1000<=now()||typeof user?.id!=='string'||!user.id||!(typeof user.email==='string'&&user.email||typeof user.phone==='string'&&user.phone))throw Error('Invalid account session. Try signing in again.');
  const session={access_token:data.access_token,refresh_token:data.refresh_token,expires_at,user:{id:user.id,email:user.email||'',...(user.phone?{phone:user.phone}:{})},...(recoveryRequired?{recoveryRequired:true}:{})};
  await storage.set(session);return session;
 }
 async function signedOut(){if(await storage.get())throw Error('Sign out before switching accounts.')}
 async function token(allowRecovery=false){
  let session=await storage.get();
  if(!session?.access_token||!session?.refresh_token)throw failure('Sign in to your Daari account first.',401);
  if(session.recoveryRequired&&!allowRecovery)throw failure('Finish resetting your password first.',401);
  if(session.expires_at*1000<=now()+60000){
   try{session=await save(await call('/token?grant_type=refresh_token',{refresh_token:session.refresh_token}),!!session.recoveryRequired)}
   catch(e){if(e.status===400||e.status===401)await storage.clear();throw e}
  }
  return session.access_token;
 }
 async function verify(identity,code,type,recovery=false){await signedOut();const session=await save(await call('/verify',{...identity,token:numericCode(code),type}),recovery);return session.user}
 return {
  async sendCode(email){const value=emailAddress(email);await call('/otp',{email:value,create_user:true});return value},
  verifyCode(email,code){return serial(()=>verify({email:emailAddress(email)},code,'email'))},
  signUp(email,password,name){return serial(async()=>{await signedOut();const value=emailAddress(email);validatePassword(password);const displayName=String(name||'').trim();if(displayName.length>80)throw Error('Use a name with at most 80 characters.');const data=await call('/signup',{email:value,password,data:{display_name:displayName}});if(data?.access_token)throw Error('Email confirmation must be enabled before using this signup flow. Contact support.');return value})},
  resendSignup(email){const value=emailAddress(email);return call('/resend',{email:value,type:'signup'})},
  signIn(email,password){return serial(async()=>{await signedOut();if(!password||password.length>128)throw Error('Enter your password.');return (await save(await call('/token?grant_type=password',{email:emailAddress(email),password}))).user})},
  async sendRecovery(email){const value=emailAddress(email);await call('/recover',{email:value});return value},
  verifyRecovery(email,code){return serial(()=>verify({email:emailAddress(email)},code,'recovery',true))},
  updatePassword(password){return serial(async()=>{validatePassword(password);const access=await token(true);const data=await call('/user',{password},access,'PUT');const session=await storage.get();if(!session||data?.id!==session.user.id)throw Error('Could not confirm the password change. Sign in again.');const next={...session};delete next.recoveryRequired;await storage.set(next);return next.user})},
  async sendPhoneCode(phone){const value=phoneNumber(phone);await call('/otp',{phone:value,channel:'sms',create_user:true});return value},
  verifyPhone(phone,code){return serial(()=>verify({phone:phoneNumber(phone)},code,'sms'))},
  linkPhone(phone){return serial(async()=>{const value=phoneNumber(phone);await call('/user',{phone:value},await token(),'PUT');return value})},
  verifyLinkedPhone(phone,code){return serial(async()=>{const value=phoneNumber(phone);const data=await call('/verify',{phone:value,token:numericCode(code),type:'phone_change'},await token());const current=await storage.get();const user=data?.user||data;if(!current||user?.id!==current.user.id||user?.phone!==value||!user.phone_confirmed_at)throw Error('Could not confirm your linked phone number.');await storage.set({...current,user:{...current.user,phone:value}});return value})},
  signInApple(identityToken,nonce){return serial(async()=>{await signedOut();if(!identityToken||!nonce)throw Error('Apple did not return a valid sign-in response.');return (await save(await call('/token?grant_type=id_token',{provider:'apple',id_token:identityToken,nonce}))).user})},
  exchangeAppleCode(code,verifier){return serial(async()=>{await signedOut();if(!code||!verifier)throw Error('Apple sign-in did not complete.');return (await save(await call('/token?grant_type=pkce',{auth_code:code,code_verifier:verifier}))).user})},
  appleAuthorizeUrl(redirect,challenge){const url=new URL(base+'/auth/v1/authorize');url.search=new URLSearchParams({provider:'apple',redirect_to:redirect,code_challenge:challenge,code_challenge_method:'s256'}).toString();return url.toString()},
  accessToken(){return serial(()=>token())},
  async state(){const session=await storage.get();return {user:session?.recoveryRequired?null:session?.user||null,recoveryRequired:!!session?.recoveryRequired}},
  async user(){const session=await storage.get();return session?.recoveryRequired?null:session?.user||null},
  signOut(){return serial(async()=>{let revoked=true;try{const session=await storage.get();if(session?.access_token)await call('/logout?scope=local',undefined,await token(true))}catch{revoked=false}await storage.clear();return {revoked}})},
  forget(){return serial(()=>storage.clear())}
 };
}
