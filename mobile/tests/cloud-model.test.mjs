import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cloudPlaces,validTripIntent} from '../src/cloud-model.mjs';
test('cloud saved destinations are bounded and stripped of unrelated data',()=>{
 const p={id:'one',label:'Home',destination:{latitude:17,longitude:78,accuracy:5},radiusMeters:2000,profile:{medical:'private'}};
 assert.deepEqual(cloudPlaces([p]),[{id:'one',label:'Home',destination:{latitude:17,longitude:78},radiusMeters:2000,travelMode:'other'}]);
 assert.throws(()=>cloudPlaces([p,p]));assert.throws(()=>cloudPlaces([{...p,radiusMeters:1}]));assert.throws(()=>cloudPlaces([{...p,id:'x'.repeat(201)}]));
});
test('AI drafts must satisfy app distance and mode constraints',()=>{
 const draft={queries:['Hyderabad'],mode:'train',radiusMeters:2000,clarification:''};assert.equal(validTripIntent(draft),true);assert.equal(validTripIntent({...draft,radiusMeters:null}),true);assert.equal(validTripIntent({...draft,radiusMeters:1}),false);assert.equal(validTripIntent({...draft,mode:'flight'}),false);
});
