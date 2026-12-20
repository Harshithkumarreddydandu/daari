import {test} from 'node:test';
import assert from 'node:assert/strict';
import {acceptLocationFix,followLocationTarget,liveMapPosition} from '../src/live-map-model.mjs';

const now=1800000000000;
const baseFix={coords:{latitude:17.385,longitude:78.4867,accuracy:8},timestamp:now-2000};

test('accepts monotonic valid GPS fixes and rejects malformed, future or older points',()=>{
  assert.equal(acceptLocationFix(null,baseFix,now),true);
  assert.equal(acceptLocationFix(baseFix,{coords:{latitude:17.386,longitude:78.487,accuracy:8},timestamp:now-1000},now),true);
  assert.equal(acceptLocationFix(baseFix,{coords:{latitude:17.386,longitude:78.487,accuracy:8},timestamp:now-5000},now),false);
  assert.equal(acceptLocationFix(null,{coords:{latitude:95,longitude:78.4,accuracy:8},timestamp:now},now),false);
  assert.equal(acceptLocationFix(null,{coords:{latitude:17.3,longitude:78.4,accuracy:8},timestamp:now+60000},now),false);
});

test('exposes fresh indoor and outdoor fixes for map rendering without keeping stale or extreme coarse fixes',()=>{
  const pos=liveMapPosition(baseFix,now);
  assert.deepEqual(pos?.coordinate,[78.4867,17.385]);
  assert.equal(pos?.accuracyMeters,8);
  const indoor=liveMapPosition({coords:{latitude:17.385,longitude:78.4867,accuracy:150},timestamp:now-1000},now);
  assert.equal(indoor?.accuracyMeters,150);
  assert.equal(liveMapPosition({...baseFix,timestamp:now-31000},now),null);
  assert.equal(liveMapPosition({coords:{latitude:17.385,longitude:78.4867,accuracy:2500},timestamp:now-1000},now),null);
});

test('follow mode zooms initially, tracks movement without overriding zoom, and pauses when disabled',()=>{
  assert.equal(followLocationTarget(baseFix,{enabled:false,ready:true},now),null);
  assert.equal(followLocationTarget(baseFix,{enabled:true,ready:false},now),null);

  const first=followLocationTarget(baseFix,{enabled:true,ready:true,previous:null},now);
  assert.deepEqual(first,{point:{latitude:17.385,longitude:78.4867},center:[78.4867,17.385],zoom:15});

  assert.equal(followLocationTarget(baseFix,{enabled:true,ready:true,previous:first.point},now),null);

  const moved={coords:{latitude:17.3862,longitude:78.4879,accuracy:6},timestamp:now};
  const next=followLocationTarget(moved,{enabled:true,ready:true,previous:first.point},now);
  assert.deepEqual(next,{point:{latitude:17.3862,longitude:78.4879},center:[78.4879,17.3862]});
});
