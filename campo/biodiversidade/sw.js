const CACHE='mb-uc-app-v3';
const ASSETS=['./','./index.html','./config.js','./ucs.js','./especies-base.js','./leaflet/leaflet.js','./leaflet/leaflet.css','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./logo-naturalistas.png','./leaflet/images/marker-icon.png','./leaflet/images/marker-icon-2x.png','./leaflet/images/marker-shadow.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('mb-uc-app')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
function limpa(r){if(!r||!r.redirected)return r;return r.blob().then(b=>new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers}))}
// rede primeiro; sem sinal, usa o que está guardado. Os limites (ucs/) têm cache próprio em ucs.js.
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||url.pathname.includes('/ucs/')||url.pathname.includes('/mun/'))return;
  e.respondWith((async()=>{
    try{const r=await fetch(req);
      if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp)).catch(()=>{})}
      return await limpa(r);
    }catch(err){
      return await caches.match(req,{ignoreSearch:true})||(req.mode==='navigate'&&await caches.match('./index.html'))||Response.error();
    }})());
});
