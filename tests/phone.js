// Private data is not needed. Use a fresh profile and a simulated folder.
(async()=>{
 const $=id=>document.getElementById(id),K=window.cadreHardware;
 const sleep=t=>new Promise(r=>setTimeout(r,t)),check=(v,m)=>{if(!v)throw Error(m)};
 const wait=async(f,m)=>{for(let i=0;i<120;i++){if(f())return;await sleep(40)}throw Error(m)};
 const url='http://192.168.10.20:8901/#'+'a'.repeat(48);
 const navigate=t=>{
  const buttons=Array.from($('menu').querySelectorAll('button'));
  const i=buttons.findIndex(b=>b.firstElementChild.textContent===t);
  check(i>=0,t);
  const old=buttons.findIndex(b=>b.classList.contains('active'));
  for(let n=0;n<Math.abs(i-old);n++)K(i<old?19:20);
  return K(23)
 };
 let ticket=0;
 const call=req=>window.cadrePhone(btoa(unescape(encodeURIComponent(JSON.stringify(req)))),++ticket);
 const state=()=>call({op:'state'}).state;
 const command=key=>call({op:'key',key});
 const opt=()=>CadreDrive.get('options',{});
 try{
  // Matrix snapshots from the original encoder, independently decoded.
  for(const [host,expected] of [['192.168.10.20:8901',3034453942],['10.0.2.16:45275',700593344],['172.31.254.251:19822',2702561920]]){
   const code=qrcode(0,'M');
   code.addData('http://'+host+'/#'+'a'.repeat(48));code.make();
   let bits=0;
   for(let y=0;y<code.getModuleCount();y++)for(let x=0;x<code.getModuleCount();x++)
    bits=(31*bits+Number(code.isDark(y,x)))>>>0;
   check(bits===expected,'pairing QR matrix')
  }
  check(!call({op:'list'}).ok,'initially closed');
  window.prompt=()=>'x'.repeat(30)+'#'+'0'.repeat(64);window.confirm=()=>true;
  window.XMLHttpRequest=class {
   open(){} setRequestHeader(){}
   send(body){
    this.status=200;
    this.responseText=JSON.stringify(JSON.parse(body).op==='list'?
      {ok:true,items:Array.from({length:3},(_,i)=>({id:'testingfile'+i,title:'Image '+i,version:'1'}))}:
      {ok:true,mime:'image/svg+xml',base64:btoa('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32"/></svg>')});
    setTimeout(()=>this.onload(),1)
   }
  };
  K(23);await wait(()=>opt().last==='testingfile0','load');
  K(82);navigate('Téléphone');K(22);
  check(navigate('Activer sur ce Wi-Fi')==='start','remote opt-in');
  window.cadrePair(url);check(!$('pairing').hidden&&$('qr').width>100,'QR');K(4);
  check($('pairing').hidden&&document.title!=='CadreExit','dismiss');
  const data=call({op:'list'}),raw=JSON.stringify(data);
  check(data.items.length===3&&!/testingfile|xxxxxx|0000000000|http:|https:/.test(raw),'metadata only');
  const [a,b,c]=data.items.map(x=>x.id);
  check(!call({op:'show',id:'testingfile0'}).ok&&!command('delete').ok,'no direct access');
  check(call({op:'thumb',id:a})===null,'thumb job');
  let result;
  await wait(()=>result=window.cadreRead(ticket),'thumbnail');
  check(result.ok&&result.data.startsWith('data:image/jpeg;base64,'),'JPEG');
  check(call({op:'show',id:b}).ok,'choose');
  await wait(()=>state().id===b&&!state().busy,'hold');check(state().paused,'paused');
  command('turn');command('rotate');
  check(state().turn===1&&state().rotation&&state().id===b,'orientations');
  check(call({op:'favorite',id:b}).ok&&call({op:'list'}).favorites[0]===b,'favorite');
  const s={op:'save',name:'Été 100 % ∙ 雪',ids:[c,b,a],seconds:60};
  for(const x of [{ids:[a,a]},{seconds:1},{ids:[]},{ids:['fake']},{name:''}]){
   check(!call(Object.assign({},s,x)).ok,'bad show')
  }
  check(call(s).ok,'save');const show=call({op:'list'}).shows[0];
  check(show.name===s.name&&show.ids.join()===s.ids.join(),'order, UTF-8');
  check(call({op:'play',id:show.id}).ok,'play');
  await wait(()=>state().id===c&&!state().busy,'start show');
  check(state().turn===0&&!state().paused&&state().period===60&&state().total===3,'slideshow');
  command('next');await wait(()=>state().id===b&&!state().busy,'next');
  check(state().turn===1&&$('stage').childElementCount===1,'held rotation, unique picture');
  command('pause');K(82);navigate('Masquer cette œuvre');
  await wait(()=>state().id===a&&!state().busy,'hidden');
  const after=call({op:'list'});
  check(after.items.length===2&&!after.favorites.length&&!after.shows[0].ids.includes(b)&&!call({op:'show',id:b}).ok,'hidden omission');
  K(82);navigate('Téléphone');check(navigate('Déconnecter le téléphone')==='stop','stop');
  window.cadrePair('');check(!call({op:'list'}).ok,'session closed');
  K(82);navigate('Exposition');navigate(s.name);
  await wait(()=>opt().last==='testingfile2'&&!opt().paused,'TV launch');
  window.cadrePair(url);
  check(call({op:'remove',id:show.id}).ok&&!call({op:'list'}).shows.length,'delete');
  window.cadreLife(false);window.cadreLife(true);
  check(!call({op:'list'}).ok&&!JSON.stringify(localStorage).includes('aaaaaaaaaaaaaaa'),'revocation');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
