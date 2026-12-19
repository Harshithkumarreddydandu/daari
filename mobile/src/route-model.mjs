import {distanceMeters,validPoint} from './alarm-engine.mjs';
import {trustworthyLocation} from './location-model.mjs';

const EARTH_RADIUS_METERS=6371008.8;
const DEG_TO_RAD=Math.PI/180;
const RAD_TO_DEG=180/Math.PI;

/**
 * Validate a GeoJSON LineString route geometry.
 * @param {unknown} geometry
 * @returns {geometry is {type:'LineString',coordinates:[number,number][]}}
 */
export function validRouteGeometry(geometry){
 const g=/** @type {{type?:unknown,coordinates?:unknown}} */(geometry);
 if(!g||g.type!=='LineString'||!Array.isArray(g.coordinates)||g.coordinates.length<2||g.coordinates.length>20000)return false;
 return g.coordinates.every(c=>Array.isArray(c)&&c.length>=2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&Math.abs(c[1])<=90&&Math.abs(c[0])<=180);
}

/**
 * Generate a GeoJSON Polygon approximating a circle on the Earth's surface.
 * @param {{latitude:number,longitude:number}} center
 * @param {number} radiusMeters
 * @param {number} [steps]
 * @returns {{type:'Feature',properties:Record<string,never>,geometry:{type:'Polygon',coordinates:[number,number][][]}}|null}
 */
export function destinationCirclePolygon(center,radiusMeters,steps=48){
 if(!validPoint(center)||!Number.isFinite(radiusMeters)||radiusMeters<=0)return null;
 const lat1=center.latitude*DEG_TO_RAD;
 const lon1=center.longitude*DEG_TO_RAD;
 const angular=radiusMeters/EARTH_RADIUS_METERS;
 const sinLat1=Math.sin(lat1),cosLat1=Math.cos(lat1),sinAng=Math.sin(angular),cosAng=Math.cos(angular);
 /** @type {[number,number][]} */
 const ring=[];
 for(let i=0;i<=steps;i++){
  const bearing=(i/steps)*2*Math.PI;
  const lat2=Math.asin(sinLat1*cosAng+cosLat1*sinAng*Math.cos(bearing));
  const lon2=lon1+Math.atan2(Math.sin(bearing)*sinAng*cosLat1,cosAng-sinLat1*Math.sin(lat2));
  ring.push([lon2*RAD_TO_DEG,lat2*RAD_TO_DEG]);
 }
 return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[ring]}};
}

/**
 * Minimum perpendicular distance in metres from a GPS point to a polyline of [lng, lat] pairs.
 * @param {{latitude:number,longitude:number}} point
 * @param {[number,number][]} coordinates
 */
export function pointToPolylineDistanceMeters(point,coordinates){
 if(!validPoint(point)||!Array.isArray(coordinates)||!coordinates.length)return Infinity;
 const cosLat=Math.max(0.01,Math.cos(point.latitude*DEG_TO_RAD));
 const mPerDegLat=111195;
 const mPerDegLng=111195*cosLat;
 const toXY=([lng,lat])=>[(lng-point.longitude)*mPerDegLng,(lat-point.latitude)*mPerDegLat];
 if(coordinates.length===1){
  const [dx,dy]=toXY(coordinates[0]);
  return Math.hypot(dx,dy);
 }
 let min=Infinity;
 for(let i=0;i<coordinates.length-1;i++){
  const [ax,ay]=toXY(coordinates[i]);
  const [bx,by]=toXY(coordinates[i+1]);
  const abx=bx-ax,aby=by-ay;
  const lenSq=abx*abx+aby*aby;
  const t=lenSq>0?Math.max(0,Math.min(1,-(ax*abx+ay*aby)/lenSq)):0;
  const px=ax+t*abx,py=ay+t*aby;
  const dist=Math.hypot(px,py);
  if(dist<min)min=dist;
 }
 return min;
}

/**
 * Check whether a GPS point has deviated beyond threshold from a route polyline.
 * @param {{latitude:number,longitude:number}} point
 * @param {{coordinates?:[number,number][]}|null|undefined} route
 * @param {number} [thresholdMeters]
 */
export function isOffRoute(point,route,thresholdMeters=250){
 if(!route||!Array.isArray(route.coordinates)||route.coordinates.length<2)return false;
 return pointToPolylineDistanceMeters(point,route.coordinates)>thresholdMeters;
}

/**
 * Decide whether to fetch an initial route or automatically re-route after sustained off-route movement.
 * Bounded by a 30s cooldown and requires 2 consecutive trustworthy off-route fixes to avoid GPS-bounce spam.
 * @param {{route:{coordinates:[number,number][]}|null,offRouteCount:number,lastAttemptAt:number,rerouting:boolean}} state
 * @param {import('./alarm-engine.mjs').Fix|null|undefined} fix
 * @param {{latitude:number,longitude:number}} destination
 * @param {number} [now]
 * @returns {{shouldFetch:boolean,reason:'initial'|'off-route'|'none',offRouteCount:number,deviationMeters:number|null}}
 */
export function shouldReroute(state,fix,destination,now=Date.now()){
 if(!validPoint(destination)||!trustworthyLocation(fix,now))return {shouldFetch:false,reason:'none',offRouteCount:state.offRouteCount,deviationMeters:null};
 const remainingStraight=distanceMeters(fix.coords,destination);
 if(remainingStraight<=200)return {shouldFetch:false,reason:'none',offRouteCount:0,deviationMeters:null};
 const cooldownElapsed=now-(state.lastAttemptAt||0)>=30000;
 if(!state.route){
  if(state.rerouting||!cooldownElapsed)return {shouldFetch:false,reason:'none',offRouteCount:0,deviationMeters:null};
  return {shouldFetch:true,reason:'initial',offRouteCount:0,deviationMeters:null};
 }
 const deviationMeters=pointToPolylineDistanceMeters(fix.coords,state.route.coordinates);
 const threshold=Math.max(250,(fix.coords.accuracy||0)*2);
 if(deviationMeters<=threshold)return {shouldFetch:false,reason:'none',offRouteCount:0,deviationMeters};
 const nextCount=(state.offRouteCount||0)+1;
 if(state.rerouting||!cooldownElapsed||nextCount<2)return {shouldFetch:false,reason:'none',offRouteCount:nextCount,deviationMeters};
 return {shouldFetch:true,reason:'off-route',offRouteCount:nextCount,deviationMeters};
}
