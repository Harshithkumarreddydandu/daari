import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {handleApi,processSafetyJobs} from './backend/api.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const files=new Set(['account-deletion.html','account-deletion.js','trust.css','privacy.html','support.html','trust.js','user-manual.html','docs/USER-MANUAL.md','share.html','share.js','index.html','style.css','bundle.js','sw.js','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/hero-journey.jpg','vendor/leaflet.js','vendor/leaflet.css','vendor/leaflet-LICENSE.txt']);
const types={md:'text/plain; charset=utf-8',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg'};
const server=http.createServer(async(req,res)=>{
  try{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    if(new URL(req.url,'http://localhost').pathname.startsWith('/api/')){await handleApi(req,res);return}
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return}
    let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
    name=({'delete-account':'account-deletion.html',privacy:'privacy.html',support:'support.html'})[name]||name;
    if(['account-deletion.html','privacy.html','support.html','account-deletion.js','trust.js','trust.css'].includes(name)){
      res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' https:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
    }
    if(!files.has(name))throw Error('Not found');
    const body=await readFile(path.join(root,name));
    res.setHeader('Content-Type',types[name.split('.').pop()]||'application/octet-stream');
    if(!res.hasHeader('Cache-Control'))res.setHeader('Cache-Control','no-cache');res.setHeader('X-Content-Type-Options','nosniff');
    res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404);res.end('Not found')}
});
server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;

let safetyWorkerBusy=false,activeSafetyJob=Promise.resolve(),stopping=false;
const worker=setInterval(()=>{
 if(safetyWorkerBusy||stopping)return;safetyWorkerBusy=true;
 activeSafetyJob=processSafetyJobs().catch(()=>console.error('Safety job processing unavailable; direct calling remains available.')).finally(()=>{safetyWorkerBusy=false});
},5000);worker.unref();
function shutdown(){
 if(stopping)return;stopping=true;clearInterval(worker);
 const deadline=setTimeout(()=>{console.error('Shutdown deadline reached; leased safety jobs remain recoverable on restart.');process.exit(1)},25000);deadline.unref();
 server.close(()=>{void activeSafetyJob.finally(()=>{clearTimeout(deadline);process.exit(0)})});
 server.closeIdleConnections();
}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
server.on('error',()=>{clearInterval(worker);console.error('Daari listener could not start. Check HOST and PORT.');process.exitCode=1});
const port=process.env.PORT===undefined?4173:Number(process.env.PORT);
if(!Number.isInteger(port)||port<0||port>65535){clearInterval(worker);console.error('PORT must be an integer from 0 to 65535.');process.exitCode=1}
else server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log(`Daari: http://localhost:${server.address().port}`));
