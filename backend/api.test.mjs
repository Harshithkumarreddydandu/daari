import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {handleApi} from './api.mjs';
test('API provides explicit coverage and validates requests',async()=>{
 const server=http.createServer(handleApi);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const coverage=await (await fetch(base+'/api/coverage')).json();assert.equal(coverage.verifiedTransitFeeds,0);assert.equal(coverage.cities,37);
  const places=await (await fetch(base+'/api/places?q=HyDeRa')).json();assert.equal(places.places[0].name,'Hyderabad');assert.equal(places.source,'geonames-india');assert.ok(coverage.searchablePlaces>3000);
  assert.equal((await fetch(base+'/api/places?q='+ 'x'.repeat(121))).status,400);
  assert.equal((await fetch(base+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'})).status,400);
  assert.equal((await fetch(base+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:'idea',message:'short'})})).status,400);
  assert.equal((await fetch(base+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://elsewhere.example'},body:'{}'})).status,403);
  const cloud=await (await fetch(base+'/api/cloud/capabilities')).json();assert.equal(cloud.authentication,'private-device-session');
  assert.equal((await fetch(base+'/api/cloud/places')).status,process.env.SAFETY_ENCRYPTION_KEY?401:503);
  assert.equal((await fetch(base+'/api/missing')).status,404);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
