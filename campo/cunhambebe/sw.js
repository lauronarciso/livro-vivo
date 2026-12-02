const CACHE='registro-campo-pec-v10';
const ASSETS=['./','./index.html','./limites-pec.js','./especies-pec.js','./logo-pec.png','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('registro-campo-pec')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// rede primeiro; sem sinal na mata, usa o que está guardado. Envios (POST) não passam pelo cache.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
