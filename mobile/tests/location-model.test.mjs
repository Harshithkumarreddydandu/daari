import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approachSummary,friendlyGpsError,locationPrecisionStatus,resolveLiveDistance} from '../src/location-model.mjs';
import {createAlarm,evaluateFix} from '../src/alarm-engine.mjs';

test('detects denied, approximate, and precise location permissions across Android and iOS',()=>{
  assert.equal(locationPrecisionStatus(null),'denied');
  assert.equal(locationPrecisionStatus({granted:false,android:{accuracy:'fine'}}),'denied');
  assert.equal(locationPrecisionStatus({granted:true,android:{accuracy:'coarse'}}),'approximate');
  assert.equal(locationPrecisionStatus({granted:true,ios:{accuracy:'reduced'}}),'approximate');
  assert.equal(locationPrecisionStatus({granted:true,android:{accuracy:'fine'}}),'precise');
  assert.equal(locationPrecisionStatus({granted:true,ios:{accuracy:'full'}}),'precise');
  assert.equal(locationPrecisionStatus({granted:true}),'precise');
});

test('resolves fresh live distance from foreground GPS or recent background fix without surfacing stale state',()=>{
  const now=100000,destination={latitude:16.5184,longitude:80.6195};
  const near={latitude:16.5284,longitude:80.6195};
  let alarm=createAlarm(destination,2000,'Vijayawada',now,'train');
  assert.equal(resolveLiveDistance(null,null,now),null);
  assert.equal(resolveLiveDistance(alarm,null,now),null);

  const fgFix={coords:{...near,accuracy:15},timestamp:now-2000};
  const liveFg=resolveLiveDistance(alarm,fgFix,now);
  assert.equal(liveFg?.source,'foreground');
  assert.ok(liveFg&&liveFg.distanceMeters>1000&&liveFg.distanceMeters<1200);

  // Foreground fix becomes stale after waking up; recent background alarm fix remains valid up to 30s.
  alarm=evaluateFix(alarm,{coords:{...near,accuracy:12},timestamp:now-5000},now-5000);
  const staleFg={coords:{...near,accuracy:15},timestamp:now-40000};
  const liveBg=resolveLiveDistance(alarm,staleFg,now);
  assert.equal(liveBg?.source,'background');
  assert.equal(liveBg?.distanceMeters,alarm.lastDistance);

  // Once both foreground and background fixes exceed 30s, no stale distance is presented as live.
  assert.equal(resolveLiveDistance(alarm,staleFg,now+30000),null);
});

test('computes honest approach status badges and bounded progress ratios',()=>{
  const destination={latitude:16.5184,longitude:80.6195};
  const alarm=createAlarm(destination,2000,'Vijayawada',100000,'bus');
  assert.equal(approachSummary(null,null,{healthy:false,reason:''}).tone,'neutral');
  assert.equal(approachSummary(alarm,null,{healthy:false,reason:'GPS missing'}).tone,'warn');
  const liveFar=approachSummary(alarm,15000,{healthy:true,reason:'On'});
  assert.equal(liveFar.tone,'live');assert.ok(liveFar.ratio>0&&liveFar.ratio<0.5);
  const near=approachSummary(alarm,2500,{healthy:true,reason:'On'});
  assert.equal(near.tone,'confirm');assert.ok(near.ratio>0.9&&near.ratio<=1);
  const triggered=approachSummary({...alarm,triggeredAt:120000,health:'triggered'},1200,{healthy:false,reason:'Requested'});
  assert.equal(triggered.tone,'alert');assert.equal(triggered.ratio,1);
});

test('formats raw native GPS errors clearly while keeping intentional permission prompts',()=>{
  assert.equal(friendlyGpsError(new Error('Allow location to detect where you are.')),'Allow location to detect where you are.');
  assert.match(friendlyGpsError(new Error("Calling the 'getCurrentPositionAsync' function has failed -> Caused by: Cannot obtain current location -> (kCLErrorDomain error 0.)")),/Waiting for GPS signal/);
  assert.match(friendlyGpsError(null),/GPS unavailable/);
});
