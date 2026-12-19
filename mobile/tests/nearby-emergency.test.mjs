import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyEmergencyResults,directoryPhone} from '../src/nearby-emergency-model.mjs';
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
