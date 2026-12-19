// A bounded set of one-shot requests avoids an endless repeating notification.
// Scheduling does not prove sound delivery; device notification settings apply.
export function arrivalRequests(id){return Array.from({length:6},(_,index)=>({identifier:`daari-arrival-${id}${index?`-reminder-${index}`:''}`,seconds:index*10}))}
