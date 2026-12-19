import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLibrary} from '../src/library-model.mjs';
const place={id:'home',label:'Home',destination:{latitude:17.4,longitude:78.5},radiusMeters:1000};
test('recovers corrupted library and filters malformed destinations without losing valid entries',()=>{
  assert.deepEqual(parseLibrary('{broken'),{places:[],journeys:[]});
  const result=parseLibrary(JSON.stringify({version:1,places:[place,{...place,destination:{latitude:999,longitude:0}},null],journeys:[]}));
  assert.deepEqual(result.places,[place]);
});
test('rejects invalid history outcomes and timestamps and bounds retained journeys',()=>{
  const journey={...place,startedAt:1000,endedAt:2000,outcome:'alert-delivered'};
  const journeys=[{...journey,endedAt:1},{...journey,outcome:'arrived'},...Array.from({length:70},(_,i)=>({...journey,id:String(i)}))];
  const result=parseLibrary(JSON.stringify({version:1,places:[],journeys}));
  assert.equal(result.journeys.length,50);assert.equal(result.journeys[0].id,'0');
});
