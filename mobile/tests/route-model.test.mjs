import {test} from 'node:test';
import assert from 'node:assert/strict';
import {destinationCirclePolygon,isOffRoute,pointToPolylineDistanceMeters,shouldReroute,validRouteGeometry} from '../src/route-model.mjs';
import {distanceMeters} from '../src/alarm-engine.mjs';

test('validates GeoJSON LineString route geometries and rejects malformed coordinates',()=>{
  assert.equal(validRouteGeometry({type:'LineString',coordinates:[[78.4867,17.385],[80.6195,16.5184]]}),true);
  assert.equal(validRouteGeometry({type:'Polygon',coordinates:[[[78,17],[79,17],[78,17]]]}),false);
  assert.equal(validRouteGeometry({type:'LineString',coordinates:[[78,17]]}),false);
  assert.equal(validRouteGeometry({type:'LineString',coordinates:[[200,17],[78,17]]}),false);
  assert.equal(validRouteGeometry(null),false);
});

test('generates a closed destination alert circle polygon matching the selected radius',()=>{
  const center={latitude:16.5184,longitude:80.6195};
  const polygon=destinationCirclePolygon(center,2000);
  const ring=polygon.geometry.coordinates[0];
  assert.equal(ring.length,49);
  assert.deepEqual(ring[0],ring.at(-1));
  for(const [lng,lat] of ring){
    const d=distanceMeters(center,{latitude:lat,longitude:lng});
    assert.ok(Math.abs(d-2000)<15);
  }
  assert.equal(destinationCirclePolygon(center,0),null);
});

test('measures distance to route segments and detects off-route deviations cleanly',()=>{
  const route={coordinates:[[80.0,16.0],[80.1,16.0]]};
  assert.ok(pointToPolylineDistanceMeters({latitude:16.0,longitude:80.05},route.coordinates)<5);
  assert.equal(isOffRoute({latitude:16.0,longitude:80.05},route,250),false);
  // ~1.1 km north of the route line
  const deviated={latitude:16.01,longitude:80.05};
  const d=pointToPolylineDistanceMeters(deviated,route.coordinates);
  assert.ok(d>1000&&d<1200);
  assert.equal(isOffRoute(deviated,route,250),true);
});

test('reroute engine requires sustained off-route movement, ignores noisy/stale GPS, and enforces cooldown',()=>{
  const now=100000;
  const destination={latitude:16.5184,longitude:80.6195};
  const route={coordinates:[[80.0,16.0],[80.6195,16.5184]]};
  const onRouteFix={coords:{latitude:16.0,longitude:80.0,accuracy:15},timestamp:now};
  const offRouteFix=(t)=>({coords:{latitude:16.05,longitude:80.0,accuracy:15},timestamp:t});

  // Initial fetch when no route exists yet
  const initial=shouldReroute({route:null,offRouteCount:0,lastAttemptAt:0,rerouting:false},onRouteFix,destination,now);
  assert.equal(initial.shouldFetch,true);assert.equal(initial.reason,'initial');

  // Cooldown blocks rapid retry
  const blocked=shouldReroute({route:null,offRouteCount:0,lastAttemptAt:now-10000,rerouting:false},onRouteFix,destination,now);
  assert.equal(blocked.shouldFetch,false);

  // Single off-route GPS bounce increments count to 1 without immediately rerouting
  const bounce=shouldReroute({route,offRouteCount:0,lastAttemptAt:now-40000,rerouting:false},offRouteFix(now),destination,now);
  assert.equal(bounce.shouldFetch,false);assert.equal(bounce.offRouteCount,1);

  // Second consecutive trustworthy off-route fix triggers reroute
  const reroute=shouldReroute({route,offRouteCount:bounce.offRouteCount,lastAttemptAt:now-40000,rerouting:false},offRouteFix(now+5000),destination,now+5000);
  assert.equal(reroute.shouldFetch,true);assert.equal(reroute.reason,'off-route');

  // Stale or near-destination fixes never trigger rerouting
  assert.equal(shouldReroute({route,offRouteCount:2,lastAttemptAt:0,rerouting:false},{coords:{latitude:16.05,longitude:80.0,accuracy:15},timestamp:now-50000},destination,now).shouldFetch,false);
  assert.equal(shouldReroute({route,offRouteCount:2,lastAttemptAt:0,rerouting:false},{coords:{latitude:16.5185,longitude:80.6195,accuracy:10},timestamp:now},destination,now).shouldFetch,false);
});
