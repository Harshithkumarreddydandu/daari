import {test} from 'node:test';
import assert from 'node:assert/strict';
import {photonResults} from '../src/place-provider.mjs';
import {trustworthyLocation} from '../src/location-model.mjs';
const feature=(name,kind='city',coordinates=[80.28,13.08])=>({geometry:{type:'Point',coordinates},properties:{name,osm_key:'place',osm_value:kind,state:'Tamil Nadu',country:'India'}});
test('Chennai retains its city name and ranks before neighbourhood or partial matches',()=>{
 const results=photonResults({features:[feature('Vadapalani','suburb'),feature('Chennai Fort','station'),feature('Chennai')]},'Chennai');
 assert.equal(results[0].title,'Chennai');assert.equal(results[0].kind,'Place centre');
 assert.equal(results[0].label,'Chennai, Tamil Nadu, India');assert.equal(results[0].zoom,11);
 assert.equal(results[1].title,'Vadapalani');
});
test('street names, address numbers and regions survive search; malformed or duplicate points do not',()=>{
 const street={...feature('Anna Salai','primary'),properties:{name:'Anna Salai',housenumber:'12',street:'Anna Salai',city:'Chennai',state:'Tamil Nadu',country:'India',osm_key:'highway',osm_value:'primary'}};
 const results=photonResults({features:[street,street,feature('Bad','city',[1800,90]),{},feature('Southern town','town',[151,-33])]},'Anna Salai');
 assert.equal(results.length,2);assert.equal(results[0].title,'Anna Salai');assert.match(results[0].detail,/12.*Chennai.*India/);assert.equal(results[0].kind,'Address');assert.equal(results[1].latitude,-33);
 assert.deepEqual(photonResults(null,'anything'),[]);
});
test('distance uses only fresh accurate fixes, without rejecting valid positions elsewhere in the world',()=>{
 const now=100000,fix={coords:{latitude:51.49,longitude:-.1236,accuracy:5},timestamp:now};
 assert.equal(trustworthyLocation(fix,now),true);
 for(const value of [{...fix,timestamp:now-31000},{...fix,timestamp:now+6000},{...fix,coords:{...fix.coords,accuracy:500}},{...fix,coords:{...fix.coords,accuracy:null}},{...fix,coords:{latitude:100,longitude:0,accuracy:5}},null])assert.equal(trustworthyLocation(value,now),false);
});

test('a house-number address without a named POI remains selectable as its actual address',()=>{
 const results=photonResults({features:[{geometry:{type:'Point',coordinates:[13.4,52.5]},properties:{housenumber:'12',street:'Example Street',city:'Berlin',country:'Germany',osm_key:'building',osm_value:'yes'}}]},'12 Example Street Berlin');
 assert.equal(results.length,1);assert.equal(results[0].title,'12 Example Street');assert.equal(results[0].kind,'Address');assert.match(results[0].label,/Berlin.*Germany/);
});
