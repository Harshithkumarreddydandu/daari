import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCoordinates,plannedDistance,addressLabel} from '../src/place-search.mjs';
import {createAlarm,evaluateFix,parseAlarm,distanceMeters} from '../src/alarm-engine.mjs';
import {journeyModes} from '../src/journey-options.mjs';
import {arrivalRequests} from '../src/alert-plan.mjs';
const now=100000;
test('global coordinates include western/southern hemispheres and reject malformed locations',()=>{
 for(const p of [{latitude:37.421998,longitude:-122.084},{latitude:-33.8688,longitude:151.2093},{latitude:51.5074,longitude:-.1278},{latitude:0,longitude:0}])assert.deepEqual(parseCoordinates(`${p.latitude}, ${p.longitude}`),p);
 for(const text of ['91, 0','0, 181','London','1,2,3','NaN, 0'])assert.equal(parseCoordinates(text),null);
 assert.equal(plannedDistance(null,{latitude:0,longitude:0}),null);
});
test('global distance handles hemispheres and the date line without country filtering',()=>{
 const london={latitude:51.5074,longitude:-.1278},sydney={latitude:-33.8688,longitude:151.2093};
 assert.ok(plannedDistance(london,sydney)>16900000&&plannedDistance(london,sydney)<17100000);
 assert.ok(distanceMeters({latitude:0,longitude:179.9},{latitude:0,longitude:-179.9})<23000);
 assert.ok(plannedDistance({latitude:15.4977,longitude:80.0568},{latitude:16.5184,longitude:80.6195})<129000);
});
test('every travel type defaults to a 2 km alarm and accepts GPS worldwide',()=>{
 for(const [mode,point] of [['train',{latitude:51.5074,longitude:-.1278}],['bus',{latitude:-33.8688,longitude:151.2093}],['other',{latitude:37.421998,longitude:-122.084}]]){
  assert.equal(journeyModes[mode].defaultRadius,2000);
  let alarm=createAlarm(point,2000,'My destination',now,mode);
  assert.equal(alarm.prepRadiusMeters,undefined);
  const location=(offset,t)=>({coords:{latitude:point.latitude+offset/111195,longitude:point.longitude,accuracy:10},timestamp:t});
  alarm=evaluateFix(alarm,location(2500,now),now);assert.equal(alarm.triggeredAt,null);
  alarm=evaluateFix(alarm,location(1800,now+5000),now+5000);assert.equal(alarm.triggeredAt,null);
  alarm=evaluateFix(alarm,location(1700,now+11000),now+11000);assert.equal(alarm.triggeredAt,now+11000);
  assert.ok(parseAlarm(JSON.stringify(alarm)));
 }
});
test('result labels include actual region/country rather than repeating an ambiguous query',()=>{
 assert.equal(addressLabel({name:'Richmond',city:'Richmond',region:'Virginia',country:'United States'},'richmond'),'Richmond, Virginia, United States');
 assert.equal(addressLabel(null,'Unresolved map point'),'Unresolved map point');
});
test('six bounded reminder requests use distinct stable IDs for cancellation',()=>{
 const plan=arrivalRequests('journey-1');assert.deepEqual(plan.map(p=>p.seconds),[0,10,20,30,40,50]);
 assert.equal(new Set(plan.map(p=>p.identifier)).size,6);assert.deepEqual(arrivalRequests('journey-1'),plan);
 assert.ok(arrivalRequests('journey-2').every(p=>!plan.some(old=>old.identifier===p.identifier)));
});
