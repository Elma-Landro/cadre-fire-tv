// Isolated private-LAN actions. Every upstream request is simulated.
(async()=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const wait=async(f,m)=>{for(let i=0;i<120;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(m)};
 const url='http://192.168.10.20:8901/#'+'a'.repeat(48);
 const btc='1'+'B'.repeat(30),eth='0x'+'b'.repeat(40),contract='0x'+'c'.repeat(40);
 const big='115792089237316195423570985008687907853269984665640564039457584007913129639935';
 const record={chainId:'1',tokenId:big,tokenAddress:contract,collectionName:'Titre de test'};
 let ticket=0,mode='ok',calls=[],release;
 const call=req=>window.cadrePhone(btoa(JSON.stringify(req)),++ticket);
 const scan=(chain,address)=>call({op:'scan',chain,address});
 const state=()=>call({op:'state'}).state;
 const finished=()=>state().scan.status!=='running';
 const presets=()=>call({op:'addresses'});
 try{
  window.XMLHttpRequest=class {
   open(method,url){this.url=url;check(method==='GET','GET')}
   send(){
    calls.push(this.url);
    const respond=body=>{this.status=200;this.response=new Blob([JSON.stringify(body)]);setTimeout(()=>this.onload(),1)};
    if(this.url.includes('tokenscan.io')){
     const page=this.url.endsWith('/1/100')?1:2;
     const done=()=>respond({address:btc,total:2,data:[{asset:mode==='stop'?'ZZZ':page===1?'AAA':'BBB',quantity:1}]});
     if(mode==='stop'){release=done;return}
     if(mode==='bad'&&page===2){setTimeout(()=>this.onerror(),1);return}
     return done()
    }
    check(this.url.startsWith('https://api.routescan.io/v2/network/mainnet/evm/1/address/'+eth+'/erc'),'host');
    if(this.url.includes('1155')){
     if(mode==='bad')return respond({items:[],link:{next:'invalid'}});
     return respond({items:[{...record,tokenId:'2',balance:'1'}],link:{}})
    }
    if(this.url.endsWith('next=test%26limit%3D0'))return respond({items:[record],link:{}});
    respond({items:[record],link:{nextToken:'test&limit=0'}})
   }
  };
  check(!presets().ok&&!scan('btc',btc).ok,'initially closed');
  window.cadrePair(url);call({op:'list'});
  const p=presets();
  check(p.ok&&p.btc===''&&p.eth==='','empty public build');
  for(const [chain,a] of [['btc','arbitrary input'],['btc','https://invalid.invalid'],['eth',eth+'0'],['eth','0x'+'c'.repeat(64)],['__proto__',eth]]){
   check(!scan(chain,a).ok,'reject malformed')
  }
  check(!calls.length,'no automatic requests');
  check(scan('btc',btc).ok&&!scan('eth',eth).ok,'one refresh at a time');
  await wait(finished,'btc');
  check(state().scan.status==='done'&&call({op:'list'}).sources.btc===2,'two pages');
  check(scan('eth',eth).ok,'eth request');await wait(finished,'eth');
  const list=call({op:'list'});
  check(list.sources.eth===2&&list.items.length===4,'two standards and one duplicate');
  check(CadreNet.heldETH()[0].arg==='f'.repeat(64),'uint256 preserved');
  check(![btc,eth].some(a=>JSON.stringify([localStorage,list,state()]).includes(a)),'account not stored or echoed');
  const old=JSON.stringify([CadreNet.heldBTC(),CadreNet.heldETH()]);
  mode='bad';
  for(const [chain,address] of [['eth',eth],['btc',btc]]){
   check(scan(chain,address).ok,'retry');await wait(finished,'read error');
   check(state().scan.status==='error'&&JSON.stringify([CadreNet.heldBTC(),CadreNet.heldETH()])===old,'preserve prior inventory')
  }
  mode='stop';scan('btc',btc);
  window.cadrePair('');release();await new Promise(r=>setTimeout(r,70));
  check(!presets().ok&&!scan('btc',btc).ok&&JSON.stringify([CadreNet.heldBTC(),CadreNet.heldETH()])===old,'disconnect');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
