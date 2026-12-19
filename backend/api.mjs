import {publicConfiguration} from './public-config.mjs';
import {handleCloudRequest} from './cloud-service.mjs';
import {createPlaceSearch} from '../place-search.mjs';
import {readFile,mkdir,appendFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {handleAgencyRequest} from './agency-service.mjs';
import {handleTravelRequest,travelCapabilities} from './travel-service.mjs';
import {createSafetyStore} from './safety-store.mjs';
import {handleSafetyRequest,runSafetyJobs,safetyCapabilities} from './safety-service.mjs';
import {handleHospitalRequest} from './hospital-service.mjs';
import {createFileHospitalStore} from './hospital-stores.mjs';
const hospitalPartners=JSON.parse(await readFile(new URL('../data/hospital-partners.json',import.meta.url),'utf8'));
const hospitalStore=createFileHospitalStore(fileURLToPath(new URL('../data/private/hospital-alerts',import.meta.url)));
const agencyPartners=JSON.parse(await readFile(new URL('../data/agency-partners.json',import.meta.url),'utf8'));
const agencyStore=createFileHospitalStore(fileURLToPath(new URL('../data/private/agency-alerts',import.meta.url)));
const cities=JSON.parse(await readFile(new URL('../data/cities.json',import.meta.url),'utf8'));
const indiaPlaces=JSON.parse(await readFile(new URL('../data/india-places.json',import.meta.url),'utf8'));
const placeMetadata=JSON.parse(await readFile(new URL('../data/india-places.metadata.json',import.meta.url),'utf8'));
const searchIndiaPlaces=createPlaceSearch(indiaPlaces);
const emergencyServices=JSON.parse(await readFile(new URL('../data/emergency-services.json',import.meta.url),'utf8'));
const buckets=new Map();
const safetyStore=createSafetyStore(fileURLToPath(new URL('../data/private/',import.meta.url)),process.env.SAFETY_ENCRYPTION_KEY);
export const processSafetyJobs=()=>runSafetyJobs({store:safetyStore,env:process.env});
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
export async function handleApi(req,res){
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/safety/')||url.pathname.startsWith('/api/travel/')||url.pathname.startsWith('/api/cloud/')||url.pathname.startsWith('/api/ai/')){
    try{
      const chunks=[];let size=0;
      if(!['GET','HEAD'].includes(req.method))for await(const chunk of req){size+=chunk.length;if(size>(url.pathname.startsWith('/api/cloud/')?65536:16384))return send(res,413,{error:'Request too large.'});chunks.push(chunk)}
      const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)return send(res,403,{error:'Cross-origin requests are not allowed.'});
      const base=process.env.SAFETY_PUBLIC_ORIGIN||`http://${req.headers.host||'localhost'}`;
      const request=new Request(new URL(req.url,base),{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
      const response=(url.pathname.startsWith('/api/cloud/')||url.pathname.startsWith('/api/ai/'))?await handleCloudRequest(request,{store:safetyStore,env:process.env,search:searchIndiaPlaces}):url.pathname.startsWith('/api/travel/')?await handleTravelRequest(request,{env:process.env,services:emergencyServices,clientKey:req.socket.remoteAddress}):await handleSafetyRequest(request,{store:safetyStore,env:process.env,clientKey:req.socket.remoteAddress});
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
    }catch{return send(res,400,{error:'Invalid safety request.'})}
  }
  if(url.pathname.startsWith('/api/hospitals/')||url.pathname.startsWith('/api/agencies/')){
    try{
      let body; if(!['GET','HEAD'].includes(req.method)){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)return send(res,413,{error:'Request is too large.'});chunks.push(chunk)}body=Buffer.concat(chunks)}
      const origin=req.headers.origin;
      if(origin&&new URL(origin).host!==req.headers.host)return send(res,403,{error:'Cross-origin requests are not allowed.'});
      const base=origin||`http://${req.headers.host||'localhost'}`;
      const request=new Request(new URL(req.url,base),{method:req.method,headers:req.headers,body});
      const response=url.pathname.startsWith('/api/agencies/')?await handleAgencyRequest(request,{partners:agencyPartners,secrets:process.env,store:agencyStore,clientKey:req.socket.remoteAddress}):await handleHospitalRequest(request,{partners:hospitalPartners,secrets:process.env,store:hospitalStore,clientKey:req.socket.remoteAddress});
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
    }catch{return send(res,400,{error:'Invalid hospital request.'})}
  }
  if(req.method==='GET'){
    if(url.pathname==='/api/public-config')return send(res,200,publicConfiguration(process.env));
    if(url.pathname==='/api/health')return send(res,200,{status:'ok',version:1});
    if(url.pathname==='/api/coverage')return send(res,200,{cities:cities.length,searchablePlaces:indiaPlaces.length,placeDataset:placeMetadata,searchModel:'lexical-ranking-v1',verifiedTransitFeeds:0,features:{streetMap:true,citySearch:true,addressSearch:travelCapabilities(process.env).addressSearch,liveTransit:false,nativeDestinationAlarms:'device-validation-pending',roadRouting:travelCapabilities(process.env).roadRouting,hospitalDirectory:travelCapabilities(process.env).hospitalDirectory,contactAlerts:safetyCapabilities(process.env,safetyStore).contactAlerts,agencyDispatch:false},message:'GeoNames city search covers India. No verified transit feeds have been imported.'});
    if(url.pathname==='/api/places'){
      const q=(url.searchParams.get('q')||'').trim();
      if(q.length>120)return send(res,400,{error:'Search must be 120 characters or fewer.'});
      return send(res,200,{source:'geonames-india',attribution:placeMetadata.attribution,license:placeMetadata.license,model:'lexical-ranking-v1',places:searchIndiaPlaces(q)});
    }
    return send(res,404,{error:'Unknown API endpoint.'});
  }
  if(req.method!=='POST'||url.pathname!=='/api/feedback')return send(res,405,{error:'Method not allowed.'});
  if(!req.headers['content-type']?.startsWith('application/json'))return send(res,415,{error:'Use application/json.'});
  const origin=req.headers.origin;
  if(origin){try{if(new URL(origin).host!==req.headers.host)return send(res,403,{error:'Cross-origin submission is not allowed.'})}catch{return send(res,403,{error:'Invalid origin.'})}}
  const key=req.socket.remoteAddress,now=Date.now();
  for(const [ip,bucket] of buckets)if(now-bucket.at>60000)buckets.delete(ip);
  const bucket=buckets.get(key)||{at:now,count:0};
  if(bucket.count>=5)return send(res,429,{error:'Please wait a minute before sending more feedback.'});
  bucket.count++;buckets.set(key,bucket);
  try{
    let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>8192)return send(res,413,{error:'Feedback is too large.'})}
    let input;try{input=JSON.parse(body)}catch{return send(res,400,{error:'Invalid JSON.'})}
    if(!input||typeof input.message!=='string'||input.message.trim().length<10||input.message.trim().length>2000||!['idea','issue','coverage'].includes(input.category))return send(res,400,{error:'Choose a category and write between 10 and 2000 characters.'});
    const record={id:randomUUID(),category:input.category,message:input.message.trim(),createdAt:new Date().toISOString()};
    const dir=new URL('../data/private/',import.meta.url);await mkdir(dir,{recursive:true,mode:0o700});await appendFile(new URL('feedback.jsonl',dir),JSON.stringify(record)+'\n',{mode:0o600});
    return send(res,201,{id:record.id,message:'Thanks — your feedback has been saved.'});
  }catch{return send(res,500,{error:'Could not save feedback. Please try again.'})}
}
