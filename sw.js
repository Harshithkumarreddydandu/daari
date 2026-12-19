const CACHE='daari-shell-e417ee06d470';
const ASSETS=['./','./index.html','./user-manual.html','./docs/USER-MANUAL.md','./style.css','./bundle.js','./manifest.webmanifest','./icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png','./icons/hero-journey.jpg','./vendor/leaflet.js','./vendor/leaflet.css','./vendor/leaflet-LICENSE.txt'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('daari-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  const scope=new URL('./',self.location.href);
  const isAppPage=event.request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html');
  const asset=ASSETS.find(asset=>new URL(asset,scope).pathname===url.pathname);
  if(!isAppPage&&!asset)return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const key=isAppPage?new URL('./index.html',scope).href:new URL(asset,scope).href;
    return await cache.match(key)||fetch(event.request);
  }));
});
