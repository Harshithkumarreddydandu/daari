import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import * as engine from '../src/alarm-engine.mjs';
import * as options from '../src/journey-options.mjs';
import * as locationModel from '../src/location-model.mjs';
import * as plan from '../src/alert-plan.mjs';
import * as asyncOperation from '../src/async-operation.mjs';
import * as alarmTestModel from '../src/alarm-test-model.mjs';

test('a stalled sharing upload cannot delay arrival notifications or ending a journey',async()=>{
 const now=Date.now(),alarm=engine.createAlarm({latitude:0,longitude:0},2000,'Test stop',now-20000,'bus');
 const storage=new Map([['daari-native-alarm-v1',JSON.stringify(alarm)]]),requests=[],archived=[];
 let task,received,running=true,releaseUpload,uploadStarted;
 const audioCalls=[];
 const started=new Promise(resolve=>{uploadStarted=resolve});
 const upload=new Promise(resolve=>{releaseUpload=resolve});
 const modules={
  './journey-sharing':{publishJourneyLocation:()=>{uploadStarted();return upload},revokeJourneyShare:async()=>{}},
  './library':{archiveJourney:async value=>{archived.push(value)}},
  '@react-native-async-storage/async-storage':{getItem:async key=>storage.get(key)??null,setItem:async(key,value)=>{storage.set(key,value)},removeItem:async key=>{storage.delete(key)}},
  'expo-location':{hasStartedLocationUpdatesAsync:async()=>running,stopLocationUpdatesAsync:async()=>{running=false}},
  'expo-task-manager':{defineTask:(_name,callback)=>{task=callback}},
  'expo-notifications':{setNotificationHandler:()=>{},addNotificationReceivedListener:callback=>{received=callback},addNotificationResponseReceivedListener:()=>({remove(){}}),getLastNotificationResponseAsync:async()=>null,scheduleNotificationAsync:async request=>{requests.push(request);return request.identifier},cancelScheduledNotificationAsync:async()=>{},dismissNotificationAsync:async()=>{},setNotificationChannelAsync:async()=>{},deleteNotificationChannelAsync:async()=>{},setNotificationCategoryAsync:async()=>{},requestPermissionsAsync:async()=>({granted:false}),AndroidImportance:{MAX:5},AndroidAudioUsage:{ALARM:4},AndroidAudioContentType:{SONIFICATION:4},AndroidNotificationVisibility:{PUBLIC:1},AndroidNotificationPriority:{MAX:2},SchedulableTriggerInputTypes:{TIME_INTERVAL:'timeInterval'}},
  'react-native':{Platform:{OS:'android'}},
  './alarm-audio':{playTestAlarmAudio:async()=>{audioCalls.push('test');return {audioStarted:true}},startLoopAlarmAudio:async()=>{audioCalls.push('loop')},stopAlarmAudio:()=>{audioCalls.push('stop')}},
  './alarm-engine.mjs':engine,'./journey-options.mjs':options,'./location-model.mjs':locationModel,'./alert-plan.mjs':plan,'./async-operation.mjs':asyncOperation,'./alarm-test-model.mjs':alarmTestModel
 };
 const source=await readFile(new URL('../src/background.ts',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const exports={};
 new Function('require','exports',compiled)(name=>{assert.ok(name in modules,`Unexpected native dependency ${name}`);return modules[name]},exports);
 const fix=(latitude,timestamp)=>({coords:{latitude,longitude:0,accuracy:10},timestamp});
 const pendingUpload=task({data:{locations:[fix(.03,now-12000)]}});
 await started;
 try{
  await asyncOperation.withTimeout(task({data:{locations:[fix(.01,now-10000),fix(.009,now-4000)]}}),1000,'Arrival was blocked by network');
  assert.equal(requests.length,6);
  received({request:{identifier:requests[0].identifier}});
  assert.equal(audioCalls.at(-1),'loop','Notification receipt must preserve the continuous arrival alarm');
  assert.equal(running,false);
  await asyncOperation.withTimeout(exports.endAlarm(),1000,'End journey was blocked by network');
  assert.equal(await exports.readAlarm(),null);
  assert.equal(archived.length,1);
  assert.equal(archived[0].notified,true);
  await assert.rejects(exports.testNotification(),/Allow notifications/);
  assert.equal(audioCalls.at(-1),'test','Native sound must still be tested when notification access is denied');
 }finally{releaseUpload();await pendingUpload}
});
