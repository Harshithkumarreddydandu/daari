import {test} from 'node:test';import assert from 'node:assert/strict';import {journeyState,places,stops,planJourney} from './route.mjs';
test('journey transitions include early warning, arrival and missed stop',()=>{assert.equal(journeyState(0,6),'travelling');assert.equal(journeyState(4,6),'approaching');assert.equal(journeyState(6,6),'arrived');assert.equal(journeyState(7,6),'missed');});
test('every selectable destination has a valid stop',()=>{for(const p of places)assert.ok(p.end>=0&&p.end<stops.length);});
test('invalid journey positions are rejected',()=>assert.throws(()=>journeyState(-1,6)));

test('all distinct stop pairs produce ordered journeys and correct arrival',()=>{for(let start=0;start<stops.length;start++)for(let end=0;end<stops.length;end++){if(start===end)continue;const route=planJourney(start,end);assert.equal(route.stops[0],stops[start]);assert.equal(route.stops.at(-1),stops[end]);assert.equal(route.intervals,Math.abs(end-start));assert.equal(journeyState(route.intervals,route.intervals),'arrived');assert.equal(journeyState(route.intervals+1,route.intervals),'missed');}});
test('unsupported and same-stop routes are rejected',()=>{for(const pair of [[0,0],[-1,2],[1,7],[NaN,2],[0,1.5]])assert.throws(()=>planJourney(...pair));});

import {readStored,writeStored,validProgress,cleanHistory} from './storage.mjs';
test('corrupt or blocked browser storage degrades safely',()=>{
  assert.deepEqual(readStored({getItem:()=>'{bad'},'key',[]),[]);
  assert.equal(readStored(undefined,'key','fallback'),'fallback');
  assert.equal(writeStored(undefined,'key',{}),false);
});
test('history rejects invalid routes, progress, dates and bounds retained records',()=>{
  const record={start:0,destination:6,position:6,status:'arrived',endedAt:Date.now()};
  assert.equal(validProgress(record),true);
  assert.equal(validProgress({...record,position:8}),false);
  assert.equal(validProgress({...record,destination:0}),false);
  assert.equal(cleanHistory([record,{...record,endedAt:1e20},{...record,start:-1}]).length,1);
  assert.equal(cleanHistory(Array(30).fill(record)).length,20);
});
