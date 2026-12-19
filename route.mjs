export const stops=['Secunderabad Railway Station','Patny Centre','Paradise','Begumpet','Greenlands','Panjagutta','NIMS Hospital'];
export const places=stops.map((name,end)=>({name,area:name==='NIMS Hospital'?'Panjagutta · Hospital':'Bus stop · Hyderabad',icon:name==='NIMS Hospital'?'✚':'⌖',end}));
export function planJourney(start,end){
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<0||start>=stops.length||end>=stops.length||start===end)throw new Error('Choose two different supported stops');
  const direction=end>start?1:-1;
  const route=[];for(let i=start;;i+=direction){route.push(stops[i]);if(i===end)break;}
  return {start,end,stops:route,intervals:route.length-1};
}
export function journeyState(index,end){if(!Number.isInteger(index)||!Number.isInteger(end)||end<1||index<0)throw new Error('Invalid stop');return index>end?'missed':index===end?'arrived':end-index<=2?'approaching':'travelling';}
