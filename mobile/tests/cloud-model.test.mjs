import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cloudBackupBannerState,cloudPlaces,validTripIntent} from '../src/cloud-model.mjs';
test('cloud saved destinations are bounded and stripped of unrelated data',()=>{
 const p={id:'one',label:'Home',destination:{latitude:17,longitude:78,accuracy:5},radiusMeters:2000,profile:{medical:'private'}};
 assert.deepEqual(cloudPlaces([p]),[{id:'one',label:'Home',destination:{latitude:17,longitude:78},radiusMeters:2000,travelMode:'other'}]);
 assert.throws(()=>cloudPlaces([p,p]));assert.throws(()=>cloudPlaces([{...p,radiusMeters:1}]));assert.throws(()=>cloudPlaces([{...p,id:'x'.repeat(201)}]));
});
test('AI drafts must satisfy app distance and mode constraints',()=>{
 const draft={queries:['Hyderabad'],mode:'train',radiusMeters:2000,clarification:''};assert.equal(validTripIntent(draft),true);assert.equal(validTripIntent({...draft,radiusMeters:null}),true);assert.equal(validTripIntent({...draft,radiusMeters:1}),false);assert.equal(validTripIntent({...draft,mode:'flight'}),false);
});
test('cross-device cloud backup banner distinguishes ready backups, empty cloud, 503 setup, and offline errors',()=>{
 assert.equal(cloudBackupBannerState({checking:true}).tone,'loading');
 const ready=cloudBackupBannerState({localCount:0,backup:{places:[{id:'one'}],updatedAt:'2026-12-19T12:00:00Z'}});
 assert.equal(ready.tone,'ready');
 assert.match(ready.title,/1 saved destination/);
 assert.match(ready.detail,/0 destinations/);
 const localOnly=cloudBackupBannerState({localCount:2,backup:{places:[],updatedAt:null}});
 assert.equal(localOnly.tone,'empty');
 assert.match(localOnly.detail,/2 saved destinations/);
 const emptyBoth=cloudBackupBannerState({localCount:0,backup:{places:[],updatedAt:null}});
 assert.equal(emptyBoth.tone,'empty');
 assert.match(emptyBoth.title,/connected/);
 const pending=cloudBackupBannerState({errorStatus:503});
 assert.equal(pending.tone,'warning');
 assert.match(pending.title,/awaiting setup/);
 const offline=cloudBackupBannerState({errorStatus:0});
 assert.equal(offline.tone,'muted');
 assert.match(offline.title,/unavailable/);
});
