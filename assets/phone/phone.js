// SPDX-License-Identifier: GPL-3.0-only
'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const icons={
  addresses:'M3 6V5Q3 3 6 3H18V7 M3 6Q3 7 6 7H21V20H5Q3 20 3 18V6 M21 11H16Q12 13 16 16H21 M16 13.5h.2',
  collection:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  exhibitions:'M2 5h20v11H2z M12 16v5 M8 21h8 M6 12l4-3 4 3 2-1 2 1',
  screen:'M2 3h20v15H2z M8 21h8 M8 7l7 3.5L8 14z',
  heart:'M12 21 3.8 12.6C-2 6 6.8-.5 12 6.2 17.2-.5 26 6 20.2 12.6Z',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  refresh:'M20 5v5h-5 M4 19v-5h5 M4 9a8.4 8.4 0 0 1 16 1 M20 15a8.4 8.4 0 0 1-16-1',
  prev:'M5 5v14 M19 5 8 12l11 7z',next:'M19 5v14 M5 5l11 7-11 7z',
  pause:'M6 4h3v16H6z M15 4h3v16h-3z',play:'M6 3l14 9-14 9z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.5',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 10l5 5 M16 15l5-5',
  rotate:'M4 13V9a6 6 0 0 1 6-6h5 M12 0l3 3-3 3 M8 10h13v9H8z M12 22h5',
  turn:'M3 8a10 10 0 0 1 17-1 M21 2v6h-6 M4 17a10 10 0 0 0 17-1 M3 22v-6h6 M9 9h6v6H9z',
  arrow:'M9 5l7 7-7 7',up:'M5 12l7-7 7 7 M12 5v15',down:'M5 12l7 7 7-7 M12 19V4',
  plus:'M12 4v16 M4 12h16',remove:'M6 6l12 12 M18 6 6 18'
 };
 function icon(type){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',icons[type]);svg.append(path);return svg
 }
 function el(tag,cls='',text){
  const e=document.createElement(tag);if(cls)e.className=cls;
  if(text!==undefined)e.textContent=text;return e
 }
 function btn(name,fn,shape,cls='',justIcon=false){
  const b=el('button',cls);b.type='button';b.onclick=fn;
  if(shape)b.append(icon(shape));
  if(justIcon){b.classList.add('icon');b.setAttribute('aria-label',name);b.title=name}
  else b.append(document.createTextNode(name));
  return b
 }
 function heading(title){
  const h=el('div','heading');h.append(el('h1','',title));return h
 }
 const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const display=x=>x.title||'Sans titre';
 const detail=x=>[x.artist||x.collection,x.year||x.chain].filter(Boolean).join(' · ')||x.token||'Œuvre';
 let token=location.hash.slice(1);
 if(token){
  try{history.replaceState(null,'',location.pathname)}catch(_){location.hash=''}
  try{sessionStorage.setItem('cadre.session',token)}catch(_){}
 }else try{token=sessionStorage.getItem('cadre.session')||''}catch(_){}
 let tab='collection',items=[],shows=[],byId=new Map(),favorites=new Set(),state={},page=[],shown=0;
 let connected=false,ready=false,writing=false,polling=false,version=0,toastTimer,showDraft=null,selecting=false,onlyFav=false;
 const nav=document.querySelector('nav');
 function toast(t){
  clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3200)
 }
 function connection(ok){
  connected=ok;$('loading').hidden=true;
  $('status').classList.toggle('on',ok);$('status').textContent=ok?'Connecté':'Hors ligne';
  $('offline').hidden=ok;$('problem').textContent=token?'Cadre inaccessible':'Scanne le QR code du cadre';
  $('retry').hidden=!token;$('app').hidden=!ok;$('dock').hidden=!ok;
  if(!ok){clearAddresses();window.scrollTo(0,0)}
 }
 async function request(body,ms=12000){
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),ms);
  try{
   const r=await fetch('/api',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal,
     headers:{'X-Cadre':token,'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(r.status===403){token='';try{sessionStorage.removeItem('cadre.session')}catch(_){}connection(false);throw Error('Session terminée')}
   if(!r.ok)throw Error('Cadre inaccessible');
   return await r.json()
  }finally{clearTimeout(timeout)}
 }
 async function load(){
  if(!token){connection(false);return}
  const v=++version;
  try{
   const data=await request({op:'list'},30000);
   if(v!==version)return;
   if(!data.ok||!Array.isArray(data.items))throw Error(data.error);
   items=data.items;byId=new Map(items.map(x=>[x.id,x]));
   favorites=new Set(data.favorites||[]);shows=data.shows||[];ready=true;
   sources=data.sources||{};revision=data.state.revision||0;
   connection(true);applyState(data.state,true);
   fill($('chain'),'Réseaux',items.map(x=>x.chain));
   fill($('group'),'Collections',items.map(x=>x.collection));
   render()
  }catch(_){if(v===version)connection(false)}
 }
 async function refresh(){
  if(writing||!token)return;
  writing=true;$('refresh').disabled=true;
  try{await load()}finally{writing=false;$('refresh').disabled=false}
 }
 async function poll(){
  if(document.hidden||polling||writing||!token||!connected||!ready)return;
  const v=version;polling=true;
  try{
   const data=await request({op:'state'},8500);
   if(v===version){
    if(!data.ok)throw Error();
    applyState(data.state);
    if((data.state.revision||0)!==revision)await refresh()
   }
  }catch(_){if(v===version)connection(false)}
  finally{polling=false}
 }
 async function command(body,message){
  if(writing){toast('Une commande est déjà en cours.');return false}
  if(!connected||!token)return false;
  writing=true;++version;
  try{
   const data=await request(body,16000);
   if(!data.ok){toast(data.error||'Commande refusée par le cadre.');return false}
   if(data.state)applyState(data.state);
   if(message)toast(message);
   if(['favorite','save','remove'].includes(body.op))await load();
   return true
  }catch(_){connection(false);return false}
  finally{writing=false}
 }
 const key=name=>command({op:'key',key:name});
 function applyState(s,force=false){
  if(!s)return;
  const changed=force||JSON.stringify(s)!==JSON.stringify(state);
  state=s;if(!changed)return;
  updateAddresses();
  drawNow();
  document.querySelectorAll('.piece').forEach(b=>b.classList.toggle('current',!selecting&&b.dataset.id===String(state.id)))
 }
 // Never send image URLs or artwork data outside the receiver. Keep a bounded memory cache.
 const thumbCache=new Map(),queue=new Map(),inflight=new Set();
 const observer='IntersectionObserver' in window?new IntersectionObserver(es=>{
  for(const entry of es){
   const tile=entry.target;
   if(entry.isIntersecting&&tile.isConnected)queue.set(tile,tile.dataset.id);
   else queue.delete(tile)
  }
  pump()
 }):null;
 function attach(tile,data){
  if(observer)observer.unobserve(tile);
  queue.delete(tile);
  if(!data)return;
  const image=el('img');image.alt='';image.src=data;
  tile.append(image)
 }
 async function thumb(id){
  inflight.add(id);
  try{
   const r=await request({op:'thumb',id},12000);
   const data=r.ok&&typeof r.data==='string'&&/^data:image\/jpeg;base64,/i.test(r.data)?r.data:null;
   if(data){
    thumbCache.set(id,data);
    if(thumbCache.size>80)thumbCache.delete(thumbCache.keys().next().value)
   }
   for(const [tile,k] of queue)if(k===id)attach(tile,data)
  }catch(_){for(const [tile,k] of queue)if(k===id)attach(tile,null)}
  finally{inflight.delete(id);pump()}
 }
 function pump(){
  if(!connected||!token||document.hidden)return;
  for(const [tile,id] of queue){
   if(inflight.size>=2)return;
   if(!tile.isConnected){queue.delete(tile);continue}
   if(thumbCache.has(id))attach(tile,thumbCache.get(id));
   else if(!inflight.has(id))thumb(id)
  }
 }
 function clean(root){
  root.querySelectorAll('.art').forEach(tile=>{if(observer)observer.unobserve(tile);queue.delete(tile)});
  root.textContent=''
 }
 function artwork(x,large=false){
  const tile=el('span','art');tile.setAttribute('aria-hidden','true');
  tile.dataset.tone=String(Array.from(String(x.id||'')).reduce((n,c)=>n+c.charCodeAt(0),0)%4);
  tile.append(el('i','mark'));if(large&&x.chain)tile.append(el('em','',x.chain));
  if(x.thumb){
   tile.dataset.id=x.id;
   if(thumbCache.has(x.id))attach(tile,thumbCache.get(x.id));
   else if(observer)observer.observe(tile)
  }
  return tile
 }
 function meta(x,tag){
  const m=el('span','meta');if(tag)m.append(el('span','eyebrow',tag));
  m.append(el('b','',display(x)),el('small','',detail(x)));return m
 }
 function transport(){
  const bar=el('div','controls');
  for(const [name,label,shape] of [
   ['info','Afficher ou masquer le cartel','info'],['prev','Œuvre précédente','prev'],
   ['pause',state.paused?'Reprendre':'Suspendre',state.paused?'play':'pause'],
   ['next','Œuvre suivante','next'],['sound',state.sound?'Couper le son':'Activer le son',state.sound?'sound':'mute']
  ])bar.append(btn(label,()=>key(name),shape,name==='pause'?'play':'',true));
  return bar
 }
 function drawNow(){
  const now=$('now'),large=$('screen');
  clean(now);clean(large);now.hidden=tab==='screen'||tab==='addresses'||!!showDraft;
  const x=byId.get(state.id)||{id:state.id,title:state.title||'Aucune œuvre'};
  const mode=state.busy?'Chargement…':state.paused?'En pause':'À l’écran';
  const position=state.total&&state.position?state.position+' / '+state.total:'';
  if(!now.hidden&&state.id){
   const track=btn('Voir la télécommande',()=>goto('screen'),null,'track',true);
   track.append(artwork(x),meta(x,mode+(position?' · '+position:'')),icon('arrow'));
   now.append(track,transport())
  }
  if(tab==='screen'){
   const hero=artwork(x,true);hero.classList.add('hero');
   large.append(hero,el('div','heroTitle',display(x)),el('div','detail',[mode,position,state.period?duration(state.period):''].filter(Boolean).join(' · ')),transport());
   const controls=el('div','actionGrid');
   for(const [k,t,s] of [['turn','Tourner l’œuvre','turn'],['rotate','Tourner l’écran','rotate'],['info','Cartel détaillé','info'],['all','Tout afficher','collection']])controls.append(btn(t,()=>key(k),s));
   large.append(controls);
   if(state.id&&byId.has(state.id))large.append(btn(favorites.has(state.id)?'Retirer des favoris':'Ajouter aux favoris',()=>favorite(state.id),'heart','wide'+(favorites.has(state.id)?' filled':'')))
  }
 }
 function favorite(id){
  command({op:'favorite',id},favorites.has(id)?'Retirée des favoris':'Ajoutée aux favoris')
 }
 function fill(select,all,values){
  const old=select.value;select.textContent='';select.add(new Option(all,''));
  Array.from(new Set(values.filter(Boolean))).sort((a,b)=>a.localeCompare(b,'fr')).forEach(v=>select.add(new Option(v,v)));
  select.value=old;if(select.selectedIndex<0)select.selectedIndex=0
 }
 function filters(){
  const q=fold($('query').value.trim()),chain=$('chain').value,collection=$('group').value;
  page=items.filter(x=>(!onlyFav||favorites.has(x.id))&&(!chain||x.chain===chain)&&(!collection||x.collection===collection)&&
   (!q||fold([x.title,x.artist,x.collection,x.chain,x.token,x.year].join(' ')).includes(q)));
  shown=0;clean($('grid'));$('count').textContent=page.length.toLocaleString('fr-FR')+(page.length===1?' œuvre':' œuvres');
  $('galleryTitle').textContent=selecting?'Sélection':onlyFav?'Favoris':'Collection';
  $('help').textContent=!items.length?'Ouvre Adresses pour ajouter tes œuvres, ou relie Drive depuis la TV.':!page.length?'Aucune œuvre pour cette sélection.':selecting?'Touche les œuvres pour les ajouter à ton exposition.':'';
  $('favorites').setAttribute('aria-pressed',String(onlyFav));
  more()
 }
 function more(){
  const end=Math.min(page.length,shown+40);
  while(shown<end){
   const x=page[shown++],card=el('article');
   const b=btn(display(x),()=>selecting?choose(x.id,b,card):command({op:'show',id:x.id},'Sélection envoyée au cadre'),null,'piece',true);
   b.classList.remove('icon');b.dataset.id=x.id;
   b.setAttribute('aria-label',(selecting?'Sélectionner ':'Exposer ')+display(x));
   b.append(artwork(x,true),meta(x));card.append(b);
   if(selecting)card.append(el('span','chosen'));
   else {
    b.classList.toggle('current',x.id===state.id);
    const saved=favorites.has(x.id);
    card.append(btn((saved?'Retirer des favoris · ':'Ajouter aux favoris · ')+display(x),()=>favorite(x.id),'heart','heart'+(saved?' filled':''),true))
   }
   $('grid').append(card)
  }
  $('more').hidden=shown>=page.length;
  if(selecting)numberCards()
 }
 function numberCards(){
  for(const card of $('grid').children){
   const b=card.firstChild,pos=showDraft.ids.indexOf(b.dataset.id);
   b.setAttribute('aria-pressed',String(pos>=0));
   const badge=card.lastChild;badge.classList.toggle('selected',pos>=0);
   badge.textContent='';badge.append(pos<0?icon('plus'):document.createTextNode(String(pos+1)))
  }
  $('done').textContent='Valider la sélection · '+showDraft.ids.length+' / 100'
 }
 function choose(id){
  const ids=showDraft.ids,pos=ids.indexOf(id);
  if(pos>=0)ids.splice(pos,1);
  else if(ids.length<100)ids.push(id);
  else return toast('Une exposition contient au maximum 100 œuvres.');
  numberCards()
 }
 function duration(t){
  return t===86400?'1 jour':t>=3600?t/3600+' h':t>=60?t/60+' min':t+' s'
 }
 function edit(show){
  showDraft=show?{id:show.id,name:show.name,ids:show.ids.slice(),seconds:show.seconds}:{name:'',ids:[],seconds:30};
  goto('exhibitions')
 }
 function drawShows(){
  const root=$('exhibitions');clean(root);
  if(!showDraft){
   root.append(heading('Expositions'),btn('Créer une exposition',()=>edit(), 'plus','primary wide'));
   if(!shows.length)root.append(el('p','message','Choisis les œuvres, leur ordre et la durée d’affichage de chacune.'));
   for(const s of shows){
    const c=el('article','showCard'),buttons=el('div','row');
    c.append(el('h2','',s.name),el('p','',s.ids.length+(s.ids.length===1?' œuvre':' œuvres')+' · '+duration(s.seconds)+' par œuvre'));
    buttons.append(btn('Lancer',async()=>{if(await command({op:'play',id:s.id}))goto('screen')},'play','primary'),
     btn('Modifier',()=>edit(s)),btn('Supprimer '+s.name,()=>{if(confirm('Supprimer l’exposition « '+s.name+' » ?'))command({op:'remove',id:s.id},'Exposition supprimée')},'remove','danger',true));
    c.append(buttons);root.append(c)
   }
   return
  }
  const d=showDraft;
  root.append(heading(d.id?'Modifier l’exposition':'Nouvelle exposition'));
  const box=el('div','editor'),name=el('label','','Nom'),title=el('input','field');
  title.placeholder='Nom de l’exposition';title.maxLength=50;title.value=d.name;title.oninput=()=>{d.name=title.value};
  name.append(title);
  const time=el('label','','Durée par œuvre'),seconds=el('select','field');
  for(const t of [10,20,30,60,120,300,600,900,1800,3600,10800,86400])seconds.add(new Option(duration(t),String(t)));
  seconds.value=d.seconds;seconds.onchange=()=>{d.seconds=Number(seconds.value)};time.append(seconds);
  box.append(name,time);root.append(box);
  root.append(btn('Choisir les œuvres · '+d.ids.length+'/100',()=>{
   selecting=true;onlyFav=false;$('query').value='';$('chain').value='';$('group').value='';goto('collection',true)
  },'collection','wide'));
  d.ids.forEach((id,i)=>{
   const x=byId.get(id)||{title:'Œuvre indisponible'},r=el('div','order'),tools=el('div','tools');
   function move(to){d.ids.splice(i,1);d.ids.splice(to,0,id);drawShows()}
   const up=btn('Monter',()=>move(i-1),'up','',true),down=btn('Descendre',()=>move(i+1),'down','',true);
   up.disabled=!i;down.disabled=i===d.ids.length-1;
   tools.append(up,down,btn('Retirer',()=>{d.ids.splice(i,1);drawShows()},'remove','danger',true));
   r.append(artwork(x),meta(x),tools);root.append(r)
  });
  const save=btn('Enregistrer',async()=>{
   if(!d.name.trim()){title.focus();return toast('Choisis un nom.')}
   if(!d.ids.length)return toast('Choisis au moins une œuvre.');
   if(await command({op:'save',...d,name:d.name.trim()},'Exposition enregistrée')){
    showDraft=null;goto('exhibitions')
   }
  },null,'primary wide');
  root.append(save,btn('Annuler',()=>{showDraft=null;goto('exhibitions')},null,'wide'))
 }
 // Fetch the optional private presets only when the paired user opens this tab.
 // User edits stay in the document and are never saved in browser storage.
 let addressesLoaded=false,gettingAddresses=false,sources={},revision=0;
 const chains=['btc','eth'];
 function addressMessage(chain,message,failed=false){
  const node=$(chain+'Message');
  node.classList.toggle('danger',failed);node.textContent=message
 }
 function clearAddresses(){
  for(const chain of chains){const input=$(chain+'Address');input.value='';delete input.dataset.edited;delete input.dataset.changed}
  addressesLoaded=false
 }
 async function presets(){
  if(addressesLoaded||gettingAddresses||!connected||!token)return;
  gettingAddresses=true;
  const session=token;
  try{
   const data=await request({op:'addresses'});
   if(!connected||token!==session||!data.ok)return;
   for(const chain of chains){
    const input=$(chain+'Address');
    if(!input.value&&!input.dataset.edited&&typeof data[chain]==='string')input.value=data[chain]
   }
   addressesLoaded=true
  }catch(_){if(connected)toast('Rouvre cet onglet pour réessayer.')}
  finally{gettingAddresses=false}
 }
 function validAddress(chain,address){
  if(chain==='btc')return /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[ac-hj-np-z02-9]{11,87})$/.test(address);
  return /^0x[0-9a-fA-F]{40}$/.test(address)&&!/^0x0{40}$/.test(address)
 }
 function updateAddresses(){
  if(tab!=='addresses')return;
  const job=state.scan||{},running=job.status==='running';
  const n=v=>v.toLocaleString('fr-FR');
  $('totalPlay').disabled=!items.length;
  $('totalPlay').textContent=items.length?'Tout afficher · '+n(items.length):'Aucune œuvre';
  for(const [id,title] of [['local','Sur la clé'],['bitcoin','Bitcoin'],['evm','Ethereum et +']]){
   const b=$(id+'Play');b.hidden=!sources[id];
   const value=n(sources[id]||0);
   if(b.dataset.count!==value){
    b.dataset.count=value;b.textContent='';
    b.append(el('strong','',value),el('span','',title))
   }
  }
  for(const chain of chains){
   const b=$(chain+'Scan'),input=$(chain+'Address'),play=$(chain+'Play');
   b.disabled=running;input.readOnly=running;
   b.textContent=running&&job.chain===chain?'En cours…':'Actualiser';
   play.hidden=!sources[chain];play.textContent='Afficher · '+n(sources[chain]||0);
   if(!input.dataset.changed||running)
    addressMessage(chain,job.chain===chain?job.message:'',job.chain===chain&&job.status==='error')
  }
 }
 async function scan(chain){
  const input=$(chain+'Address'),address=input.value.trim();
  if(!validAddress(chain,address)){
   input.dataset.changed='1';
   addressMessage(chain,chain==='eth'?'Colle une adresse publique 0x de 42 caractères.':'Colle une adresse Bitcoin publique commençant par 1, 3 ou bc1.',true);
   input.focus();return
  }
  delete input.dataset.changed;
  if(await command({op:'scan',chain,address})){
   updateAddresses();
   if(revision!==(state.revision||0))await refresh()
  }
 }
 for(const chain of chains){
  const input=$(chain+'Address');
  input.oninput=()=>{input.dataset.edited=input.dataset.changed='1';addressMessage(chain,'')};
  $(chain+'Scan').onclick=()=>scan(chain)
 }
 for(const name of ['local','bitcoin','evm','btc','eth']){
  $(name+'Play').onclick=async()=>{if(await command({op:'source',source:name}))goto('screen')}
 }
 $('totalPlay').onclick=async()=>{if(await key('all'))goto('screen')};
 function render(){
  for(const t of ['collection','exhibitions','addresses','screen'])$(t).hidden=tab!==t;
  for(const b of nav.children)if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  nav.hidden=selecting;$('done').hidden=!selecting;
  drawNow();
  if(tab==='collection'){
   const n=shown;filters();while(shown<n&&shown<page.length)more()
  }else clean($('grid'));
  if(tab==='addresses'){updateAddresses();presets()}
  if(tab==='exhibitions')drawShows();else clean($('exhibitions'))
 }
 function goto(t,keep=false){
  if(!keep&&showDraft&&t!=='exhibitions'){
   if(!confirm('Quitter sans enregistrer cette exposition ?'))return;
   showDraft=null
  }
  tab=t;render();window.scrollTo(0,0)
 }
 $('lens').append(icon('lens'));$('refresh').append(icon('refresh'));
 $('favorites').prepend(icon('heart'));
 $('refresh').onclick=$('retry').onclick=refresh;
 $('favorites').onclick=()=>{onlyFav=!onlyFav;filters()};
 $('done').onclick=()=>{selecting=false;goto('exhibitions')};
 $('query').oninput=$('chain').onchange=$('group').onchange=filters;
 $('more').onclick=more;
 for(const b of nav.children){b.prepend(icon(b.dataset.tab));b.onclick=()=>goto(b.dataset.tab)}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();pump()}});
 setInterval(poll,3000);refresh()
})();
