import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withTimeout} from '../src/async-operation.mjs';
test('a stalled native request times out and does not prevent a subsequent request',async()=>{
 await assert.rejects(withTimeout(new Promise(()=>{}),10,'Location timed out'),/Location timed out/);
 assert.equal(await withTimeout(Promise.resolve('new location'),1000,'timeout'),'new location');
});
test('native errors survive the timeout wrapper',async()=>{
 await assert.rejects(withTimeout(Promise.reject(new Error('Permission denied')),1000,'timeout'),/Permission denied/);
});
