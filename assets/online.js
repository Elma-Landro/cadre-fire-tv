'use strict';
// User-supplied catalogue: metadata and media are fetched separately, over HTTPS.
// A remote item can supply only an image. It never becomes HTML, script or a local program.
window.CadreNet=(function(){
 const G=window.CadreDrive, L=window.CadreList, hosts=new Set(L.hosts);
 const networks={Ethereum:'ethereum',Base:'base',Polygon:'polygon-bor',Optimism:'optimism',Arbitrum:'arbitrum'};
 const btc=L.bitcoin, evm=L.evm, byAsset=new Map(), byToken=new Map(), active=new Map();
 const key=x=>[x.chain,String(x.contract||'').toLowerCase(),String(x.token||'').replace(/^#/,'')].join(':');
 for(const x of window.BUILTIN){
  if(x.chain==='Bitcoin')byAsset.set(x.title,x);else if(x.contract&&x.token)byToken.set(key(x),x)
 }
 for(const x of btc.concat(evm)){
  x.net=true;x.version='1.6';
  if(x.asset)byAsset.set(x.asset,x);else byToken.set(key(x),x)
 }
 function safe(value){
  if(typeof value!=='string'||value.length>1600||/[\s\\<>]|opensea|seadn|access_token|x-amz-signature|apikey/i.test(value))return '';
  value=value.replace(/^ar:\/\//,'https://arweave.net/').replace(/^ipfs:\/\/(?:ipfs\/)?/,'https://ipfs.io/ipfs/');
  try{
   const u=new URL(value);
   if(u.protocol!=='https:'||u.port||u.username||u.password)return '';
   if(hosts.has(u.hostname)||/^[a-z0-9-]+\.(?:arweave\.net|ipfs\.dweb\.link)$/.test(u.hostname))return u.href
  }catch(_){}
  return ''
 }
 function request(url,limit,ms,body,job){
  return new Promise((ok,no)=>{
   if(job&&job.cancelled)return no(Error('Annulé'));
   const xhr=new XMLHttpRequest();
   if(job)job.xhr=xhr;
   const bad=()=>no(Error('Contenu indisponible'));
   xhr.open(body?'POST':'GET',url,true);
   xhr.timeout=ms;xhr.withCredentials=false;xhr.responseType='blob';
   if(body)xhr.setRequestHeader('Content-Type','application/json');
   xhr.onprogress=e=>{if(e.loaded>limit||e.total>limit)xhr.abort()};
   xhr.onabort=xhr.onerror=xhr.ontimeout=bad;
   xhr.onload=()=>{
    const b=xhr.response;
    if(xhr.status!==200||!b||!b.size||b.size>limit)return bad();
    ok(b)
   };
   xhr.send(body||null)
  })
 }
 function read(blob,mode){
  return new Promise((ok,no)=>{
   const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('Lecture impossible'));reader[mode](blob)
  })
 }
 const text=b=>read(b,'readAsText');
 async function json(url,job,body){
  return JSON.parse(await text(await request(url,body?3800000:1200000,15000,body,job)))
 }
 function fromData(s){
  const p=s.indexOf(',');
  if(p<0||p>100||s.length>1900000)throw Error('Données invalides');
  const head=s.slice(0,p),v=s.slice(p+1),mime=head.slice(5).split(';')[0];
  if(/;base64/i.test(head)){
   const raw=atob(v),a=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);
   return new Blob([a],{type:mime})
  }
  return new Blob([/^[{<]/.test(v)?v:decodeURIComponent(v)],{type:mime})
 }
 async function contract(x,job){
  if(!Object.prototype.hasOwnProperty.call(networks,x.chain)||!/^0x[0-9a-f]{40}$/.test(x.contract)||!/^[0-9a-f]{64}$/.test(x.arg))throw Error('Contrat invalide');
  const url='https://'+networks[x.chain]+'-rpc.publicnode.com';
  const data='0x'+(x.standard==='ERC-1155'?'0e89341c':'c87b56dd')+x.arg;
  const r=await json(url,job,JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{to:x.contract,data},'latest']}));
  if(typeof r.result!=='string'||!/^0x[0-9a-f]+$/i.test(r.result))throw Error('Résultat invalide');
  const s=r.result.slice(2),at=2*parseInt(s.substr(0,64),16),n=parseInt(s.substr(at,64),16);
  if(!Number.isSafeInteger(at)||!Number.isSafeInteger(n)||n<1||at+64+2*n>s.length)throw Error('URI invalide');
  const buf=new Uint8Array(n);
  for(let i=0;i<n;i++)buf[i]=parseInt(s.substr(at+64+2*i,2),16);
  const v=await text(new Blob([buf]));
  if(v.startsWith('data:application/json'))return JSON.parse(await text(fromData(v)));
  if(v.startsWith('{'))return JSON.parse(v);
  const uri=safe(v.replace(/\{id\}|%7bid%7d/ig,x.arg));
  if(uri)return json(uri,job);
  throw Error('Métadonnées indisponibles')
 }
 function bounded(a,mime) {
  const b=i=>a[i]&255, le=i=>b(i)+256*b(i+1), be=i=>256*b(i)+b(i+1);
  const tag=(i,s)=>i+s.length<=a.length && s.split('').every((c,j)=>b(i+j)===c.charCodeAt(0));
  const ok=(w,h)=>w>0 && h>0 && w*h<=18000000;
  if (a.length<10) return false;
  if (mime==='image/png' && a.length>=24 && b(0)===137 && tag(1,'PNG\r\n\x1a\n') && tag(12,'IHDR'))
    return ok(65536*be(16)+be(18),65536*be(20)+be(22));
  if (mime==='image/gif' && (tag(0,'GIF87a') || tag(0,'GIF89a'))) return ok(le(6),le(8));
  if (mime==='image/webp' && tag(0,'RIFF') && tag(8,'WEBP')) {
    if (a.length>=30 && tag(12,'VP8X')) return ok(1+le(24)+65536*b(26),1+le(27)+65536*b(29));
    if (a.length>=30 && tag(12,'VP8 ') && b(23)===157 && le(24)===10753) return ok(le(26)&16383,le(28)&16383);
    if (a.length>=25 && tag(12,'VP8L') && b(20)===47) return ok(1+(le(21)&16383),1+((b(22)>>6)+(b(23)<<2)+((b(24)&15)<<10)));
  }
  if (mime==='image/jpeg' && be(0)===65496) {
    let i=2;
    while (i+8<a.length && b(i)===255) {
      while (i<a.length && b(i)===255) i++;
      const m=b(i++), n=be(i);
      if (m===218 || m===217 || n<2 || i+n>a.length) return false;
      if (m>=192 && m<=207 && m!==196 && m!==200 && m!==204)
        return n>=8 && ok(be(i+5),be(i+3));
      i+=n;
    }
  }
  return false
 }
 async function check(b,btcItem){
  const a=new Uint8Array(await read(b.slice(0,1024),'readAsArrayBuffer'));
  const tag=String.fromCharCode.apply(null,a);
  let mime;
  if(a[0]===137&&tag.substr(1,3)==='PNG')mime='image/png';
  else if(a[0]===255&&a[1]===216&&a[2]===255)mime='image/jpeg';
  else if(/^GIF8[79]a/.test(tag))mime='image/gif';
  else if(tag.startsWith('RIFF')&&tag.substr(8,4)==='WEBP')mime='image/webp';
  else if(/<svg(?:\s|>)/i.test(tag)&&!/<html|<!DOCTYPE\s+html/i.test(tag))mime='image/svg+xml';
  else throw Error('Média non pris en charge');
  if(mime!=='image/svg+xml'){
   const header=mime==='image/jpeg'?new Uint8Array(await read(b.slice(0,512*1024),'readAsArrayBuffer')):a;
   if(!bounded(header,mime))throw Error('Dimensions trop grandes ou inconnues')
  }
  if(btcItem&&mime==='image/png'&&b.size===3591)throw Error('Image générique');
  if(mime==='image/png'){
   const v=new DataView(a.buffer),w=v.getUint32(16),h=v.getUint32(20);
   if(btcItem&&((w===300&&h===180)||(w<=48&&h<=48)))throw Error('Format indisponible')
  }
  return b.slice(0,b.size,mime)
 }
 async function obtain(item,job){
  const seen=new Set(),isBTC=item.chain==='Bitcoin';
  async function one(s){
   if(job.cancelled)throw Error('Annulé');
   if(typeof s!=='string'||!s||seen.has(s))throw Error('Image absente');
   seen.add(s);
   if(s.startsWith('data:image/'))return check(fromData(s),isBTC);
   if(/^\s*<svg[\s>]/i.test(s))return check(new Blob([s]),false);
   const target=safe(s);if(!target)throw Error('Source non autorisée');
   return check(await request(target,12*1024*1024,18000,null,job),isBTC)
  }
  const sources=[item.url,item.fallback];
  for(const s of sources){if(s)try{return await one(s)}catch(_){}}
  for(const get of [safe(item.meta)&&(()=>json(safe(item.meta),job)),item.rpc&&(()=>contract(item,job))]){
   if(!get||job.cancelled)continue;
   try{
    const m=await get();
    for(const s of [m.image,m.image_url,m.image_data]){if(s)try{return await one(s)}catch(_){}}
   }catch(_){}
  }
  throw Error('Aucun visuel lisible')
 }
 function cancelExcept(id){
  for(const [k,j]of active)if(k!==id){j.cancelled=true;active.delete(k);if(j.xhr)j.xhr.abort()}
 }
 async function image(item){
  if(active.has(item.id))return active.get(item.id).promise;
  const gen=G.epoch(),ref={id:'net:'+item.id,version:item.version||'1.6'},job={};
  active.set(item.id,job);
  job.promise=(async()=>{
   try{
    const hit=await G.cached(ref);
    if(job.cancelled||gen!==G.epoch())throw Error('Annulé');
    if(hit&&Date.now()-hit.savedAt<86400000)return hit.blob;
    let blob;
    try{blob=await obtain(item,job)}
    catch(e){if(hit&&!job.cancelled&&gen===G.epoch())return hit.blob;throw e}
    if(job.cancelled||gen!==G.epoch())throw Error('Annulé');
    G.put(Object.assign({},ref,{blob,bytes:blob.size,time:Date.now(),savedAt:Date.now()}),gen).catch(()=>{});
    return blob
   }finally{if(active.get(item.id)===job)active.delete(item.id)}
  })();return job.promise
 }
 // Wallet reads are explicit. Never persist an address, balances, an API key or a partial refresh.
 const validAsset=a=>typeof a==='string'&&/^[A-Z][A-Z0-9]{2,30}$/.test(a);
 function resolveAsset(asset){
  if(!validAsset(asset))return null;
  return byAsset.get(asset)||{id:'xcp-'+asset,asset,title:asset,chain:'Bitcoin',standard:'Counterparty',collection:'Autres actifs',galleries:[],net:true,version:'1.6',url:'https://cdn.xcp.io/img/full/'+asset}
 }
 // Android performs only these two inventories through its HTTPS allowlist.
 // The browser test build uses the same providers directly.
 const nativeInventory=typeof location!=='undefined'&&location.origin==='https://appassets.androidplatform.net';
 function validAddress(chain,address){
  if(typeof address!=='string'||/\s/.test(address))return false;
  if(chain==='btc')return /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[ac-hj-np-z02-9]{11,87})$/.test(address);
  return chain==='eth'&&/^0x[0-9a-fA-F]{40}$/.test(address)&&!/^0x0{40}$/.test(address)
 }
 async function pageJSON(path,publicUrl){
  const data=await request(nativeInventory?'inventory/'+path:publicUrl,4194304,25000);
  return JSON.parse(await text(data))
 }
 function checkSession(active){
  if(!active())throw Error('Actualisation interrompue.')
 }
 // Convert a token number without losing precision, including on older WebViews.
 function tokenWord(number){
  if(typeof number!=='string'||!/^\d{1,78}$/.test(number))return '';
  const digits=Array(64).fill(0);
  for(const n of number){
   let carry=Number(n);
   for(let i=63;i>=0;i--){
    const t=digits[i]*10+carry;digits[i]=t%16;carry=Math.floor(t/16)
   }
   if(carry)return ''
  }
  return digits.map(n=>n.toString(16)).join('')
 }
 function holding(row){
  const match=byToken.get(key(row));if(match)return match;
  const arg=tokenWord(row.token);
  if(!arg||!/^0x[0-9a-f]{40}$/.test(row.contract)||row.chain!=='Ethereum')return null;
  return {id:'evm:'+key(row),chain:'Ethereum',title:row.title,collection:row.collection,
   contract:row.contract,token:'#'+row.token,standard:row.standard,galleries:[],net:true,
   version:'routescan:1',rpc:true,arg,meta:safe(row.meta)}
 }
 const heldETH=()=>G.get('routescan',[]).map(holding).filter(Boolean);
 async function routeScan(address,status,active=()=>true){
  if(!validAddress('eth',address))throw Error('Adresse Ethereum publique invalide.');
  const prefix='https://api.routescan.io/v2/network/mainnet/evm/1/address/'+address+'/erc';
  const rows=[],unique=new Set();
  for(const standard of ['721','1155']){
   let cursor='';const seen=new Set();
   do{
    checkSession(active);
    if(seen.size>=60||seen.has(cursor))throw Error('Pagination Ethereum incomplète.');
    seen.add(cursor);
    status('ERC-'+standard+' · page '+seen.size);
    const suffix=cursor?encodeURIComponent(cursor):'';
    const page=await pageJSON('eth/'+address+'/'+standard+(cursor?'?next='+suffix:''),
     prefix+standard+'-holdings?limit=100'+(cursor?'&next='+suffix:''));
    checkSession(active);
    if(!page||!Array.isArray(page.items)||!page.link||typeof page.link!=='object'||Array.isArray(page.link))
     throw Error('Réponse Routescan incomplète.');
    for(const x of page.items){
     if(!x||String(x.chainId)!=='1'||typeof x.tokenAddress!=='string'||!/^0x[0-9a-f]{40}$/i.test(x.tokenAddress)||
        !(typeof x.tokenId==='string'||Number.isSafeInteger(x.tokenId))||!tokenWord(String(x.tokenId)))
      throw Error('Référence Ethereum incomplète.');
     if(standard==='1155'&&/^0+$/.test(String(x.balance)))continue;
     const contract=x.tokenAddress.toLowerCase(),token=String(x.tokenId).replace(/^0+(?=\d)/,'');
     if(unique.has(contract+':'+token))continue;
     unique.add(contract+':'+token);
     const clean=v=>typeof v==='string'&&!v.toLowerCase().includes(address.toLowerCase())?v.trim().slice(0,160):'';
     const collection=clean(x.collectionName)||clean(x.collectionSymbol)||'Ethereum';
     const meta=typeof x.tokenUri==='string'&&!x.tokenUri.toLowerCase().includes(address.toLowerCase())?
      safe(x.tokenUri.replace(/\{id\}|%7bid%7d/ig,tokenWord(token))):'';
     rows.push({chain:'Ethereum',contract,token,standard:'ERC-'+standard,collection,title:collection+' #'+token,meta})
    }
    const next=page.link.nextToken;
    if((next!=null&&typeof next!=='string')||(!next&&page.link.next)||next&&(!page.items.length||encodeURIComponent(next).length>4096))
     throw Error('Suite de la liste Ethereum inaccessible.');
    cursor=next||'';
    if(cursor||standard==='721')await new Promise(resolve=>setTimeout(resolve,560))
   }while(cursor)
  }
  checkSession(active);
  if(!G.set('routescan',rows))throw Error('Stockage local insuffisant.');
  return rows.length
 }
 async function tokenScan(address,status,active=()=>true){
  if(!validAddress('btc',address))throw Error('Adresse Bitcoin publique invalide.');
  let count=0,total=-1;
  const names=new Set();
  for(let page=1;page<=60;page++){
   checkSession(active);
   status('TokenScan · page '+page);
   const r=await pageJSON('btc/'+address+'/'+page,'https://tokenscan.io/api/balances/'+address+'/'+page+'/100');
   checkSession(active);
   if(!r||!Array.isArray(r.data)||r.total==null||r.total===''||!Number.isSafeInteger(Number(r.total))||Number(r.total)<0||r.address!==address)throw Error('Réponse TokenScan incomplète.');
   if(total!==-1&&total!==Number(r.total))throw Error('Inventaire modifié. Réessaie.');
   total=Number(r.total);
   for(const row of r.data)if(Number(row.quantity)>0&&validAsset(row.asset)&&row.asset!=='XCP')names.add(row.asset);
   count+=r.data.length;
   if(count>total)throw Error('Taille de la liste Bitcoin incohérente.');
   if(count===total){
    const assets=Array.from(names).sort((a,b)=>Number(byAsset.has(b))-Number(byAsset.has(a)));
    if(!G.set('tokens',assets))throw Error('Espace insuffisant.');
    return assets.length
   }
   if(!r.data.length)break
  }
  throw Error('Liste incomplète. Ancienne sélection conservée.')
 }
 const heldBTC=()=>G.get('tokens',[]).map(resolveAsset).filter(Boolean);
 function resolveNFT(row){
  const local=byToken.get(key(row));if(local&&!local.net)return local;
  const url=safe(row.url)||safe(row.fallback);
  if(!url)return local||null;
  const base=local||{id:'evm:'+key(row),title:row.title||'Sans titre',chain:row.chain,collection:row.collection||'Collection',contract:row.contract,token:'#'+row.token,standard:row.standard,galleries:[]};
  return Object.assign({},base,{url,fallback:safe(row.fallback)||base.url,net:true,version:'api:'+url.slice(-100)})
 }
 const heldEVM=()=>G.get('alchemy',[]).map(resolveNFT).filter(Boolean);
 async function alchemy(network,status){
  if(!G.linked())throw Error('Relie d’abord ta passerelle Google. Voir ALCHEMY.md.');
  let cursor='';const rows=[],seen=new Set(),keys=new Set(),gen=G.epoch();
  do{
   if(seen.has(cursor)||seen.size>=55)throw Error('Pagination incomplète.');
   seen.add(cursor);status(network+' · page '+seen.size);
   const r=await G.alchemy(network,cursor);
   if(gen!==G.epoch()||!Array.isArray(r.items)||typeof r.next!=='string')throw Error('Actualisation interrompue.');
   for(const x of r.items){
    if(x.chain!==network||!/^0x[0-9a-f]{40}$/i.test(x.contract)||!/^\d+$/.test(x.token)||keys.has(key(x)))continue;
    if(resolveNFT(x)){rows.push(x);keys.add(key(x))}
   }
   cursor=r.next
  }while(cursor);
  const result=G.get('alchemy',[]).filter(x=>x.chain!==network).concat(rows);
  if(!G.set('alchemy',result))throw Error('Stockage local insuffisant.');
  return rows.length
 }
 return {btc,evm,image,cancelExcept,heldBTC,heldEVM,heldETH,validAddress,tokenScan,routeScan,alchemy,networks:Object.keys(networks)};
})();
