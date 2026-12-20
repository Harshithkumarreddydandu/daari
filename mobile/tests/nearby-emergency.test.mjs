import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyEmergencyResults,directoryPhone,closestByEmergencyType,responderCallCard} from '../src/nearby-emergency-model.mjs';
test('nearby police/hospital/ambulance listings are sorted by GPS distance and never invent phones',()=>{
 const origin={latitude:15.5,longitude:80};
 const elements=[{type:'node',id:1,lat:15.51,lon:80,tags:{amenity:'hospital',name:'Mapped hospital',phone:'+91 12345 67890'}},{type:'way',id:2,center:{lat:15.501,lon:80},tags:{amenity:'police',name:'Mapped police'}},{type:'node',id:3,lat:15.52,lon:80,tags:{emergency:'ambulance_station',name:'Mapped ambulance',phone:'112'}},{type:'node',id:4,lat:20,lon:80,tags:{amenity:'hospital'}},{type:'node',id:5,lat:150,lon:80,tags:{amenity:'hospital'}}];
 const results=nearbyEmergencyResults({elements},origin);assert.equal(results.length,3);
 assert.deepEqual(results.map(p=>p.type),['police','hospital','ambulance']);
 assert.equal(results[0].phone,null);assert.equal(results[1].phone,'+911234567890');assert.equal(results[2].phone,null);
 assert.ok(results.every(p=>p.source==='OpenStreetMap'));
 assert.ok(results.every(p=>p.mapsUrl.startsWith('https://www.google.com/maps/')));
 assert.deepEqual(nearbyEmergencyResults({elements},null),[]);
});
test('directory phone values cannot include dial codes, schemes, extensions or injected URL content',()=>{
 for(const value of ['112','911','tel:+123456789','*123#','+123456789?x=1','abc'])assert.equal(directoryPhone(value),null);
 assert.equal(directoryPhone('+1 (202) 555-0123; +12025550124'),'+12025550123');
});
test('closestByEmergencyType returns nearest hospital, police and ambulance safely even if unsorted',()=>{
 const base={latitude:17.38,longitude:78.48,phone:null,mapsUrl:'https://www.google.com/maps/search/?api=1&query=17.38,78.48',source:'OpenStreetMap'};
 const closest=closestByEmergencyType([
  {...base,id:'h2',type:'hospital',name:'Far Hospital',distanceMeters:4200,phone:'+914011112222'},
  {...base,id:'p1',type:'police',name:'Near Police',distanceMeters:900,phone:null},
  {...base,id:'h1',type:'hospital',name:'Near Hospital',distanceMeters:650,phone:'+914099998888'}
 ]);
 assert.equal(closest.hospital?.id,'h1');
 assert.equal(closest.police?.id,'p1');
 assert.equal(closest.ambulance,null);
 assert.deepEqual(closestByEmergencyType([]),{hospital:null,police:null,ambulance:null});
});
test('responderCallCard respects sharing consent and marks stale locations honestly',()=>{
 const now=1700000200000;
 const incident={id:'inc-1',type:'accident',createdAt:now-150000,deadline:now-145000,status:/** @type {const} */('activated'),location:{latitude:17.38504,longitude:78.48667,accuracy:14,timestamp:now-150000},events:[]};
 const hidden=responderCallCard(incident,{name:'Asha',bloodGroup:'O+',allergies:'Penicillin',notes:'',shareLocation:false,shareMedical:false,autoCallPrimary:false},now,'en');
 assert.equal(hidden?.headline,'Accident SOS active');
 assert.equal(hidden?.mapsUrl,null);
 assert.equal(hidden?.medicalText,null);
 assert.match(hidden?.locationText||'',/off or GPS/);
 const shared=responderCallCard(incident,{name:'Asha',bloodGroup:'O+',allergies:'Penicillin',notes:'',shareLocation:true,shareMedical:true,autoCallPrimary:false},now,'en');
 assert.equal(shared?.mapsUrl,'https://www.google.com/maps?q=17.38504,78.48667');
 assert.match(shared?.locationText||'',/17\.38504, 78\.48667.*last known/);
 assert.match(shared?.medicalText||'',/Blood: O\+/);
 assert.match(shared?.shareText||'',/google\.com\/maps/);
 assert.equal(responderCallCard({...incident,status:'resolved'},{name:'',bloodGroup:'',allergies:'',notes:'',shareLocation:true,shareMedical:true,autoCallPrimary:false},now),null);
});
test('responder location pins reject invalid and future timestamps',()=>{
 const now=1700000200000,profile={name:'',bloodGroup:'',allergies:'',notes:'',shareLocation:true,shareMedical:false,autoCallPrimary:false};
 const incident={id:'pin',type:'accident',createdAt:now,deadline:now,status:'activated',location:{latitude:17,longitude:78,accuracy:10,timestamp:now},events:[]};
 for(const timestamp of [NaN,0,now+60000])assert.equal(responderCallCard({...incident,location:{...incident.location,timestamp}},profile,now).mapsUrl,null);
 assert.match(responderCallCard({...incident,location:{...incident.location,accuracy:NaN}},profile,now).locationText,/accuracy unknown/);
});
