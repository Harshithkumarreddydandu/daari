import {handleHospitalRequest} from './hospital-service.mjs';
// Shared receipt/idempotency protocol with hospital partners, separate onboarding and storage.
// No public emergency API is assumed. Only explicitly enabled verified partners may receive data.
export async function handleAgencyRequest(request,options={}){
 const partners=(options.partners||[]).filter(p=>['police','ambulance'].includes(p.type));
 const url=new URL(request.url);url.pathname=url.pathname.replace(/^\/api\/agencies\//,'/api/hospitals/');
 const forwarded=new Request(url,request);
 const result=await handleHospitalRequest(forwarded,{...options,partners,secrets:{...options.secrets,HOSPITAL_ALERTS_ENABLED:options.secrets?.AGENCY_ALERTS_ENABLED==='true'?'true':'false'}});
 const text=(await result.text()).replaceAll('hospital partner','emergency-agency partner').replaceAll('receiving hospital','receiving emergency agency').replaceAll('hospital endpoint','agency endpoint');
 return new Response(text,{status:result.status,headers:result.headers});
}
