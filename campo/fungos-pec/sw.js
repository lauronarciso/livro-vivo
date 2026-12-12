const CACHE='fungos-pec-v1';
const ASSETS=['./','./index.html','./dados.js','./limites-pec.js','./logo-pec.png','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('fungos-pec')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// rede primeiro; sem sinal, usa o que está guardado. Envios não passam pelo cache.
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
 e.respondWith(fetch(q).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(q,c))}return r}).catch(()=>caches.match(q,{ignoreSearch:true})))});
