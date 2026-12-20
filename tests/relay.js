// Exécution locale avec Node.js, sans réseau, sans compte et sans clé réelle.
'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm');
const fs=require('node:fs'), path=require('node:path');
const props={CLE_CADRE:'a'.repeat(64),ALCHEMY_KEY:'dummy_test_key',ADRESSE_EVM:'0x'+'b'.repeat(40)};
let status=200, response, calls=[];
const app={
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  UrlFetchApp:{fetch:(u,opts)=>{
    calls.push({url:new URL(u),opts});
    if (status===-1) throw Error(u);
    return {getResponseCode:()=>status,getContentText:()=>response};
  }}
};
vm.createContext(app);
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../Cadre.gs'),'utf8'),app);
function post(values={}) {
  const request=Object.assign({key:props.CLE_CADRE,op:'alchemy',network:'Ethereum'},values);
  const out=app.doPost({postData:{type:'text/plain;charset=UTF-8',contents:JSON.stringify(request)}});
  const raw=JSON.stringify(out).toLowerCase();
  for (const hidden of [props.CLE_CADRE,'dummy_test_key',props.ADRESSE_EVM,'opensea','seadn','never-send-me'])
    assert.ok(!raw.includes(hidden),'Donnée sensible dans la réponse');
  return out;
}
const error='ALCHEMY_ERROR', config='ALCHEMY_CONFIG', rate='ALCHEMY_RATE';
assert.equal(post({key:'d'.repeat(64)}).ok,false);
assert.equal(post({network:'__proto__'}).error,error);
assert.equal(post({network:'other.net'}).error,error);
assert.equal(post({cursor:{}}).error,error);
assert.equal(post({cursor:'x'.repeat(641)}).error,error);
const key=props.ALCHEMY_KEY;
delete props.ALCHEMY_KEY;
assert.equal(post().error,config);
props.ALCHEMY_KEY=key;
assert.equal(calls.length,0);

const token='9'.repeat(76);
const image='https://nft-cdn.alchemy.com/eth-mainnet/test';
const cid='Qm'+'v'.repeat(44);
const item={tokenId:token,tokenType:'ERC1155',name:'Titre',balance:'never-send-me',
  contract:{address:'0x'+'C'.repeat(40),name:'Série'},image:{cachedUrl:image,originalUrl:'ipfs://'+cid+'/original.gif'},
  raw:{metadata:{description:'never-send-me',animation_url:'https://example.net/never-send-me.html'}}};
response=JSON.stringify({ownedNfts:[item],pageKey:'next+cursor/&x=test',totalCount:999});
const networks={Ethereum:'eth',Base:'base',Polygon:'polygon',Optimism:'opt',Arbitrum:'arb'};
for (const [network,prefix] of Object.entries(networks)) {
  const out=post({network,owner:'never-send-me',apiKey:'never-send-me'});
  assert.deepEqual(out,{ok:true,items:[{title:'Titre',chain:network,contract:item.contract.address.toLowerCase(),token,
    standard:'ERC-1155',collection:'Série',url:image,fallback:'https://ipfs.io/ipfs/'+cid+'/original.gif'}],next:'next+cursor/&x=test'});
  const {url,opts}=calls.at(-1);
  assert.equal(url.origin,'https://'+prefix+'-mainnet.g.alchemy.com');
  assert.equal(url.pathname,'/nft/v3/'+key+'/getNFTsForOwner');
  assert.equal(url.searchParams.get('owner'),props.ADRESSE_EVM);
  assert.equal(url.searchParams.get('excludeFilters[]'),'SPAM');
  assert.equal(url.searchParams.get('pageSize'),'100');
  assert.equal(url.searchParams.has('pageKey'),false);
  assert.equal(opts.followRedirects,false);
  assert.equal(opts.headers.Authorization,undefined);
}
response=JSON.stringify({ownedNfts:[],pageKey:null});
assert.deepEqual(post({cursor:'next+cursor/&x=test'}),{ok:true,items:[],next:''});
assert.equal(calls.at(-1).url.searchParams.get('pageKey'),'next+cursor/&x=test');
assert.equal(calls.at(-1).url.searchParams.has('x'),false);

function unsafe(url){return {...item,image:{cachedUrl:url}}}
response=JSON.stringify({ownedNfts:[null,{...item,isSpam:true},{...item,tokenId:1e60},
  unsafe('javascript:alert(1)'),unsafe('https://raw2.seadn.io/test'),unsafe('https://OPENSEA.io/test'),
  unsafe('https://example.com/image?apikey=abc'),unsafe('https://example.com/redirect?dest=Open%53ea.io'),
  unsafe('https://example.com/'+key),unsafe('https://example.com/'+props.CLE_CADRE),
  unsafe('https://example.com/'+props.ADRESSE_EVM),unsafe('https://127.0.0.1/m'),
  {...item,tokenId:'0000',tokenType:'ERC721',name:key,image:{cachedUrl:image,originalUrl:'https://seadn.io/test'}},
  {...item,tokenId:'1',image:{},raw:{metadata:{image:'https://example.org/a.png'}}}
]});
const clean=post().items;
assert.equal(clean.length,2);
assert.equal(clean[0].token,'0');
assert.equal(clean[0].title,'Série #0');
assert.equal(clean[0].fallback,'');
assert.equal(clean[1].url,'https://example.org/a.png');
response=JSON.stringify({ownedNfts:[],pageKey:'same-key'});
assert.equal(post({cursor:'same-key'}).error,error);
response=JSON.stringify({ownedNfts:[],pageKey:key});
assert.equal(post().error,error);
response='bad JSON';
assert.equal(post().error,error);
for(const [http,expected] of [[429,rate],[401,config],[403,config],[503,error],[301,error],[-1,error]]){
 status=http;assert.deepEqual(post(),{ok:false,error:expected});
}
// L’API Drive reste séparée et fonctionne sans configuration Alchemy.
delete props.ALCHEMY_KEY;
app.liste_=()=>[{title:'Drive'}];
app.image_=(id,preview)=>({ok:true,id,preview});
assert.deepEqual(post({op:'list'}),{ok:true,items:[{title:'Drive'}]});
assert.deepEqual(post({op:'image',id:'file_123456',preview:true}),{ok:true,id:'file_123456',preview:true});
console.log('OK · cinq réseaux, authentification, pagination, filtres, erreurs et indépendance de Drive');
const png=Buffer.alloc(24);png.write('89504e470d0a1a0a','hex');png.write('IHDR',12);
png.writeUInt32BE(4032,16);png.writeUInt32BE(3024,20);
assert.equal(app.dimensionsOk_(png,'image/png'),true);
png.writeUInt32BE(6000,16);assert.equal(app.dimensionsOk_(png,'image/png'),false);
assert.ok(app.heif_('application/octet-stream','IMG.HEIC'));
assert.ok(app.heif_('image/heif','sample'));
console.log('OK · 4032 × 3024, grande image et HEIC');
