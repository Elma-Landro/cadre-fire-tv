'use strict';
(function(){
 const $=id=>document.getElementById(id);
 const G=window.CadreDrive, local=window.BUILTIN, stage=$('stage'),frame=$('frame'),panel=$('panel');
 const Live=window.CadreLive,N=window.CadreNet;
 let indexing=false,indexingText='',resumeNet=false;
 const periods=[10,20,30,60,120,300,600,900,1800,3600,10800,86400],
       mats=['#000000','#f2ebdd','#ffffff','#142627'],names=['Noir','Ivoire','Blanc','Vert sombre'],
       rotations=['Paysage','Écran tourné à droite','Écran tourné à gauche','Paysage inversé'],angles=[0,-90,90,180];
 const opts=Object.assign({period:30,rotation:0,turns:[],mat:0,margin:0,labelMode:0,programs:true,hidden:[],shape:0,random:false,paused:false,
                      source:'all',filter:'all',value:'',favorites:[],last:null},G.get('options',{}));
 let remote=G.items(),library=[],hidden=[],selection=[],list=[],at=0,current=null,busy=false,version=0,timer,toast,hud,spin,prefetch;
 let stopped=false,section='',rows=[],focus=0,pending=false,onlineLabel='',failed=0,activeURL=null,filterReturn=0,setup=0;
 const save=()=>G.set('options',opts), now=()=>list[at], open=()=>!panel.hidden;
 const spare=new Map(local.map(o=>[o.id,o]));
 const modes=['Permanent','6 secondes','Sur demande'],shapes=['Tous','Portraits','Paysages','Carrés','Portraits et carrés','Paysages et carrés','Suivre l’écran'];
 let details=false,temporary=false;
 const vertical=()=>opts.rotation===1||opts.rotation===2;
 function rendering(x){
  const copy=spare.get(x.id);
  if(!copy||!copy.program||x.program!==copy.program)return x;
  if(!opts.programs)return x;
  return Object.assign({},x,{running:true,kind:'Art génératif'})
 }
 function shape(n){return n===6?(vertical()?4:5):n}
 function reselect(){
   const target=current&&current.id;rebuild(target);
   if(selection.length&&!list.length){opts.shape=0;rebuild(target);toastText('Tous les formats pour cette exposition')}
   if(!current||!now()||current.id!==now().id||!!current.running!==!!now().running||busy)display();else{layout();tick()}
 }
 function layout(){
  const mode=details?2:opts.labelMode===0||temporary?1:0;
  opts.pieceTurn=current?turnOf(current.id):0;window.CadreLabels.layout(current,mode,opts,at+1,list.length,current&&opts.favorites.indexOf(current.id)!==-1);Live.fit();
 }
 function resetLabel(){
  clearTimeout(hud);details=false;temporary=opts.labelMode===1;
  if(temporary)hud=setTimeout(()=>{temporary=false;layout()},6000);
  layout()
 }
 function brief(){
  if(!current)return;
  details=!details;layout()
 }
 function shapeOK(x,n){
  n=shape(n);if(!n)return true;
  if(turnOf(x.id)%2)x={w:x.h,h:x.w};
  if(!(x.w&&x.h))return false;
  return n===1?x.w<x.h:n===2?x.w>x.h:n===3?x.w===x.h:n===4?x.w<=x.h:x.w>=x.h
 }
 function toastText(msg,ms){
  clearTimeout(toast);$('notice').textContent=msg;$('notice').hidden=false;
  toast=setTimeout(()=>$('notice').hidden=true,ms||2300)
 }
 function fit(){
  const tall=opts.rotation===1||opts.rotation===2;
  const w=tall?innerHeight:innerWidth,h=tall?innerWidth:innerHeight;
  frame.style.width=w+'px';frame.style.height=h+'px';
  frame.style.transform='translate(-50%,-50%) rotate('+angles[opts.rotation]+'deg)';
  frame.style.fontSize=Math.max(12,Math.min(w,h)/(w<h?26:35))+'px';
  frame.classList.toggle('tall',w<h);
  frame.style.backgroundColor=mats[opts.mat];layout()
 }
 function periodText(t){return t===86400?'1 jour':t>=3600?t/3600+' h':t>=60?t/60+' min':t+' s'}
 // Preserve the stored indices used by previous releases.
 const cycle=[0,1,3,2];
 function turnOf(id){const entry=opts.turns.find(t=>t[0]===id);return entry?entry[1]:0}
 function turnPiece(d){
  if(!current||busy||retryAt)return;
  const id=current.id,turn=(turnOf(id)+d+4)%4;
  opts.turns=opts.turns.filter(t=>t[0]!==id);
  if(turn)opts.turns.push([id,turn]);
  layout();save()
 }
 function rotate(d){opts.rotation=cycle[(cycle.indexOf(opts.rotation)+d+4)%4];fit();if(opts.shape===6&&!opts.paused)reselect();save();if(!open())toastText(rotations[opts.rotation]+(opts.shape===6?' · '+shapes[shape(6)] :''))}
 function change(lst,v,d){return lst[(lst.indexOf(v)+lst.length+d)%lst.length]}
 function shuffled(a){
  for(let n=a.length-1;n>0;n--){let i=Math.floor(Math.random()*(n+1));[a[i],a[n]]=[a[n],a[i]]}return a
 }
 function rebuild(target){
  if(!local.length&&opts.source==='local')opts.source='all';
  if(opts.source==='drive'&&!remote.length)opts.source='all';
  const pool=opts.source==='walletbtc'?N.heldBTC():opts.source==='walletevm'?N.heldEVM():
   opts.source==='direct'?N.btc.concat(N.evm):opts.source==='local'?local:opts.source==='drive'?remote:local.concat(remote);
  const all=Array.from(new Map(pool.map(x=>[x.id,x])).values()).map(rendering);
  const skip=new Set(opts.hidden);
  library=all.filter(x=>!skip.has(x.id));hidden=all.filter(x=>skip.has(x.id));
  const flt=opts.filter;
  selection=library.filter(x=>flt==='all'||(flt==='onchain'&&x.onchain)||(flt==='favorites'&&opts.favorites.indexOf(x.id)>=0)||
    (flt==='gallery'&&x.galleries.indexOf(opts.value)>=0)||
    ((flt==='chain'||flt==='collection')&&x[flt]===opts.value));
  list=selection.filter(x=>shapeOK(x,opts.shape)||(opts.paused&&opts.shape===6&&x.id===target));
  if(opts.random)shuffled(list);
  at=Math.max(list.findIndex(n=>n.id===target),0);save()
 }
 function adjustShape(d){
  let n=opts.shape;
  do{n=(n+d+shapes.length)%shapes.length}while(n&&n!==6&&!selection.some(x=>shapeOK(x,n)));
  opts.shape=n;reselect()
 }
 function conceal(){
  if(busy||!current){toastText('Choisis d’abord une œuvre.');return}
  const next=list[(at+1)%list.length];
  opts.hidden.push(current.id);rebuild(next.id);close();display();
  toastText('Œuvre masquée · Rétablir dans Exposition',2800)
 }
 function recover(id){
  const target=current&&current.id;
  opts.hidden=id?opts.hidden.filter(i=>i!==id):opts.hidden.filter(i=>!hidden.some(x=>x.id===i));
  rebuild(target);
  if(!hidden.length){section='filter';focus=0;filterReturn=0}
  if(!current||!list.length||now().id!==target)display();else layout();
  toastText(id?'Œuvre réintégrée':'Œuvres réintégrées',1600);draw()
 }
 const baseTitle=document.title;
 let exitTimer,hiddenReturn=0,refreshTimer,retryTimer,retryAt=0,attempt=0,errors=0,loaded=0;
 function disarm(){
  clearTimeout(exitTimer);
  if(document.title==='CadreExit')document.title=baseTitle
 }
 function arm(){
  document.title='CadreExit';clearTimeout(exitTimer);
  exitTimer=setTimeout(disarm,1700);
  toastText('Retour encore une fois pour quitter',1700)
 }
 function diagnostic(){
  const m=window.performance&&performance.memory;
  const ram=m&&m.usedJSHeapSize?' · JS '+Math.round(m.usedJSHeapSize/1048576)+' Mio':'';
  return loaded+' lectures · '+errors+' échecs'+ram+(retryAt?' · nouvelle tentative prévue':'')
 }
 function retry(){
  if(!retryAt||busy||stopped||open()||!list.length)return;
  retryAt=0;display()
 }
 function recoverNetwork(){
  const delay=Math.min(60000,5000*Math.pow(2,Math.min(4,attempt++)));
  failed=0;retryAt=Date.now()+delay;
  if(local.length){
   const choices=local.filter(x=>!opts.hidden.includes(x.id)&&x.src&&!x.poster&&!x.program);
   const fallback=choices.length&&choices[(attempt-1)%choices.length];
   if(fallback){
    const img=document.createElement('img');img.alt=fallback.title;img.setAttribute('aria-label',fallback.title);
    img.src=fallback.src;cleanup();stage.appendChild(img);current=fallback;resetLabel()
   }
  }
  toastText('Connexion ou image indisponible · nouvel essai dans '+delay/1000+' s',4200)
 }
 window.addEventListener('online',retry);
 function scheduleDrive(){
  clearTimeout(refreshTimer);
  if(!G.linked()||opts.autoDrive===false)return;
  refreshTimer=setTimeout(()=>{
   if(!open()&&!stopped&&!busy&&!pending&&!indexing&&G.linked()&&opts.autoDrive!==false)sync(null,true);
   scheduleDrive()
  },15*60*1000)
 }
 function tick(){
  clearTimeout(retryTimer);
  if(retryAt&&!busy&&!open()&&!stopped)retryTimer=setTimeout(retry,Math.max(0,retryAt-Date.now()));
  clearTimeout(timer);clearTimeout(prefetch);
  if(retryAt||open()||stopped||opts.paused||busy||list.length<2)return;
  timer=setTimeout(()=>move(1),opts.period*1000);
  if(opts.random&&at===list.length-1)return;
  let next=list[(at+1)%list.length];
  if(next.net)prefetch=setTimeout(()=>N.image(next).catch(()=>{}),Math.min(8000,opts.period*350));
  if(next.remote&&!spare.has(next.id))prefetch=setTimeout(()=>G.picture(next,false).catch(()=>{}),Math.min(8000,opts.period*350))
 }
 function togglePause(v){
  if(retryAt&&!opts.paused&&current&&list.some(x=>x.id===current.id)){
   at=list.findIndex(x=>x.id===current.id);retryAt=0;attempt=0;layout()
  }
  opts.paused=v===undefined?!opts.paused:v;save();if(!opts.paused&&opts.shape===6)reselect();else tick();
  if(!open())toastText(opts.paused?'Œuvre maintenue · OK pour reprendre':'Lecture · '+periodText(opts.period))
 }
 // Load into a detached media element. A single replace operation keeps images mutually exclusive.
 async function prepare(item,src,tag,forceVideo){
  let video=forceVideo||/\.(?:mp4|webm)$/i.test(src)||src.indexOf('data:video/')===0;
  let el=document.createElement(video?'video':'img');el.setAttribute('aria-label',item.title);
  if(video){el.muted=!opts.videoSound;el.defaultMuted=!opts.videoSound;el.loop=true;el.playsInline=true;el.preload='auto'}
  else el.alt=item.title;
  await new Promise((ok,no)=>{
   let timeout=setTimeout(()=>done(false),14000);
   const done=good=>{clearTimeout(timeout);el.onload=el.onloadeddata=el.onerror=null;good?ok():no(new Error('Lecture impossible'))};
   el.onerror=()=>done(false);if(video)el.onloadeddata=()=>done(true);else el.onload=()=>done(true);
   el.src=src;if(video)el.load()
  });
  if(tag!==version){if(video){el.removeAttribute('src');el.load()}return null}
  return el
 }
 async function media(item,tag){
  const copy=spare.get(item.id);
  if(copy && (!item.remote||!copy.originalSize||item.version.endsWith('-'+copy.originalSize))){
   let temp=null;
   try{
    if(copy.poster&&location.protocol==='https:'){
     // Use an in-memory Blob so the decoder can seek without HTTP byte ranges.
     const r=await fetch(copy.src);if(!r.ok)throw Error('Média local absent');
     const blob=await r.blob();if(!blob.size)throw Error('Média vide');
     if(tag!==version)return {};
     temp=URL.createObjectURL(blob);
    }
    return {el:await prepare(item,temp||copy.src,tag,!!temp),preview:false,url:temp}
   }
   catch(e){
    if(temp)URL.revokeObjectURL(temp);
    if(copy.poster){try{return {el:await prepare(item,copy.poster,tag),preview:true}}catch(_){}}
    if(!item.remote)throw e
   }
  }
  if(item.net){
   let url;
   try{
    const blob=await N.image(item);
    if(tag!==version)return {};
    url=URL.createObjectURL(blob);
    const el=await prepare(item,url,tag);
    return {el,url,preview:false}
   }catch(e){
    if(url)URL.revokeObjectURL(url);
    const alternate=remote.find(x=>x.id===item.id);
    if(!alternate||tag!==version)throw e;
    item=alternate
   }
  }
  for(const low of [false,true]){
   if(tag!==version)return {};
   let url;
   try{
    let data=await G.picture(item,low);if(tag!==version)return {};
    url=URL.createObjectURL(data.blob);
    let el=await prepare(item,url,tag);
    return {el:el,url:url,preview:data.preview}
   }catch(e){if(url)URL.revokeObjectURL(url);if(low||!url)throw e}
  }
 }
 function cleanup(){
  Live.clear();
  const old=stage.firstElementChild;
  if(old){stage.removeChild(old);if(old.tagName==='VIDEO'){old.pause();old.removeAttribute('src');old.load()}}
  if(activeURL){URL.revokeObjectURL(activeURL);activeURL=null}
 }
 function liveDisplay(item,tag){
  cleanup();current=Object.assign({},item);activeURL=null;
  const fallback=()=>{
   if(version!==tag||!Live.active())return;
   const copy=spare.get(item.id);
   toastText('Rendu indisponible · visuel d’origine',3500);
   display(false,1,Object.assign({},item,copy,{running:false,still:true}))
  };
  const started=()=>{
   if(tag!==version)return;
   clearTimeout(spin);$('spinner').hidden=true;
   Live.fit();busy=false;failed=0;
   tick()
  };
  const box=Live.attach(item.program,item.title,started,fallback);
  stage.appendChild(box);opts.last=item.id;save();resetLabel();if(open())draw();
 }
 async function display(info,direction,override){
  retryAt=0;clearTimeout(retryTimer);
  const tag=++version,item=override||now();busy=true;tick();
  N.cancelExcept(item&&item.net?item.id:null);
  if(Live.active())cleanup();
  clearTimeout(spin);$('spinner').hidden=true;
  $('empty').hidden=!!item;
  const first=!local.length&&!G.linked()&&!library.length;
  $('welcome').hidden=!first;$('noMatch').hidden=first;
  if(!item){cleanup();current=null;busy=false;resetLabel();return}
  spin=setTimeout(()=>{$('spinner').hidden=false},550);
  if(item.running){
   if(stopped){busy=false;clearTimeout(spin);current=item;return}
   try{liveDisplay(item,tag);return}
   catch(e){cleanup();return display(false,1,Object.assign({},item,spare.get(item.id),{running:false,still:true}))}
  }
  try{
   const obj=await media(item,tag);
   if(tag!==version||!obj.el){if(obj.url)URL.revokeObjectURL(obj.url);return}
   attempt=0;loaded++;cleanup();activeURL=obj.url;
   stage.appendChild(obj.el);
   if(item.net){item.w=obj.el.naturalWidth;item.h=obj.el.naturalHeight}
   if(obj.el.tagName==='VIDEO'&&!stopped)obj.el.play().catch(()=>{
    if(tag===version&&!stopped)toastText('Animation indisponible sur cet appareil.',3500)
   });
   current=Object.assign({},item,{isPreview:!!(obj.preview||item.still)});failed=0;
   opts.last=item.id;save();resetLabel();if(open())draw()
  }catch(e){
   if(tag!==version)return;
   failed++;errors++;
   if(!opts.paused&&failed<Math.min(3,list.length)){
    toastText('Œuvre indisponible · passage à la suivante');
    at=(at+list.length+(direction||1))%list.length;return display(false,direction)
   }
   recoverNetwork()
  }finally{if(tag===version){busy=false;clearTimeout(spin);$('spinner').hidden=true;tick()}}
 }
 function move(d){if(!list.length){show();return}if(d===1&&at===list.length-1&&opts.random&&list.length>1){
   const previous=now(),first=list[0];shuffled(list);
   if(list[0]===previous||list.length>2&&list[0]===first){
    const pos=list.findIndex(x=>x!==previous&&(list.length===2||x!==first));
    [list[0],list[pos]]=[list[pos],list[0]]
   }
  }
  at=(at+d+list.length)%list.length;display(false,d)}
 function favorite(){
  if(!current||busy||retryAt)return;
  let i=opts.favorites.indexOf(current.id);
  if(i<0)opts.favorites.push(current.id);else opts.favorites.splice(i,1);
  if(opts.filter==='favorites'){rebuild(current.id);display(false)}
  toastText(i<0?'Ajout aux favoris':'Retrait des favoris');save();layout()
 }
 function close(){panel.hidden=true;section='';layout();tick()}
 function pick(filter,value){
  opts.filter=filter;opts.value=value||'';rebuild(null);
  if(selection.length&&!list.length){opts.shape=0;rebuild(null);toastText('Tous les formats pour cette exposition')}
  close();display(true)
 }
 function source(s){
  attempt=0;failed=0;opts.source=s;opts.filter='all';opts.shape=0;rebuild(null);close();display(true)
 }
 async function inventory(network){
  if(indexing||pending)return toastText('Actualisation déjà en cours.');
  let address='';
  if(!network){
   address=(window.prompt('Adresse publique Bitcoin à transmettre à TokenScan pour lire les cartes Counterparty. Jamais de clé privée ni de phrase de récupération.','')||'').trim();
   if(!address)return
  }
  const origin=section;
  indexing=true;
  const status=t=>{indexingText=t;if(open())$('status').textContent=t};
  try{
   const n=network?await N.alchemy(network,status):await N.tokenScan(address,status);
   const wallet=network?'walletevm':'walletbtc';
   if((n&&open()&&section===origin)||opts.source===wallet)source(wallet);
   toastText(n?n+' références · '+(network||'Bitcoin'):'Aucun actif compatible pour ce compte.',4300)
  }catch(e){toastText(e.message,5500)}
  finally{indexing=false;indexingText='';if(open())draw()}
 }
 async function forget(){
  if(indexing||pending)return toastText('Attends la fin de la mise à jour.');
  if(!window.confirm('Retirer les inventaires TokenScan et Alchemy de la TV et vider le cache ?'))return;
  G.set('tokens',null);G.set('alchemy',null);source('all');await G.clear();toastText('Inventaires et cache effacés')
 }
 async function sync(link,quiet){
  if(pending)return;
  pending=true;let serial=++setup;
  onlineLabel='Synchronisation…';if(open())draw();if(!quiet)toastText('Lecture du dossier Drive…',4800);
  try{
   let fresh=await G.list(link);if(serial!==setup)return;
   const unchanged=!link&&JSON.stringify(fresh)===JSON.stringify(remote);
   remote=fresh;
   if(unchanged){onlineLabel='';if(!quiet)toastText(remote.length+' images'+(fresh.heic?' · '+fresh.heic+' HEIC/HEIF ignorés':''),4500);return}
   if(link){opts.hidden=[];opts.favorites=[];opts.source='all';opts.filter='all';opts.shape=0;opts.value='';close()}
   if(link){rebuild((remote.find(x=>!spare.has(x.id))||remote[0]).id);display(true)}
   else if(['drive','all'].includes(opts.source)){
    const id=current&&current.id;rebuild(id);
    if(current&&now()&&now().id===id&&current.version===now().version&&(Live.active()||opts.paused)){
      current=Object.assign({},current,now());layout()
    }else display()
   }
   onlineLabel='';if(!quiet||fresh.heic)toastText(remote.length+' images Drive'+(fresh.heic?' · '+fresh.heic+' HEIC/HEIF ignorés':''),5000)
  }catch(err){
   onlineLabel='Actualisation impossible';toastText(err.message,6500)
  }finally{pending=false;scheduleDrive();if(open())draw()}
 }
 function connect(){
  if(pending)return;
  const value=window.prompt('Liaison Google Drive · Colle l’adresse de ton script suivie de # et du code CLE_CADRE. Jamais de clé de portefeuille ni de mot de passe Google.','');
  if(value&&value.trim())sync(value.trim(),false)
 }
 function unlink(){
  if(!window.confirm('Retirer la liaison et les copies locales du Drive ? Les originaux resteront intacts.'))return;
  setup++;clearTimeout(refreshTimer);G.unlink();opts.turns=opts.turns.filter(t=>spare.has(t[0]));['title','credit','collection','edition','chain','facts','count','menu'].forEach(id=>$(id).textContent='');opts.last=null;opts.hidden=[];opts.favorites=[];opts.value='';remote=[];onlineLabel='';source('local');toastText('Drive déconnecté')
 }
 function action(label,value,fn,group){rows.push({label,value,fn,group})}
 function submenu(name){filterReturn=focus;section=name;focus=0;draw()}
 function options(){
  rows=[];const status= $('status');status.textContent=indexingText||onlineLabel||list.length+(list.length===1?' œuvre':' œuvres');
  if(section==='alchemy'){
   for(const name of N.networks)action(name,'Actualiser',()=>inventory(name),name==='Ethereum'?'Alchemy · un réseau à la fois':'');
   action('Retour','‹',back);return
  }
  if(section==='sources'){
   const heldB=N.heldBTC().length,heldE=N.heldEVM().length;
   if(N.btc.length+N.evm.length)action('Catalogue en ligne',String(N.btc.length+N.evm.length),()=>source('direct'));
   action('Actualiser via TokenScan','›',()=>inventory(''),'Mes adresses publiques');
   if(heldB)action('Mes cartes Bitcoin',String(heldB),()=>source('walletbtc'));
   action('Actualiser via Alchemy','›',()=>G.linked()?submenu('alchemy'):toastText('Relie le script Google 1.6 configuré pour Alchemy.',5000));
   if(heldE)action('Mes NFT sur Alchemy',String(heldE),()=>source('walletevm'));
   if(heldB||heldE)action('Oublier les inventaires','›',forget);

   if(local.length)action('Tout réunir','Sélection et Drive',()=>source('all'),'Sources');
   if(local.length)action('Sélection embarquée',String(local.length),()=>source('local'));
   if(remote.length)action('Drive seul',String(remote.length),()=>source('drive'));
   if(G.linked()){
    action('Actualisation Drive',opts.autoDrive===false?'Manuelle':'15 min',()=>{opts.autoDrive=opts.autoDrive===false;scheduleDrive()});
    action('Actualiser',pending?'En cours…':String(remote.length)+' images',()=>sync(null,false),'Google Drive');

    action('Changer la liaison','›',connect);
    action('Déconnecter Drive','›',unlink)
   }else action('Relier mon Drive',pending?'En cours…':'›',connect,'Google Drive');
   action('Vider le cache','96 Mio max.',async()=>{
    if(busy||indexing||pending)return toastText('Chargement en cours.');
    N.cancelExcept(null);await G.clear();toastText('Cache vidé')
   },'Stockage');
   action('Diagnostic','OK',()=>toastText(diagnostic(),7000));
   action('Retour au menu','‹',back);return
  }
  if(section==='hidden'){
   hidden.forEach((v,i)=>action(v.title,'Rétablir',()=>recover(v.id),i?'':'Œuvres masquées'));
   if(hidden.length>1)action('Tout rétablir',String(hidden.length),()=>{if(window.confirm('Réintégrer toutes les œuvres masquées de cette source ?'))recover(null)});
   action('Retour','‹',back);return
  }
  if(section==='filter'){
   action('Toutes les œuvres',String(library.length),()=>pick('all'),'Exposition');
   const fav=library.filter(x=>opts.favorites.includes(x.id));
   action('Mes favoris',String(fav.length),()=>fav.length?pick('favorites'):toastText('Ajoute une œuvre aux favoris depuis le menu.'));
   const count=library.filter(x=>x.onchain).length;
   if(count)action('On-chain',String(count),()=>pick('onchain'));
   if(hidden.length)action('Œuvres masquées',hidden.length+'  ›',()=>{hiddenReturn=focus;section='hidden';focus=0;draw()});
   for(const [f,title] of [['gallery','Galeries'],['chain','Réseaux'],['collection','Collections']]){
    let counts=new Map();
    library.forEach(x=>(f==='gallery'?x.galleries:[x[f]]).forEach(n=>{if(n)counts.set(n,1+(counts.get(n)||0))}));
    Array.from(counts.keys()).sort((a,b)=>a.localeCompare(b,'fr')).forEach((n,i)=>action(n,String(counts.get(n)),()=>pick(f,n),i?'':title))
   }
   return
  }
  if(section==='browse'){
   list.forEach((v,i)=>action(v.title,String(i+1),()=>{at=i;close();display(true)},i?'':'Aller à une œuvre'));return
  }
  const mainFilter=opts.filter==='all'?'Toutes':opts.filter==='onchain'?'On-chain':opts.filter==='favorites'?'Favoris':opts.value;
  if(!local.length&&!G.linked())action('Relier mon Drive','›',connect,'Premier démarrage');
  action('Exposition',mainFilter+'  ›',()=>submenu('filter'),'Collection');
  action('Parcourir',list.length?(at+1)+' / '+list.length+'  ›':'Aucune',()=>{if(list.length){submenu('browse');focus=at;draw()}else submenu('filter')});
  action('Source',({all:local.length?(G.linked()?'Tout réunir':'Embarquée'):(G.linked()?'Google Drive':'Aucune'),local:local.length?'Embarquée':'Aucune',drive:'Google Drive',direct:'En ligne',walletbtc:'Bitcoin',walletevm:'NFT'})[opts.source]+'  ›',()=>submenu('sources'));
  action('Favori',current&&opts.favorites.includes(current.id)?'♥  Oui':'♡  Non',favorite);
  action('Masquer cette œuvre',current?'OK':'—',conceal);
  if(current)action('Tourner cette œuvre',['Original','90°','180°','270°'][turnOf(current.id)],turnPiece,'Œuvre');
  action('Orientation',rotations[opts.rotation],rotate,'Écran');
  action('Format des œuvres',shapes[opts.shape],adjustShape);
  action('Défilement',opts.paused?'Suspendu':'En cours',()=>togglePause(),'Lecture');
  action('Durée',periodText(opts.period),d=>{opts.period=change(periods,opts.period,d)});
  action('Ordre',opts.random?'Aléatoire':'Dans l’ordre',()=>{opts.random=!opts.random;rebuild((current||{}).id)});
  if(local.some(x=>x.program))action('Rendu génératif',opts.programs?'Activé':'Images fixes',()=>{opts.programs=!opts.programs;save();reselect()},'Programmes locaux');
  if(local.some(x=>/\.(mp4|webm)$/i.test(x.src)))action('Son des vidéos',opts.videoSound?'Activé':'Coupé',()=>{
   opts.videoSound=!opts.videoSound;const v=stage.firstElementChild;if(v&&v.tagName==='VIDEO')v.muted=!opts.videoSound
  });
  action('Cartel',modes[opts.labelMode],d=>{opts.labelMode=(opts.labelMode+3+d)%3;resetLabel()},'Présentation');
  action('Fond',names[opts.mat],d=>{opts.mat=(opts.mat+4+d)%4;fit()});
  action('Marge',opts.margin?opts.margin+' %':'Aucune',d=>{opts.margin=change([0,2,4,6,9,12],opts.margin,d);fit()});
  if(local.length&&!G.linked())action('Relier mon Drive','›',connect,'Google Drive');
  else if(G.linked())action('Actualiser le Drive',pending?'En cours…':'⟳',()=>sync(null,false),'Google Drive');
  action('Revenir à l’œuvre','‹',()=>close())
 }
 function highlight(){
  const buttons=$('menu').querySelectorAll('button');if(!buttons.length)return;
  const label=rows[focus]&&rows[focus].label;
  if(!section){
    $('guide').textContent=label==='Tourner cette œuvre'?'← →   Quart de tour mémorisé pour cette œuvre. Le cartel reste droit.':
     label==='Orientation'?'Tourne l’écran à la main. Hors menu, ↑ tourne l’affichage.':
     label==='Format des œuvres'?(opts.shape===6?'Suivre l’écran · '+shapes[shape(6)]+' selon l’orientation.':'Choisis « Suivre l’écran » pour adapter la sélection à la rotation.'):
     '↑ ↓   Choisir    ·    ‹ ›   Régler    ·    OK   Valider    ·    Retour   Fermer'
  }
  const old=$('menu').querySelector('.active');if(old)old.classList.remove('active');
  let chosen=buttons[focus];chosen.classList.add('active');
  const box=$('menu'),b=box.getBoundingClientRect(),r=chosen.getBoundingClientRect();
  if(focus===0)box.scrollTop=0;
  else if(frame.classList.contains('tall')||opts.rotation===3){
   let rel=chosen.offsetTop-box.offsetTop;
   if(rel<box.scrollTop)box.scrollTop=rel;
   else if(rel+chosen.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=rel+chosen.offsetHeight-box.clientHeight;
  }else if(r.top<b.top)box.scrollTop+=r.top-b.top-8;else if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom+8
 }
 function activate(i,d){
  if(i<0||i>=rows.length)return;focus=i;
  const before=section;rows[i].fn(d);save();
  if(open()&&before===section)draw()
 }
 function draw(){
  options();focus=Math.min(focus,rows.length-1);
  const target=$('menu'),scroll=target.scrollTop;
  target.textContent='';
  rows.forEach((row,i)=>{
   if(row.group){let label=document.createElement('div');label.className='group';label.textContent=row.group;target.appendChild(label)}
   let b=document.createElement('button'),l=document.createElement('span'),r=document.createElement('b');
   l.textContent=row.label;r.textContent=row.value;b.appendChild(l);b.appendChild(r);
   b.onclick=e=>{e.stopPropagation();activate(i,1)};target.appendChild(b);
  });
  $('guide').textContent=section?'↑ ↓   Choisir    ·    OK   Valider    ·    Retour   Menu':'↑ ↓   Choisir    ·    ‹ ›   Régler    ·    OK   Valider    ·    Retour   Fermer';
  target.scrollTop=scroll;highlight()
 }
 function show(){
  $('notice').hidden=true;panel.hidden=false;section='';focus=0;details=false;layout();tick();draw()
 }
 function back(){
  if(open()){
   if(section==='alchemy'){section='sources';focus=filterReturn;filterReturn=2;draw()}
   else if(section==='hidden'){section='filter';focus=hiddenReturn;draw()}else if(section){section='';focus=filterReturn;draw()}
   else close()
  }else if(details){details=false;layout()}
  else arm()
 }
 window.fireKey=function(key){
  if(key!==4)disarm();
  if(key===4){back();return}
  if(key===82){if(open())close();else show();return}
  if(open()){
   if(key===19||key===20){focus=(focus+(key===19?-1:1)+rows.length)%rows.length;highlight()}
   else if(key===21&&section)back();
   else if([21,22].includes(key)&&rows[focus].fn===conceal)return;
   else if([21,22,23,66].includes(key))activate(focus,key===21?-1:1);
   else if([89,90,87,88].includes(key)){focus=Math.min(rows.length-1,Math.max(0,focus+([90,87].includes(key)?10:-10)));highlight()}
   return
  }
  if(!list.length&&G.linked()&&[23,66].includes(key)){show();return}
  if(!list.length&&!local.length&&!G.linked()&&[23,66].includes(key)){connect();return}
  if([21,88,89].includes(key))move(-1);
  else if([22,87,90].includes(key))move(1);
  else if(key===19)rotate(1);
  else if(key===20)brief();
  else if([23,66,85].includes(key))togglePause();
  else if(key===126||key===127)togglePause(key===127)
 };
 window.cadreLife=function(visible){
  if(stopped===!visible)return;
  stopped=!visible;const el=stage.firstElementChild;
  if(!visible){
   disarm();
   if(busy&&now()&&now().net){resumeNet=true;++version;busy=false;clearTimeout(spin);$('spinner').hidden=true}
   N.cancelExcept(null)
  }else if(resumeNet){resumeNet=false;display();return}
  if(!visible&&Live.active()){cleanup();++version;busy=false;clearTimeout(spin);$('spinner').hidden=true}
  else if(visible&&now()&&now().running&&!Live.active()){display();return}
  if(el&&el.tagName==='VIDEO'){if(visible)el.play().catch(()=>{});else el.pause()}
  tick()
 };
 document.addEventListener('visibilitychange',()=>window.cadreLife(!document.hidden));
 window.addEventListener('resize',fit);
 window.addEventListener('keydown',e=>{
  let code=({ArrowUp:19,ArrowDown:20,ArrowRight:22,ArrowLeft:21,Enter:23,' ':23,Escape:4,Backspace:4,m:82,M:82,ContextMenu:82,MediaPlayPause:85,i:20,r:19})[e.key];
  if(code){e.preventDefault();window.fireKey(code)}
 });
 stage.addEventListener('click',e=>{
  if(open()){back();return}
  const x=e.clientX/innerWidth;
  if(x<.24)move(-1);else if(x>.76)move(1);else show()
 });
 fit();rebuild(opts.last);
 if(!list.length&&selection.length){opts.shape=0;rebuild(opts.last)}
 display(true);
 if(G.linked())setTimeout(()=>{if(G.linked())sync(null,true)},1100)
})();
