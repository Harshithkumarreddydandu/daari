import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAlertKm,validAlertDistance} from '../src/alert-distance.mjs';
import {createAlarm,parseAlarm} from '../src/alarm-engine.mjs';
import {parseLibrary} from '../src/library-model.mjs';
test('custom kilometres convert to metres without accepting malformed or unsupported values',()=>{
 for(const [text,metres] of [['0.5',500],['2',2000],['3.5',3500],['3,5',3500],['10',10000],['100',100000]])assert.equal(parseAlertKm(text),metres);
 for(const text of ['', '0','0.49','100.1','-2','1e2','Infinity','NaN','2km'])assert.equal(parseAlertKm(text),null);
});
test('custom distances survive alarm and saved-destination persistence',()=>{
 const point={latitude:51.5316,longitude:-.1236};
 for(const radius of [500,3500,10000,100000]){
  const alarm=createAlarm(point,radius,'Destination',100000,'train');assert.equal(parseAlarm(JSON.stringify(alarm)).radiusMeters,radius);
  const saved={id:'saved',label:'Destination',destination:point,radiusMeters:radius};
  assert.equal(parseLibrary(JSON.stringify({version:1,places:[saved],journeys:[]})).places[0].radiusMeters,radius);
 }
 assert.equal(validAlertDistance(Infinity),false);assert.equal(validAlertDistance(100001),false);
 assert.throws(()=>createAlarm(point,100001,'Destination',100000));
});
