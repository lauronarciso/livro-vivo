// Service worker: rede primeiro (3,5 s), cache como reserva -> atualiza sozinho quando há internet, funciona offline sem ela.
const C='pec2-trilhas-6';
const ARQ=['./','index.html','trails.json','especies.enc.json','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k.startsWith('pec2-trilhas-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/tiles/'))return; // blocos de mapa: tratados pelo app (IndexedDB)
 const net=fetch(r,{cache:'no-store'}).then(res=>{if(res.ok){const c=res.clone();caches.open(C).then(x=>x.put(r,c))}return res});
 const to=new Promise((_,rej)=>setTimeout(rej,3500));
 e.respondWith(Promise.race([net,to]).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||net)));
});
