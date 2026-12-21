import {test} from 'node:test';
import assert from 'node:assert/strict';
import {alarmTestSummary,alarmTestBlocker,notificationAlarmMode} from '../src/alarm-test-model.mjs';

test('a muted alarm or rejected playback cannot pass the journey sound test',()=>{
 assert.match(alarmTestBlocker({alarmVolume:0,audioStarted:true}),/volume is 0/);
 assert.match(alarmTestBlocker({alarmVolume:7,audioStarted:false}),/did not start/);
 assert.equal(alarmTestBlocker({alarmVolume:7,audioStarted:true}),null);
 // iOS reports output volume without the Android playback fields.
 assert.equal(alarmTestBlocker({alarmVolume:50}),null);
});
test('diagnostics distinguish accepted requests from physical sound and vibration',()=>{
 const summary=alarmTestSummary({audioStarted:true,alarmVolume:7,alarmMaxVolume:15,hasVibrator:true,vibrationStarted:true,audioFocusGranted:false,interruptionFilter:2,batteryUnrestricted:false});
 assert.match(summary,/actually hear/);
 assert.match(summary,/7 \/ 15/);
 assert.match(summary,/Check that you can feel/);
 assert.match(summary,/Audio focus was unavailable/);
 assert.match(summary,/Do Not Disturb/);
 assert.match(summary,/Samsung/);
 assert.doesNotMatch(summary,/successfully delivered/);
});
test('hardware and playback failures give actionable diagnostics without claiming a successful test',()=>{
 assert.match(alarmTestSummary({audioStarted:false,alarmVolume:0,hasVibrator:false}),/could not start/);
 assert.match(alarmTestSummary({audioStarted:false,alarmVolume:0,hasVibrator:false}),/no vibration motor/);
 assert.match(alarmTestSummary({hasVibrator:true,vibrationStarted:false}),/rejected/);
 assert.match(alarmTestSummary(null),/Confirm/);
});
test('arrival delivery and reminders keep the continuous alarm rather than replacing it with a test chime',()=>{
 for(const id of ['daari-arrival-trip','daari-arrival-trip-reminder-1','daari-arrival-trip-reminder-5'])assert.equal(notificationAlarmMode(id),'loop');
 for(const id of ['daari-test-now','daari-test-locked','daari-train-ready-trip'])assert.equal(notificationAlarmMode(id),'once');
 for(const id of ['','daari-sos-123','unrelated'])assert.equal(notificationAlarmMode(id),null);
});
