const CACHE='registro-campo-pec-v31';
const ASSETS=['./','./index.html','./config.js','./limites-pec.js','./trilhas-pec.js','./especies-base.js','./leaflet/leaflet.js','./leaflet/leaflet.css','./logo-pec.png','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('registro-campo-pec')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Safari não aceita resposta "redirecionada" vinda do service worker: recria a resposta limpa
function limpa(r){if(!r||!r.redirected)return r;return r.blob().then(b=>new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers}))}
const AVISO='<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;padding:24px;color:#1e4575"><h2>Registro de Campo · PEC</h2><p>Não consegui carregar o app agora. Verifique a internet e toque em recarregar.</p><button onclick="location.reload()" style="font-size:17px;padding:12px 18px;border:0;border-radius:10px;background:#1e4575;color:#fff">Recarregar</button></body>';
// rede primeiro (pega atualizações); sem sinal na mata, usa o que está guardado. Envios (POST) não passam pelo cache.
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    try{const r=await fetch(req);
      if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(req,cp)).catch(()=>{});return await limpa(r)}
      const g=await caches.match(req,{ignoreSearch:true});if(g)return g;return await limpa(r);
    }catch(err){
      const g=await caches.match(req,{ignoreSearch:true})||(req.mode==='navigate'?(await caches.match('./index.html')||await caches.match('./')):null);
      if(g)return g;
      if(req.mode==='navigate')return new Response(AVISO,{headers:{'Content-Type':'text/html; charset=utf-8'}});
      return Response.error();
    }})());
});
