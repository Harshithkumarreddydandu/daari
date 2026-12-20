/** Own subscriptions across asynchronous monitor startup and teardown. */
export function createMonitorLifecycle(){
 let generation=0,running=false;
 let disposers=/** @type {(()=>void)[]} */([]);
 const current=token=>running&&token===generation;
 return {
  begin(){if(running)return null;running=true;return ++generation},
  current,
  register(token,dispose){if(!current(token)){dispose();return false}disposers.push(dispose);return true},
  stop(token){
   if(token!==undefined&&!current(token))return;
   running=false;generation++;
   const pending=disposers;disposers=[];
   for(const dispose of pending.reverse())try{dispose()}catch{/* Continue releasing the other native subscriptions. */}
  }
 };
}
