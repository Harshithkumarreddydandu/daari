// Experimental heuristic, not a crash classifier. Units: g, rad/s, m/s, milliseconds.
export function accidentInitial(){return {impactAt:0,rotationAt:0,movingAt:0,stoppedAt:0,lastAt:0,cooldownUntil:0}}
export function accidentSample(state,sample,now=Date.now()){
 if(!Number.isFinite(now)||now<state.lastAt||!Number.isFinite(sample.acceleration)||!Number.isFinite(sample.rotation))return {state,suspected:false};
 let next={...state,lastAt:now};
 if(now<state.cooldownUntil)return {state:next,suspected:false};
 if(Number.isFinite(sample.speed)&&Number.isFinite(sample.accuracy)&&sample.accuracy>=0&&Number.isFinite(sample.locationAt)&&sample.locationAt<=now&&now-sample.locationAt<5000&&sample.accuracy<=30){if(sample.speed>=8)next.movingAt=now;if(sample.speed>=0&&sample.speed<=2)next.stoppedAt=now}
 if(sample.acceleration>=4)next.impactAt=now;
 if(sample.rotation>=3)next.rotationAt=now;
 const suspected=next.impactAt>0&&next.movingAt>0&&next.rotationAt>0&&next.stoppedAt>0&&next.movingAt<=next.impactAt&&next.impactAt-next.movingAt<=10000&&Math.abs(next.rotationAt-next.impactAt)<=1500&&next.stoppedAt>=next.impactAt&&next.stoppedAt-next.impactAt<=10000&&now-next.impactAt<=10000;
 if(suspected)next={...accidentInitial(),lastAt:now,cooldownUntil:now+120000};
 return {state:next,suspected};
}
