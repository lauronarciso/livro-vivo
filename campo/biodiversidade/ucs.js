// Limites das UCs (CNUC/MMA), carregados por estado e guardados no aparelho para uso sem sinal.
const UCS=new Map();            // chave -> UC
const UF_OK=new Map();          // UF -> promessa de carga
let INDICE=null,ucEscolhida=null,indiceP=null;
const CACHE_UC='mb-uc-dados';
async function buscar(url,fresco){
  const c=('caches' in window)?await caches.open(CACHE_UC).catch(()=>null):null;
  const guardado=c?await c.match(url):null;
  if(guardado&&!fresco)return guardado.json();
  try{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(r.status);if(c)await c.put(url,r.clone());return await r.json()}
  catch(e){if(guardado)return guardado.json();throw e}
}
function carregarIndice(){if(!indiceP)indiceP=buscar('./ucs/indice.json',navigator.onLine).then(j=>{INDICE=j;mostrarGPS()}).catch(()=>{indiceP=null});return indiceP}
const naCaixa=(p,b,f=0)=>p.lon>=b[0]-f&&p.lat>=b[1]-f&&p.lon<=b[2]+f&&p.lat<=b[3]+f;
function carregarUF(u){if(!UF_OK.has(u))UF_OK.set(u,buscar('./ucs/'+u+'.json').then(l=>{
    for(const x of l)UCS.set(x.c||x.n,x);setTimeout(()=>{mostrarGPS();desenharUCs()},0)}).catch(e=>{UF_OK.delete(u);throw e}));
  return UF_OK.get(u)}
const ufsDe=p=>INDICE?Object.entries(INDICE.ufs).filter(([,v])=>naCaixa(p,v.bb,.1)).map(([u])=>u):[];
const carregadas=new Set();
async function garantirDados(p){if(!p)return false;await garantirMun(p);if(!INDICE)await carregarIndice();if(!INDICE)return false;
  const faltam=ufsDe(p).filter(u=>!carregadas.has(u));if(!faltam.length)return true;
  const r=await Promise.allSettled(faltam.map(u=>carregarUF(u).then(()=>carregadas.add(u))));return r.every(x=>x.status==='fulfilled')}
const temDados=p=>!!INDICE&&ufsDe(p).every(u=>carregadas.has(u));

function noAnel(p,a){let d=false;for(let i=0,j=a.length-1;i<a.length;j=i++){const[xi,yi]=a[i],[xj,yj]=a[j];
  if(((yi>p.lat)!==(yj>p.lat))&&(p.lon<(xj-xi)*(p.lat-yi)/(yj-yi)+xi))d=!d}return d}
const naUC=(p,u)=>naCaixa(p,u.bb)&&u.p.some(pol=>noAnel(p,pol[0])&&!pol.slice(1).some(b=>noAnel(p,b)));
const integral=u=>/integral|^pi$/i.test(u.gr);
const area=u=>(u.bb[2]-u.bb[0])*(u.bb[3]-u.bb[1]);
// proteção integral primeiro; depois a menor (mais específica)
const ucsNoPonto=p=>p?[...UCS.values()].filter(u=>naUC(p,u)).sort((a,b)=>integral(b)-integral(a)||area(a)-area(b)):[];
function ucPrincipal(p){const l=ucsNoPonto(p);return l.find(u=>(u.c||u.n)===ucEscolhida)||l[0]||null}
function maisProxima(p,maxKm=10){const kx=111.32*Math.cos(p.lat*Math.PI/180),ky=110.57,f=maxKm/100;let melhor=null,d2=maxKm*maxKm;
  for(const u of UCS.values()){if(!naCaixa(p,u.bb,f))continue;
    for(const pol of u.p){const a=pol[0];for(let i=1;i<a.length;i++){
      const x1=(a[i-1][0]-p.lon)*kx,y1=(a[i-1][1]-p.lat)*ky,dx=(a[i][0]-a[i-1][0])*kx,dy=(a[i][1]-a[i-1][1])*ky,L=dx*dx+dy*dy;
      const t=L?Math.max(0,Math.min(1,-(x1*dx+y1*dy)/L)):0,d=(x1+t*dx)**2+(y1+t*dy)**2;
      if(d<d2){d2=d;melhor=u}}}}
  return melhor?{u:melhor,km:Math.sqrt(d2)}:null}

// ---------- municípios (IBGE, via geodata-br): usado quando o ponto está fora de UC e na planilha ----------
let MUN_IND=null,munIndP=null;const MUN=new Map(),munP=new Map(),munOk=new Set();
function carregarMunIndice(){if(!munIndP)munIndP=buscar('./mun/indice.json',navigator.onLine).then(j=>{MUN_IND=j}).catch(()=>{munIndP=null});return munIndP}
const ufsMun=p=>MUN_IND?Object.entries(MUN_IND.ufs).filter(([,v])=>naCaixa(p,v.bb,.01)).map(([u])=>u):[];
function carregarMun(u){if(!munP.has(u))munP.set(u,buscar('./mun/'+u+'.json').then(l=>{MUN.set(u,l);munOk.add(u);setTimeout(mostrarGPS,0)}).catch(e=>{munP.delete(u);throw e}));return munP.get(u)}
async function garantirMun(p){if(!MUN_IND)await carregarMunIndice();if(MUN_IND)await Promise.allSettled(ufsMun(p).map(carregarMun))}
function municipioDe(p){if(!p)return null;for(const u of ufsMun(p)){const m=(MUN.get(u)||[]).find(x=>noMun(p,x));if(m)return{n:m.n,uf:u}}return null}
const rotMun=m=>m?m.n+' ('+m.uf+')':'';
// paridade sobre todos os anéis: vale para ilhas e buracos
const noMun=(p,m)=>naCaixa(p,m.bb)&&m.p.flat().reduce((d,a)=>noAnel(p,a)?!d:d,false);

