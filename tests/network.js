// Exécuter avec Node.js 20+ : node tests/network.js. Aucune connexion réseau.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');

class Reader {
  readAsText(blob) { this.read(blob.text()) }
  readAsArrayBuffer(blob) { this.read(blob.arrayBuffer()) }
  read(p) { p.then(x=>{this.result=x;this.onload()},()=>this.onerror()) }
}
const requests=[], saved=new Map(), cache=new Map();
let respond, aborted=0, generation=0, relay;
class FakeRequest {
  open(verb,url) { this.verb=verb;this.url=url }
  setRequestHeader() {}
  abort() { this.cancelled=true;aborted++;this.onabort() }
  send(body) {
    assert.equal(this.withCredentials,false);
    requests.push(this);
    const data=respond(this,body);
    if(data===undefined)return; // Attendre un éventuel abort().
    this.response=data instanceof Blob?data:new Blob([JSON.stringify(data)]);
    this.status=200;
    queueMicrotask(()=>{if(!this.cancelled)this.onload()});
  }
}
const G={
  epoch:()=>generation,
  get:(k,d)=>saved.get(k)||d,
  set:(k,v)=>{saved.set(k,v);return true},
  cached:async r=>cache.get(r.id),
  put:async(x,g)=>{if(g===generation)cache.set(x.id,x)},
  linked:()=>true,
  alchemy:(...args)=>relay(...args)
};
const app={
  window:{BUILTIN:[],CadreDrive:G,CadreList:{bitcoin:[],evm:[],hosts:['ipfs.io']}},
  Blob,URL,atob,XMLHttpRequest:FakeRequest,FileReader:Reader
};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../assets/online.js'),'utf8'),app);
const api=app.window.CadreNet;
const image='https://ipfs.io/ipfs/example';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="2" height="3"></svg>';
const word=n=>n.toString(16).padStart(64,'0');
function encodeURIResult(str){
  const buf=Buffer.from(str);
  return '0x'+word(32)+word(buf.length)+buf.toString('hex').padEnd(Math.ceil(buf.length/32)*64,'0');
}
async function run(){
  assert.equal(requests.length,0);
  const address='1'+'A'.repeat(30), progress=[];
  await assert.rejects(api.tokenScan('phrase invalide',()=>{}));
  assert.equal(requests.length,0);
  respond=x=>{
    assert.equal(x.verb,'GET');
    assert.equal(x.url,'https://tokenscan.io/api/balances/'+address+'/'+requests.length+'/100');
    const page=requests.length===1?['AAA','XCP','AAA']:['BBB','DDD','<HTML>'];
    return {address,total:6,data:page.map(asset=>({asset,quantity:asset==='DDD'?0:1}))};
  };
  assert.equal(await api.tokenScan(address,s=>progress.push(s)),2);
  assert.equal(progress.length,2);
  assert.equal(api.heldBTC().map(x=>x.asset).join(','),'AAA,BBB');
  assert.ok(!JSON.stringify([...saved]).includes(address));
  let p=0;
  respond=()=>({address,total:++p===1?2:3,data:[{asset:'CCC',quantity:1}]});
  await assert.rejects(api.tokenScan(address,()=>{}));
  assert.equal(api.heldBTC().map(x=>x.asset).join(','),'AAA,BBB');

  const contract='0x'+'b'.repeat(40);
  const token=(n,chain='Ethereum')=>({chain,contract,token:String(n),url:image+n});
  let pages=[];
  relay=async(net,cursor)=>{
    pages.push(cursor);
    return cursor?{items:[token(1),token(2),token(3,'Base')],next:''}:
      {items:[token(1),{...token(4),url:'http://example.org/a'}],next:'next'};
  };
  assert.equal(await api.alchemy('Ethereum',()=>{}),2);
  assert.deepEqual(pages,['','next']);
  relay=async()=>({items:[token(5,'Base')],next:''});
  assert.equal(await api.alchemy('Base',()=>{}),1);
  assert.equal(api.heldEVM().length,3);
  const before=JSON.stringify(saved.get('alchemy'));
  relay=async()=>({items:[token(6)],next:'loop'});
  await assert.rejects(api.alchemy('Ethereum',()=>{}));
  assert.equal(JSON.stringify(saved.get('alchemy')),before);
  relay=async()=>{generation++;return {items:[],next:''}};
  await assert.rejects(api.alchemy('Ethereum',()=>{}));
  assert.equal(JSON.stringify(saved.get('alchemy')),before);
  
  const item={id:'a',url:image};
  const count=requests.length;
  for(const url of ['http://ipfs.io/image','https://ipfs.io.bad.example/a','https://me@ipfs.io/a','javascript:alert(1)']){
    await assert.rejects(api.image({...item,url}));
  }
  assert.equal(requests.length,count);
  respond=()=>new Blob(['<html><svg></svg></html>'],{type:'image/png'});
  await assert.rejects(api.image(item));
  respond=()=>new Blob([new Uint8Array(12*1024*1024+1)]);
  await assert.rejects(api.image(item));
  respond=()=>new Blob([svg]);
  const start=requests.length;
  const [a,b]=await Promise.all([api.image(item),api.image(item)]);
  assert.equal(a.type,'image/svg+xml');assert.equal(b.size,a.size);
  assert.equal(await (await api.image(item)).text(),svg);
  assert.equal(requests.length-start,1);
  respond=()=>undefined;
  const waiting=api.image({...item,id:'waiting'});
  await new Promise(r=>setImmediate(r));
  api.cancelExcept('other');
  await assert.rejects(waiting);
  assert.equal(aborted,1);
  assert.ok(!cache.has('net:waiting'));

  const rpc={id:'rpc',rpc:true,chain:'Ethereum',contract,arg:word(42),standard:'ERC-721'};
  const uri='data:application/json;base64,'+Buffer.from(JSON.stringify({image_data:svg})).toString('base64');
  respond=(x,body)=>{
    assert.equal(x.verb,'POST');
    const call=JSON.parse(body);
    assert.equal(call.method,'eth_call');
    assert.equal(call.params[0].to,contract);
    assert.equal(call.params[0].data,'0xc87b56dd'+rpc.arg);
    return {result:encodeURIResult(uri)};
  };
  assert.equal(await (await api.image(rpc)).text(),svg);
  respond=()=>({result:'0x00'});
  await assert.rejects(api.image({...rpc,id:'invalid'}));
  console.log('OK · pagination, sauvegarde atomique, validation des médias, cache, annulation et lecture du contrat.');
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
else module.exports={api,encodeURIResult,setResponder:f=>{respond=f}};
