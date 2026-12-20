// Test an isolated viewer with no credentials or external network.
(async()=>{
 const press=window.fireKey, get=id=>document.getElementById(id);
 const sleep=t=>new Promise(r=>setTimeout(r,t)), stage=get('stage');
 const check=(v,m)=>{if(!v)throw Error(m)};
 const wait=async(f,m)=>{for(let i=0;i<180;i++){if(f())return;await sleep(50)}throw Error(m)};
 const label=()=>get('title').textContent;
 const choose=t=>{const el=Array.from(document.querySelectorAll('button')).find(b=>b.firstChild.textContent===t);check(el,t);el.click()};
 try{
  let disconnected=false,errors=0,refresh,count=6;
  const timer=window.setTimeout;
  window.setTimeout=(fn,t,...args)=>{if(t===900000){refresh=fn;return 0}return timer(fn,t,...args)};
  window.prompt=()=>'x'.repeat(30)+'#'+'0'.repeat(64);window.confirm=()=>true;
  window.XMLHttpRequest=class {
   open(){} setRequestHeader(){}
   send(body){
    const req=JSON.parse(body);
    if(req.op==='image'&&disconnected){errors++;setTimeout(()=>this.onerror(),5);return}
    this.status=200;
    this.responseText=JSON.stringify(req.op==='list'?{ok:true,items:Array.from({length:count},(_,i)=>({id:'testingfile'+i,title:'Item '+i,version:'1'}))}:
      {ok:true,mime:'image/svg+xml',base64:btoa('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')});
    setTimeout(()=>this.onload(),5)
   }
  };
  press(23);await wait(()=>label()==='Item 0','load');

  press(23);press(82);choose('Ordre');press(82);
  async function next(){
   const before=label();press(22);await wait(()=>label()!==before,'repeat');return label()
  }
  async function first(){
   for(let i=0;i<7;i++){
    const id=CadreDrive.get('options',{}).last;
    press(82);const position=Array.from(document.querySelectorAll('button')).find(b=>b.firstChild.textContent==='Parcourir').lastChild.textContent;press(82);
    if(position.startsWith('1 /'))return id;
    await next()
   }
   throw Error('no start')
  }
  const a=await first(), seen=new Set([label()]);
  for(let i=1;i<6;i++)seen.add(await next());
  check(seen.size===6,'incomplete lap');
  await next();check(a!==CadreDrive.get('options',{}).last,'same order');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
