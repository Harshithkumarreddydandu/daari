// Deterministic lexical ranking; no learned weights or probability claims.
export function normalizePlace(value){
 return String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function editDistance(a,b){
 let row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const next=[i];
  for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));
  row=next;
 }
 return row[b.length];
}
export function createPlaceSearch(places){
 const index=places.map(place=>({place,names:[...new Set([place.name,...(place.aliases||[])].map(normalizePlace).filter(Boolean))]}));
 return function searchPlacesLocal(query,limit=40){
  const q=normalizePlace(query);
  if(q.length>120)return [];
  const results=[];
  for(const entry of index){
   let score=q?0:1;
   for(const name of q?entry.names:[]){
    if(name===q)score=Math.max(score,100);
    else if(name.startsWith(q))score=Math.max(score,85);
    else if(name.split(' ').some(word=>word.startsWith(q)))score=Math.max(score,75);
    else if(name.includes(q))score=Math.max(score,65);
    else if(q.length>=4&&Math.abs(name.length-q.length)<=2){
     const distance=editDistance(q,name),allowed=q.length>=8?2:1;
     if(distance<=allowed)score=Math.max(score,50-distance*10);
    }
   }
   if(score)results.push({place:entry.place,score});
  }
  return results.sort((a,b)=>b.score-a.score||(b.place.population||0)-(a.place.population||0)||a.place.name.localeCompare(b.place.name)).slice(0,Math.max(0,Math.min(100,limit))).map(result=>result.place);
 };
}
