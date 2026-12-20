import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMonitorLifecycle} from '../src/monitor-lifecycle.mjs';
test('duplicate starts are blocked and every sensor resource is released once',()=>{
 const life=createMonitorLifecycle(),token=life.begin(),removed=[];
 assert.equal(life.begin(),null);
 life.register(token,()=>removed.push('location'));life.register(token,()=>removed.push('motion'));
 life.stop();life.stop();assert.deepEqual(removed,['motion','location']);assert.equal(life.current(token),false);
});
test('a native subscription arriving after shutdown is immediately removed',async()=>{
 const life=createMonitorLifecycle(),token=life.begin();let removed=0,resolve;
 const pending=new Promise(r=>{resolve=r});
 const setup=pending.then(()=>life.register(token,()=>removed++));
 life.stop();resolve();assert.equal(await setup,false);assert.equal(removed,1);
});
test('stale startup cleanup cannot stop a later monitoring session',()=>{
 const life=createMonitorLifecycle(),old=life.begin();life.stop();const next=life.begin();let released=0;
 life.register(next,()=>released++);life.stop(old);assert.equal(life.current(next),true);assert.equal(released,0);
 life.stop(next);assert.equal(released,1);
});
test('one failing native cleanup does not leave other sensors running',()=>{
 const life=createMonitorLifecycle(),token=life.begin();let removed=0;
 life.register(token,()=>removed++);life.register(token,()=>{throw Error('Native cleanup failed')});
 life.stop();assert.equal(removed,1);assert.equal(life.current(token),false);
});
