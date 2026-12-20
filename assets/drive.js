'use strict';
window.CadreDrive=(function(){
 const LIMIT=96*1024*1024;
 let saved=null, database=null, epoch=0, inflight=new Map();
 function get(k,def){try{return JSON.parse(localStorage.getItem('cadre.'+k))||def}catch(_){return def}}
 function set(k,v){try{if(v===null)localStorage.removeItem('cadre.'+k);else localStorage.setItem('cadre.'+k,JSON.stringify(v));return true}catch(_){return false}}
 function parse(value){
  const m=String(value||'').trim().match(/^(?:https:\/\/script\.google\.com\/macros\/s\/)?([\w-]{25,256})(?:\/exec)?#([a-fA-F0-9]{64})$/);
  return m?{url:'https://script.google.com/macros/s/'+m[1]+'/exec',key:m[2].toLowerCase()}:null;
 }
 saved=parse(get('drive',null));
 function db(){
  if(!database)database=new Promise(resolve=>{
   let r;try{r=indexedDB.open('cadre-images',1)}catch(_){return resolve(null)}
   r.onupgradeneeded=()=>{r.result.createObjectStore('pictures',{keyPath:'id'}).createIndex('age','time')};
   r.onblocked=r.onerror=()=>resolve(null);r.onsuccess=()=>resolve(r.result)
  });
  return database;
 }
 async function transaction(mode,fn){
  const d=await db();if(!d)return;
  return new Promise(resolve=>{
   try{
    let result=null,tx=d.transaction('pictures',mode);
    tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>resolve(null);
    fn(tx.objectStore('pictures'),v=>{result=v});
   }catch(_){resolve(null)}
  });
 }
 function peek(item){return transaction('readonly',(s,ok)=>{
  const r=s.get(item.id);r.onsuccess=()=>{const hit=r.result;if(hit&&hit.version===item.version)ok(hit)}
 })}
 function cached(item){return transaction('readwrite',(s,ok)=>{
  const r=s.get(item.id); r.onsuccess=()=>{let x=r.result;if(x&&x.version===item.version){ok(x);x.time=Date.now();s.put(x)}}
 })}
 async function put(x,gen){
  if(gen!==epoch)return;
  await transaction('readwrite',(s)=>{
   if(gen!==epoch)return;
   let size=0;s.put(x);
   s.index('age').openCursor(null,'prev').onsuccess=function(e){
    let c=e.target.result;if(!c)return;
    size+=c.value.bytes;if(size>LIMIT)c.delete();c.continue()
   }
  })
 }
 function clear(){epoch++;inflight.clear();return transaction('readwrite',s=>s.clear())}
 // Simple HTTPS request, no session cookies, API credentials or identifiers in the URL.
 function send(access,fields,wait){
  return new Promise((resolve,reject)=>{
   let xhr=new XMLHttpRequest();
   xhr.open('POST',access.url,true);
   xhr.timeout=wait;xhr.withCredentials=false;
   xhr.setRequestHeader('Content-Type','text/plain;charset=UTF-8');
   xhr.onerror=xhr.ontimeout=()=>reject(new Error('Passerelle injoignable. Vérifie le Wi-Fi et le déploiement.'));
   xhr.onload=function(){
    let x;
    try{if(xhr.status!==200)throw Error();x=JSON.parse(xhr.responseText)}
    catch(_){return reject(new Error('Réponse Google invalide. Vérifie le déploiement.'))}
    if(x&&!x.ok&&fields.op==='alchemy'){
     const tip=x.error==='ALCHEMY_RATE'?'Quota Alchemy atteint. Réessaie plus tard.':
      x.error==='ALCHEMY_CONFIG'?'Vérifie la clé et l’adresse dans le script.':'Vérifie le déploiement du script 1.6.';
     return reject(new Error(tip))
    }
    if(!x||!x.ok)return reject(new Error(x&&x.error==='Accès refusé.'?'Clé refusée. Vérifie la liaison.':'Fichier ou dossier indisponible.'));
    resolve(x)
   };
   xhr.send(JSON.stringify(Object.assign({key:access.key},fields)));
  })
 }
 function valid(items){
  let seen=new Set(),out=[];
  for(const x of (Array.isArray(items)?items:[])){
   if(!x||typeof x.id!=='string'||!/^[-_a-zA-Z0-9]{10,180}$/.test(x.id)||seen.has(x.id))continue;
   seen.add(x.id);
   out.push({id:x.id,version:String(x.version||''),title:String(x.title||'Sans titre').slice(0,200),
    collection:String(x.collection||'').slice(0,200),chain:String(x.chain||'Drive').slice(0,100),
    artist:String(x.artist||'').slice(0,200),year:String(x.year||'').slice(0,20),
    token:String(x.token||'').slice(0,180),contract:String(x.contract||'').slice(0,180),
    onchain:x.onchain===true,w:Number(x.w)||0,h:Number(x.h)||0,
    galleries:Array.isArray(x.galleries)?x.galleries.filter(t=>typeof t==='string'):[],remote:true})
  }
  return out
 }
 async function list(value){
  const a=value?parse(value):saved,gen=epoch;if(!a)throw Error('Colle le lien complet se terminant par # et la clé.');
  const packet=await send(a,{op:'list'},150000);
  if(!Array.isArray(packet.items))throw Error('Inventaire Drive incomplet.');
  const out=valid(packet.items), skipped=Number(packet.heic)||0;
  if(!out.length&&skipped)throw Error(skipped+' HEIC/HEIF ignorés. Exporte en JPEG.');
  out.heic=skipped;
  if(!out.length&&value)throw Error('Aucune image disponible dans ce dossier.');
  if(epoch!==gen)throw Error('Liaison annulée.');
  if(value){await clear();set('alchemy',null);saved=a;set('drive',a.url+'#'+a.key)}
  set('index',out);return out;
 }
 async function fresh(item,preview,gen){
  let packet=await send(saved,{op:'image',id:item.id,preview:preview},30000);
  if(gen!==epoch)throw Error('Liaison modifiée.');
  if(!/^image\/(?:png|jpeg|webp|gif|svg\+xml)$/.test(packet.mime)||!packet.base64||packet.base64.length>5500000)throw Error('Format non pris en charge.');
  const b=atob(packet.base64),u=new Uint8Array(b.length);
  for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  // SVGs are loaded only as isolated image resources. No HTML injection or interactive frames.
  const blob=new Blob([u],{type:packet.mime});
  const data={id:item.id,blob:blob,version:item.version,time:Date.now(),bytes:b.length,quality:16,preview:!!packet.preview};
  put(data,gen).catch(()=>{});return data
 }
 async function picture(item,preview){
  const g=epoch;
  if(!preview){const hit=await cached(item);if(hit&&(!hit.preview||hit.quality===16))return hit}
  if(!saved||g!==epoch)throw Error('Drive déconnecté');
  const id=item.id+':'+!!preview;
  if(inflight.has(id))return inflight.get(id);
  const p=fresh(item,!!preview,g);inflight.set(id,p);
  try{return await p}finally{inflight.delete(id)}
 }
 function unlink(){saved=null;set('alchemy',null);set('drive',null);set('index',null);return clear()}
 return {list,picture,clear,unlink,parse,get,set,cached,peek,put,epoch:()=>epoch,
  alchemy:(network,cursor)=>send(saved,{op:'alchemy',network,cursor},65000),linked:()=>!!saved,items:()=>saved?valid(get('index',[])):[]}
})();
