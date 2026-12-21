import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

async function loadAudio(native,calls){
 const source=await readFile(new URL('../src/alarm-audio.ts',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const modules={
  '../modules/daari-alarm':{__esModule:true,default:native},
  'react-native':{Platform:{OS:'android'},Vibration:{vibrate:()=>calls.push('ordinary-vibration')}},
  'expo-haptics':{notificationAsync:async()=>{calls.push('touch-haptic')},NotificationFeedbackType:{Warning:'warning'}}
 };
 const exports={};
 new Function('require','exports',compiled)(name=>{assert.ok(name in modules,`Unexpected audio dependency ${name}`);return modules[name]},exports);
 return exports;
}
test('the native alarm test is not raced by a separate touch/notification vibration waveform',async()=>{
 const calls=[];
 const audio=await loadAudio({playTestAlarm:async()=>{calls.push('native-alarm');return {audioStarted:true,vibrationStarted:true}}},calls);
 const result=await audio.playTestAlarmAudio();
 assert.equal(result.audioStarted,true);
 assert.deepEqual(calls,['native-alarm']);
});
test('a missing or rejected Android native module fails explicitly instead of claiming a silent fallback worked',async()=>{
 const calls=[];
 await assert.rejects((await loadAudio(null,calls)).playTestAlarmAudio(),/latest Daari APK/);
 await assert.rejects((await loadAudio({playTestAlarm:async()=>{throw Error('native failure')}},calls)).playTestAlarmAudio(),/could not start/);
 assert.deepEqual(calls,[]);
});
