/** These checks report playback requests and settings, never physical audibility. */
export function alarmTestSummary(status){
 if(!status)return 'Sound test requested. Confirm that you heard the alarm and felt vibration on this phone.';
 const lines=[];
 if(status.audioStarted===false)lines.push('Alarm sound could not start. Open Sound settings and test again.');
 else if(status.audioStarted===true)lines.push('Alarm sound playback started. Confirm that you can actually hear it.');
 if(Number.isFinite(status.alarmVolume)&&status.alarmVolume>=0){
  lines.push(`Alarm volume: ${status.alarmVolume}${status.alarmMaxVolume>0?` / ${status.alarmMaxVolume}`:''}.${status.alarmVolume===0?' Alarm is muted. Turn up Alarm volume in Sound settings.':''}`);
 }
 if(status.hasVibrator===false)lines.push('This phone reports no vibration motor.');
 else if(status.vibrationStarted===false)lines.push('The phone rejected the vibration request. Check vibration settings.');
 else if(status.vibrationStarted===true)lines.push('Alarm vibration requested. Check that you can feel it.');
 if(status.audioFocusGranted===false)lines.push('Audio focus was unavailable. Finish any call or other audio, then test again.');
 if(status.interruptionFilter>1)lines.push('Do Not Disturb is active. Allow alarm sounds in Do Not Disturb settings.');
 if(status.batteryUnrestricted===false)lines.push('For locked-screen journeys, set Daari Battery to Unrestricted. On Samsung, also remove Daari from Sleeping/Deep sleeping apps.');
 return lines.join('\n')||'Test requested. Confirm sound and vibration on this phone.';
}
export function alarmTestBlocker(status){
 if(status?.alarmVolume===0)return 'Alarm volume is 0. Open Sound settings, raise Alarm volume, then test again.';
 if(status?.audioStarted===false)return 'Alarm sound did not start. Open Sound settings and test again.';
 return null;
}
/** An arrival notification must not downgrade a continuous alarm to a short test. */
export function notificationAlarmMode(id){
 if(id.startsWith('daari-arrival-'))return 'loop';
 if(id.startsWith('daari-train-ready-')||id.startsWith('daari-test-'))return 'once';
 return null;
}
