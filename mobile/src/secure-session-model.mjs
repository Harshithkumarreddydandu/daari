/** Commit a generation pointer only after every encrypted SecureStore chunk is written. */
export function createSecureSessionStorage({secureStore,generation,origin,prefix='daari-managed-session-v1'}){
 const part=(p,i)=>`${prefix}-${p.generation}-${i}`;
 async function pointer(){try{const p=JSON.parse(await secureStore.getItemAsync(prefix)||'null');return p&&typeof p.generation==='string'&&Number.isInteger(p.count)&&p.count>=1&&p.count<=64?p:null}catch{return null}}
 async function removeParts(p){if(p)await Promise.all(Array.from({length:p.count},(_,i)=>secureStore.deleteItemAsync(part(p,i))))}
 return {
  async get(){const p=await pointer();if(!p||p.origin!==origin)return null;const parts=await Promise.all(Array.from({length:p.count},(_,i)=>secureStore.getItemAsync(part(p,i))));if(parts.some(value=>value===null))throw Error('Secure account session is incomplete. Sign out and sign in again.');return JSON.parse(parts.join(''))},
  async set(session){
   const old=await pointer(),raw=JSON.stringify(session),count=Math.ceil(raw.length/500);if(count>64)throw Error('Account session is too large for secure storage.');
   const next={generation:generation(),count,origin};
   try{for(let i=0;i<count;i++)await secureStore.setItemAsync(part(next,i),raw.slice(i*500,(i+1)*500));await secureStore.setItemAsync(prefix,JSON.stringify(next))}
   catch(e){await removeParts(next).catch(()=>{});throw e}
   await removeParts(old).catch(()=>{});
  },
  async clear(){const p=await pointer();await secureStore.deleteItemAsync(prefix);await removeParts(p)}
 };
}
