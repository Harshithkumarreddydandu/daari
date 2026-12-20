import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emergencyDefaults,emergencyCreate,emergencyTransition,emergencyText} from '../src/emergency-model.mjs';
import {emergencySmsDraft,emergencySmsDraftAllowed} from '../src/emergency-message.mjs';
import {multiContactSmsUrl} from '../src/emergency-call-links.mjs';
const now=1700000200000;
function fixture(){const i=emergencyTransition(emergencyCreate('message','accident',5,now-10000),'activate',now);return {...emergencyDefaults(),profile:{...emergencyDefaults().profile,shareLocation:true},incidents:[{...i,location:{latitude:17.38504,longitude:78.48667,accuracy:14,timestamp:now-1000}}]}}
test('accident SMS drafts include one selected recipient and a timestamped snapshot, without claiming delivery',()=>{
 const state=fixture(),recipient={name:'Consenting test recipient',phone:'+12025550123'};
 for(const platform of ['android','ios']){
  const draft=emergencySmsDraft(state,recipient,platform,now);
  assert.match(draft.message,/An accident has been reported/);assert.match(draft.message,/17.38504,78.48667/);assert.match(draft.message,/Recorded:/);assert.match(draft.message,/not a live tracking link/);
  assert.ok(draft.url.startsWith('sms:+12025550123'+(platform==='ios'?'&':'?')+'body='));
  assert.equal(decodeURIComponent(draft.url.split('body=')[1]),draft.message);assert.equal(emergencySmsDraftAllowed(state,draft),true);
 }
 assert.equal(state.incidents.length,1);
});
test('location/medical opt-outs remain effective for drafts and after preview',()=>{
 const state=fixture();state.profile={...state.profile,shareLocation:false,shareMedical:false,notes:'Private medical note'};
 const hidden=emergencySmsDraft(state,{phone:'+12025550123'},'android',now);assert.doesNotMatch(hidden.message,/17.38504|Private medical note/);
 const sharing=fixture(),draft=emergencySmsDraft(sharing,{phone:'+12025550123'},'android',now);
 assert.equal(emergencySmsDraftAllowed({...sharing,profile:{...sharing.profile,shareLocation:false}},draft),false);
 assert.equal(emergencySmsDraftAllowed({...sharing,incidents:[emergencyTransition(sharing.incidents[0],'resolve',now+1)]},draft),false);
});
test('drafts never start SOS or accept injected recipient numbers',()=>{
 assert.throws(()=>emergencySmsDraft(emergencyDefaults(),{phone:'+12025550123'}),/Activate SOS first/);
 for(const phone of ['112','tel:+12025550123','+12025550123?body=x','*123#'])assert.throws(()=>emergencySmsDraft(fixture(),{phone},'android',now));
});
test('possible-accident messages are explicit about uncertainty in English and Telugu',()=>{
 const state=fixture(),incident={...state.incidents[0],type:'possible-accident'};
 assert.match(emergencyText(incident,state.profile,now),/Possible accident.*not confirmed/);
 assert.match(emergencyText(incident,state.profile,now,'te'),/ఇంకా నిర్ధారణ కాలేదు/);
});

test('multiContactSmsUrl builds deduplicated SMS links across Android and iOS',()=>{
 const contacts=[{phone:'+919876543210'},{phone:'+919876543210'},{phone:'+919999988888'},{phone:'invalid'}];
 assert.equal(multiContactSmsUrl(contacts,'Accident SOS','android'),'smsto:+919876543210,+919999988888?body=Accident%20SOS');
 assert.equal(multiContactSmsUrl(contacts,'Accident SOS','ios'),'sms:/open?addresses=%2B919876543210%2C%2B919999988888&body=Accident%20SOS');
 assert.equal(multiContactSmsUrl([{phone:'+919876543210'}],'Hi','ios'),'sms:+919876543210&body=Hi');
 assert.equal(multiContactSmsUrl([], 'Hi', 'android'), '');
});
