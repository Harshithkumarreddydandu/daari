import {validPoint} from './alarm-engine.mjs';
const normal=text=>String(text??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function photonResults(data,query){
 const features=Array.isArray(data?.features)?data.features:[];
 const seen=new Set();
 return features.flatMap(feature=>{
  const p=feature?.properties,coords=feature?.geometry?.coordinates;
  if(feature?.geometry?.type!=='Point'||!Array.isArray(coords)||!p)return [];
  const point={latitude:coords[1],longitude:coords[0]};
  const title=typeof p.name==='string'&&p.name.trim()?p.name.trim():[p.housenumber,p.street].filter(v=>typeof v==='string'&&v.trim()).join(' ');
  if(!validPoint(point)||!title)return [];
  const subtitle=[p.housenumber,p.street,p.district,p.city,p.county,p.state,p.postcode,p.country].filter(v=>typeof v==='string'&&v.trim()&&v!==title);
  const detail=[...new Set(subtitle)].join(', '),key=`${title}:${point.latitude}:${point.longitude}`;
  if(seen.has(key))return [];seen.add(key);
  const broad=['city','town','village','administrative'].includes(p.osm_value);
  return [{...point,title,detail,label:[title,detail].filter(Boolean).join(', '),kind:p.housenumber?'Address':broad?'Place centre':p.osm_value==='station'?'Station':p.osm_key==='highway'?'Street':'Place',zoom:broad?11:17,exact:normal(title)===normal(query)}];
 }).sort((a,b)=>Number(b.exact)-Number(a.exact)).slice(0,8);
}
