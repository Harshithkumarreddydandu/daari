import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accidentInitial,accidentSample} from '../src/accident-model.mjs';
import {emergencyDefaults,emergencyContacts,emergencyCreate,emergencyTransition,reserveEmergencyCall} from '../src/emergency-model.mjs';

test('synthetic possible-impact signals lead to a cancellable 30-second countdown and at most one opted-in call reservation',()=>{
 let monitor=accidentInitial(),result;
 for(const [now,acceleration,rotation,speed] of [[1000,1,0,20],[2000,5,4,20],[3000,1,0,0]]){
  result=accidentSample(monitor,{acceleration,rotation,speed,accuracy:10,locationAt:now},now);monitor=result.state;
 }
 assert.equal(result.suspected,true);
 const incident=emergencyCreate('synthetic-impact','possible-accident',30,3000);
 const state={...emergencyDefaults(),contacts:emergencyContacts([{id:'test',phone:'+12025550123'}]),profile:{...emergencyDefaults().profile,autoCallPrimary:true},incidents:[incident]};
 const early={...state,incidents:[emergencyTransition(incident,'activate',32999)]};
 assert.equal(reserveEmergencyCall(early,incident.id,32999).contact,null);
 const cancelled=emergencyTransition(incident,'cancel',10000);
 assert.equal(reserveEmergencyCall({...state,incidents:[emergencyTransition(cancelled,'activate',33000)]},incident.id,33000).contact,null);
 const due={...state,incidents:[emergencyTransition(incident,'activate',33000)]};
 const reserved=reserveEmergencyCall(due,incident.id,33000);assert.equal(reserved.contact.id,'test');
 assert.equal(reserveEmergencyCall(reserved.state,incident.id,33001).contact,null);
});
