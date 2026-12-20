import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emergencyCreate,emergencyTransition,emergencyContacts,emergencyLocation,emergencyText,emergencyDefaults,emergencyParse} from '../src/emergency-model.mjs';
test('SOS countdown cancels, restores and activates once without duplicate events',()=>{
 const i=emergencyCreate('incident','manual',5,1000);assert.equal(emergencyTransition(i,'activate',5999),i);
 const cancelled=emergencyTransition(i,'cancel',3000);assert.equal(emergencyTransition(cancelled,'activate',9000),cancelled);
 const restored=emergencyParse(JSON.stringify({...emergencyDefaults(),incidents:[i]})).incidents[0];
 const active=emergencyTransition(restored,'activate',6000);assert.equal(active.status,'activated');assert.equal(emergencyTransition(active,'activate',7000),active);assert.equal(emergencyTransition(active,'resolve',8000).status,'resolved');
});
test('contacts deduplicate numbers and preserve one primary after deletion',()=>{
 const list=emergencyContacts([{id:'a',phone:'+91 99999 99999',primary:false},{id:'b',phone:'+918888888888',primary:true}]);assert.equal(list[1].primary,true);assert.equal(emergencyContacts(list.slice(0,1))[0].primary,true);
 assert.throws(()=>emergencyContacts([...list,{id:'c',phone:list[0].phone}]));
});
test('SOS consent gates medical and location sharing; stale and missing locations are explicit',()=>{
 const i=emergencyCreate('test','medical',0,1000);i.location=emergencyLocation({coords:{latitude:17,longitude:78,accuracy:10},timestamp:1000},1000);
 const profile={...emergencyDefaults().profile,allergies:'Peanuts'};
 assert.doesNotMatch(emergencyText(i,profile,200000),/maps|Peanuts/);
 assert.match(emergencyText(i,{...profile,shareLocation:true,shareMedical:true},200000),/LAST KNOWN LOCATION/);
 assert.match(emergencyText(i,{...profile,shareMedical:true},200000),/Peanuts/);
 assert.equal(emergencyLocation({coords:{latitude:900,longitude:0},timestamp:1000},1000),null);
});

test('automatic primary-contact call needs consent and an active incident and reserves only once',async()=>{
 const {reserveEmergencyCall}=await import('../src/emergency-model.mjs');
 const defaults=emergencyDefaults();const countdown=emergencyCreate('sos','manual',5,1000);
 let state={...defaults,contacts:emergencyContacts([{id:'contact',phone:'+12025550123',name:'Test contact'}]),incidents:[countdown]};
 assert.equal(reserveEmergencyCall(state,'sos',6000).contact,null);
 state={...state,profile:{...state.profile,autoCallPrimary:true}};
 assert.equal(reserveEmergencyCall(state,'sos',6000).contact,null);
 state.incidents=[emergencyTransition(countdown,'activate',6000)];
 const first=reserveEmergencyCall(state,'sos',6000);assert.equal(first.contact.id,'contact');
 assert.equal(reserveEmergencyCall(first.state,'sos',7000).contact,null);
 assert.equal(reserveEmergencyCall({...state,contacts:[]},'sos',6000).contact,null);
 assert.equal(reserveEmergencyCall(state,'sos',200000).contact,null);
 assert.equal(reserveEmergencyCall({...state,incidents:[emergencyTransition(countdown,'cancel',2000)]},'sos',6000).contact,null);
});
test('legacy profiles never opt into phone calls and explicit preference survives secure-state parsing',()=>{
 assert.equal(emergencyParse(JSON.stringify({contacts:[],profile:{shareLocation:true},incidents:[]})).profile.autoCallPrimary,false);
 const state={...emergencyDefaults(),profile:{...emergencyDefaults().profile,autoCallPrimary:true}};
 assert.equal(emergencyParse(JSON.stringify(state)).profile.autoCallPrimary,true);
});

test('automatic calls reject future deadlines and invalid clocks',async()=>{
 const {reserveEmergencyCall}=await import('../src/emergency-model.mjs');
 const countdown=emergencyCreate('clock','possible-accident',30,1000);
 const state={...emergencyDefaults(),profile:{...emergencyDefaults().profile,autoCallPrimary:true},contacts:emergencyContacts([{id:'a',phone:'+12025550123'}]),incidents:[emergencyTransition(countdown,'activate',31000)]};
 for(const now of [NaN,Infinity,-Infinity,30000])assert.equal(reserveEmergencyCall(state,'clock',now).contact,null);
 assert.ok(reserveEmergencyCall(state,'clock',31000).contact);
});

test('call handoff rechecks cancellation, consent, primary contact and reservation after native awaits',async()=>{
 const {reserveEmergencyCall,reservedEmergencyCallContact}=await import('../src/emergency-model.mjs');
 const incident=emergencyTransition(emergencyCreate('handoff','possible-accident',30,1000),'activate',31000);
 const contacts=emergencyContacts([{id:'a',phone:'+12025550123',primary:true},{id:'b',phone:'+12025550124'}]);
 const original={...emergencyDefaults(),profile:{...emergencyDefaults().profile,autoCallPrimary:true},contacts,incidents:[incident]};
 assert.equal(reservedEmergencyCallContact(original,'handoff',contacts[0].phone,31000),null);
 const state=reserveEmergencyCall(original,'handoff',31000).state;
 assert.equal(reservedEmergencyCallContact(state,'handoff',contacts[0].phone,31001).id,'a');
 assert.equal(reservedEmergencyCallContact({...state,profile:{...state.profile,autoCallPrimary:false}},'handoff',contacts[0].phone,31001),null);
 assert.equal(reservedEmergencyCallContact({...state,incidents:[emergencyTransition(state.incidents[0],'resolve',31001)]},'handoff',contacts[0].phone,31001),null);
 const changed={...state,contacts:contacts.map(c=>({...c,primary:c.id==='b'}))};
 assert.equal(reservedEmergencyCallContact(changed,'handoff',contacts[0].phone,31001),null);
 assert.equal(reservedEmergencyCallContact(state,'handoff',contacts[0].phone,200000),null);
 assert.equal(reservedEmergencyCallContact(state,'missing',contacts[0].phone,31001),null);
});
