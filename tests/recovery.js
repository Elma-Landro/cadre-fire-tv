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
  disconnected=true;press(22);await wait(()=>errors>=3,'misses');await sleep(150);
  check(!CadreDrive.get('options',{}).paused,'unwanted pause');
  check(stage.childElementCount===1&&label()==='Item 0','last picture');
  disconnected=false;await wait(()=>label()!=='Item 0','timed retry');
  press(23);const held=label();count=7;refresh();await wait(()=>CadreDrive.items().length===7,'refresh');
  check(label()===held&&CadreDrive.get('options',{}).paused,'manual hold');
  press(82);choose('Source');press(4);press(4);
  check(get('panel').hidden&&document.title!=='CadreExit','menu exit');
  press(4);check(document.title==='CadreExit','root exit');press(82);
  check(document.title!=='CadreExit','disarm');
  for(let n=0;n<12&&document.querySelector('.active span').textContent!=='Masquer cette œuvre';n++)press(20);
  check(document.querySelector('.active span').textContent==='Masquer cette œuvre','focus');
  press(21);press(22);check(!CadreDrive.get('options',{}).hidden.length,'arrow hide');
  press(23);await wait(()=>label()!==held,'hide');
  press(82);choose('Exposition');choose('Œuvres masquées');press(4);
  check(document.querySelector('.active span').textContent==='Œuvres masquées','return focus');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
