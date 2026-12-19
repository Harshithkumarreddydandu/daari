import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSecureSessionStorage} from '../src/secure-session-model.mjs';
test('large sessions are chunked, a failed refresh write preserves the last session, and deletion removes chunks',async()=>{
 const map=new Map();let failAt=Infinity,writes=0,generation=0;
 const secureStore={getItemAsync:async key=>map.get(key)??null,setItemAsync:async(key,value)=>{if(++writes===failAt)throw Error('disk full');assert.ok(value.length<=2048);map.set(key,value)},deleteItemAsync:async key=>{map.delete(key)}};
 const storage=createSecureSessionStorage({secureStore,generation:()=>String(++generation),origin:'https://identity.test'});
 const initial={access_token:'a'.repeat(2500),refresh_token:'old-refresh'};await storage.set(initial);assert.deepEqual(await storage.get(),initial);
 failAt=writes+2;await assert.rejects(storage.set({...initial,refresh_token:'new-refresh'}));assert.deepEqual(await storage.get(),initial);
 failAt=Infinity;await storage.set({...initial,refresh_token:'new-refresh'});assert.equal((await storage.get()).refresh_token,'new-refresh');assert.ok([...map.keys()].every(k=>!k.includes('-1-')));
 const other=createSecureSessionStorage({secureStore,generation:()=>String(++generation),origin:'https://different-project.test'});assert.equal(await other.get(),null);
 await storage.clear();assert.equal(map.size,0);
});
