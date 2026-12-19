import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAlarm,evaluateFix,distanceMeters} from '../src/alarm-engine.mjs';
const destination={latitude:12.9716,longitude:77.5946},now=100000;
const initial=()=>createAlarm(destination,1000,'Destination',now);
const fix=(timestamp,accuracy=15,coords=destination)=>({coords:{...coords,accuracy},timestamp});
test('requires two trustworthy inside-zone fixes separated by five seconds',()=>{
  let alarm=evaluateFix(initial(),fix(now),now);assert.equal(alarm.triggeredAt,null);
  alarm=evaluateFix(alarm,fix(now+1000),now+1000);assert.equal(alarm.triggeredAt,null);
  alarm=evaluateFix(alarm,fix(now+6000),now+6000);assert.equal(alarm.triggeredAt,now+6000);
  assert.deepEqual(evaluateFix(alarm,fix(now+12000),now+12000),alarm);
});
test('rejects stale, future, duplicate and inaccurate fixes',()=>{
  assert.equal(evaluateFix(initial(),fix(now-40000),now).health,'stale');
  assert.equal(evaluateFix(initial(),fix(now+6000),now).health,'stale');
  assert.equal(evaluateFix(initial(),fix(now,250),now).health,'inaccurate');
  assert.equal(evaluateFix(initial(),fix(now,null),now).health,'inaccurate');
  const alarm=evaluateFix(initial(),fix(now),now);assert.deepEqual(evaluateFix(alarm,fix(now),now),alarm);
});
test('outside-zone and imprecise fixes reset pending arrival confirmation',()=>{
  let alarm=evaluateFix(initial(),fix(now),now);
  alarm=evaluateFix(alarm,fix(now+5000,20,{latitude:13.1,longitude:77.6}),now+5000);assert.equal(alarm.insideCount,0);
  alarm=evaluateFix(alarm,fix(now+10000),now+10000);assert.equal(alarm.triggeredAt,null);
  alarm=evaluateFix(alarm,fix(now+15000,500),now+15000);assert.equal(alarm.insideCount,0);
});
test('distance and coordinate validation apply outside the Hyderabad sample',()=>{
  assert.equal(distanceMeters(destination,destination),0);
  assert.ok(distanceMeters(destination,{latitude:19.076,longitude:72.8777})>800000);
  assert.throws(()=>createAlarm({latitude:91,longitude:0},1000,'Bad',now));
  assert.throws(()=>createAlarm(destination,100,'Bad',now));
});

test('an invalid future timestamp cannot block subsequent valid fixes',()=>{
  const alarm=evaluateFix(initial(),fix(now+100000000),now);
  assert.equal(alarm.lastTimestamp,0);
  assert.equal(evaluateFix(alarm,fix(now),now).health,'confirming');
});

test('restores valid initial, confirming and triggered alarms and rejects corrupt states',async()=>{
 const {parseAlarm}=await import('../src/alarm-engine.mjs');
 for(const alarm of [initial(),evaluateFix(initial(),fix(now),now),evaluateFix(evaluateFix(initial(),fix(now),now),fix(now+6000),now+6000)])assert.deepEqual(parseAlarm(JSON.stringify(alarm)),JSON.parse(JSON.stringify(alarm)));
 for(const patch of [{notified:true},{lastFixAt:now,lastDistance:null},{insideCount:-1},{insideSince:now,insideCount:0},{insideSince:now,insideCount:1},{health:'triggered'},{health:'invented'},{triggeredAt:now-1},{armedAt:null},{label:''}])assert.equal(parseAlarm(JSON.stringify({...initial(),...patch})),null);
 assert.equal(parseAlarm('{'),null);assert.equal(parseAlarm(null),null);
});

test('bus and train approaches alert before reaching the selected stop/station and latch once',async()=>{
 const {journeyModes}=await import('../src/journey-options.mjs');
 for(const mode of ['bus','train']){
  const target={latitude:15.5,longitude:80},radius=journeyModes[mode].defaultRadius;
  let a=createAlarm(target,radius,'Selected stop',now,mode);
  const north=metres=>({latitude:target.latitude+metres/111195,longitude:target.longitude});
  const locations=[radius+500,radius-200,radius-400];
  for(const [i,metres]of locations.entries())a=evaluateFix(a,{coords:{...north(metres),accuracy:15},timestamp:now+i*5000},now+i*5000);
  assert.equal(a.travelMode,mode);assert.ok(a.triggeredAt);assert.ok(a.lastDistance>0);assert.ok(a.lastDistance<radius);
  assert.equal(evaluateFix(a,{coords:{...target,accuracy:10},timestamp:now+20000},now+20000),a);
 }
});
test('restores both journey types, accepts legacy alarms, and rejects unknown travel modes',async()=>{
 const {parseAlarm}=await import('../src/alarm-engine.mjs');
 for(const mode of ['bus','train'])assert.equal(parseAlarm(JSON.stringify(createAlarm(destination,1000,'Stop',now,mode))).travelMode,mode);
 const legacy=initial();delete legacy.travelMode;assert.ok(parseAlarm(JSON.stringify(legacy)));
 assert.equal(parseAlarm(JSON.stringify({...initial(),travelMode:'aircraft'})),null);
});
test('train sends a get-ready stage before the selected my-stop zone',()=>{
 const train={...createAlarm(destination,1000,'Ongole → Vijayawada',now,'train'),prepRadiusMeters:5000,prepTriggeredAt:null,prepNotified:false,prepInsideSince:null,prepInsideCount:0};
 const north=metres=>({latitude:destination.latitude+metres/111195,longitude:destination.longitude});
 let alarm=evaluateFix(train,fix(now,15,north(4000)),now);
 assert.equal(alarm.prepTriggeredAt,null);
 alarm=evaluateFix(alarm,fix(now+6000,15,north(4000)),now+6000);
 assert.ok(alarm.prepTriggeredAt);
 assert.equal(alarm.triggeredAt,null);
 alarm=evaluateFix(alarm,fix(now+12000,15,north(500)),now+12000);
 alarm=evaluateFix(alarm,fix(now+18000,15,north(500)),now+18000);
 assert.ok(alarm.triggeredAt);
 assert.equal(alarm.prepNotified,false);
});

test('train get-ready confirmation resets after leaving the zone or an untrustworthy fix',()=>{
 const north=metres=>({latitude:destination.latitude+metres/111195,longitude:destination.longitude});
 for(const kind of ['outside','inaccurate','stale']){
  let alarm=evaluateFix({...createAlarm(destination,1000,'Station',now,'train'),prepRadiusMeters:5000,prepTriggeredAt:null,prepNotified:false,prepInsideSince:null,prepInsideCount:0},fix(now,15,north(4000)),now);
  alarm=evaluateFix(alarm,fix(now+1000,kind==='inaccurate'?500:15,north(kind==='outside'?6000:4000)),kind==='stale'?now+40000:now+1000);
  assert.equal(alarm.prepInsideSince,null);
  assert.equal(alarm.prepInsideCount,0);
  alarm=evaluateFix(alarm,fix(now+45000,15,north(4000)),now+45000);
  assert.equal(alarm.prepTriggeredAt,null);
  alarm=evaluateFix(alarm,fix(now+51000,15,north(4000)),now+51000);
  assert.equal(alarm.prepTriggeredAt,now+51000);
 }
});
