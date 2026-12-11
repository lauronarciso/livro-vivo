const CACHE='mirante-pec-v1';
const ASSETS=['./','./index.html','./dados.json','./relevo.png','./logo.png','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// rede primeiro (pega atualizações), mas desiste em 4 s; sem sinal na mata, usa o que está guardado
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const rede=new Promise((ok,er)=>{const t=setTimeout(er,4000);fetch(e.request).then(r=>{clearTimeout(t);ok(r)},er)});
  e.respondWith(rede.then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