function situacao(p){if(!p)return'SEMGPS';if(ucsNoPonto(p).length)return'UC';return temDados(p)?'FORA':'SEMDADOS'}
const km=v=>v<1?Math.round(v*1000)+' m':v.toFixed(1).replace('.',',')+' km';
function nomeSit(p){const u=ucPrincipal(p);if(u)return u.n;if(!p)return'Sem localização';
  const m=rotMun(municipioDe(p));
  if(m)return'Município de '+m+(temDados(p)?' · fora de UC':'');
  return temDados(p)?'Fora de unidade de conservação':'Local ainda não identificado'}
function curtoSit(r){return r.situacao==='UC'?r.ucNome:r.situacao==='FORA'?'Fora de UC':r.situacao==='SEMGPS'?'Sem local':'UC a identificar'}
// o que vai gravado em cada registro
function dadosUC(p){const l=ucsNoPonto(p),u=ucPrincipal(p);
  return {situacao:situacao(p),localNome:nomeSit(p),ucNome:u?u.n:'',ucCodigo:u?u.c:'',ucCategoria:u?u.cat:'',ucEsfera:u?u.esf:'',ucLimite:u?(u.q?'limite '+u.q:'memorial descritivo'):'',ucUF:(municipioDe(p)||{}).uf||(u?u.uf:''),ucMunicipio:(municipioDe(p)||{}).n||'',
    ucOutras:l.filter(x=>x!==u).map(x=>x.n).join('; ')}}

function mostrarUCs(p){const l=ucsNoPonto(p),u=ucPrincipal(p);
  for(const id of ['ucBox','ucBox2']){const el=document.getElementById(id);if(!el)continue;
    let h='';
    if(l.length>1)h='Há '+l.length+' UCs sobrepostas neste ponto. Registrar em:<select>'+l.map(x=>`<option value="${esc(x.c||x.n)}"${x===u?' selected':''}>${esc(x.n)}</option>`).join('')+'</select>';
    else if(u){h='<span class="mudo">'+esc([u.cat,u.esf,u.uf].filter(Boolean).join(' · '))+'</span>';
    if(u&&u.q)h+='<div class="aviso">No CNUC o limite desta UC é '+(u.q==='estimado'?'apenas uma estimativa':'um desenho esquemático da localização')+'. Confirme em campo.</div>';}
    else if(p&&temDados(p)){const m=maisProxima(p);if(m)h='<span class="mudo">UC mais próxima: '+esc(m.u.n)+', a '+km(m.km)+'</span>'}
    else if(p)h='<div class="aviso">Os limites desta região não estão no aparelho. O registro guarda a coordenada e a UC é identificada no envio.</div>';
    if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;const s=el.querySelector('select');if(s)s.onchange=()=>{ucEscolhida=s.value;mostrarGPS()}}}}

function desenharUCs(){if(typeof mapa==='undefined'||!mapa||!camUCs)return;camUCs.clearLayers();
  for(const u of UCS.values())L.polygon(u.p.map(pol=>pol.map(a=>a.map(([x,y])=>[y,x]))),{color:integral(u)?'#18965f':'#c8811a',weight:1.5,fillOpacity:.08,interactive:false}).addTo(camUCs)}
async function infoPonto(extra){const p=pontoMapa;await garantirDados(p);if(p!==pontoMapa)return;
  document.getElementById('mapaInfo').innerHTML='📍 '+fmtCoord(p)+' · <b>'+esc(nomeSit(p))+'</b>'+(extra?'<br><span style="color:#6b6f76">'+esc(extra)+'</span>':'')}

// ---------- tela de configurações: estados guardados ----------
async function mostrarUFs(){await carregarIndice();const info=document.getElementById('ufInfo'),box=document.getElementById('ufLista');
  if(!INDICE){info.textContent='Os limites ainda não foram instalados neste app (ou falta internet).';box.innerHTML='';return}
  const c=('caches' in window)?await caches.open(CACHE_UC):null;
  const tem=new Set(c?(await c.keys()).filter(r=>r.url.includes('/ucs/')).map(r=>r.url.split('/').pop().replace('.json','')):[]);
  info.textContent=INDICE.total+' UCs · '+INDICE.fonte+'. Toque no estado, com internet, antes de ir a campo.';
  box.innerHTML=Object.entries(INDICE.ufs).map(([u,v])=>`<button type="button" data-u="${u}" class="${tem.has(u)?'on':''}">${u==='BR'?'Outras':u}${tem.has(u)?' ✓':''}<small>${v.n} UCs</small></button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>baixarUF(b.dataset.u).then(mostrarUFs))}
async function baixarUF(u){await carregarMunIndice();if(MUN_IND&&MUN_IND.ufs[u])await carregarMun(u).catch(()=>{});try{await carregarUF(u);carregadas.add(u);toast(u+' guardado no aparelho ✓')}catch(e){toast('Não consegui baixar '+u+'. Confira a internet.')}}
async function baixarTodas(){if(!INDICE)return;const mb=Object.values(INDICE.ufs).reduce((a,v)=>a+v.kb,0)/1024;
  if(!confirm('Baixar os limites do Brasil inteiro ('+mb.toFixed(1)+' MB)?'))return;for(const u of Object.keys(INDICE.ufs))await baixarUF(u);mostrarUFs()}
