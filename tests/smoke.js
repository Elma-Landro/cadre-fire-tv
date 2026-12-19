// Exécuter dans une WebView de test vierge ouverte sur assets/index.html.
(async()=>{
 const press=window.fireKey, get=id=>document.getElementById(id);
 const sleep=t=>new Promise(r=>setTimeout(r,t)), stage=get('stage');
 const check=(v,m)=>{if(!v)throw Error(m)};
 const wait=async(f,m)=>{for(let i=0;i<100;i++){if(f())return;await sleep(50)}throw Error(m)};
 const label=()=>get('title').textContent;
 const choose=t=>{const el=Array.from(document.querySelectorAll('button')).find(b=>b.firstChild.textContent===t);check(el,t);el.click()};
 try{
  check(!stage.children.length&&!get('welcome').hidden&&!CadreDrive.linked(),'initial');
  press(19);check(get('frame').classList.contains('tall'),'portrait');
  press(19);check(get('frame').style.transform.includes('180deg'),'half');press(19);check(get('frame').style.transform.includes('90deg'),'third');press(19);check(get('frame').style.transform.includes('(0deg)'),'reset');
  window.prompt=()=>'x'.repeat(30)+'#'+'0'.repeat(64);window.confirm=()=>true;
  window.XMLHttpRequest=class {
   open(method,url){check(method==='POST'&&url.indexOf('#')<0,'POST')}
   setRequestHeader(){}
   send(body){
    const req=JSON.parse(body);
    this.status=200;
    this.responseText=JSON.stringify(req.op==='list'?{ok:true,items:['Test A','Test B'].map((title,i)=>({id:'testingfile'+i,title,artist:'Test',version:'1',onchain:true}))}:
      {ok:true,mime:'image/svg+xml',base64:btoa('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')});
    setTimeout(()=>this.onload(),1)
   }
  };
  press(23);await wait(()=>label()==='Test A','load');
  press(22);await wait(()=>label()==='Test B','next');
  check(stage.childElementCount===1&&get('credit').textContent==='Test','caption');
  press(23);press(82);choose('Tourner cette œuvre');press(82);
  check(stage.style.transform==='rotate(90deg)'&&CadreDrive.get('options',{}).paused,'piece');
  press(19);check(label()==='Test B'&&stage.style.transform==='rotate(90deg)','hold');
  press(21);await wait(()=>label()==='Test A','previous');check(stage.style.transform==='none','independent');
  press(22);await wait(()=>label()==='Test B','return');check(stage.style.transform==='rotate(90deg)','remember');
  press(82);choose('Tourner cette œuvre');choose('Tourner cette œuvre');choose('Tourner cette œuvre');
  check(stage.style.transform==='none','original');choose('Exposition');choose('On-chain');press(82);choose('Source');choose('Déconnecter Drive');
  await sleep(350);
  check(!CadreDrive.linked()&&!stage.children.length&&!get('welcome').hidden,'unlink');
  check(!JSON.stringify(localStorage).includes('testingfile'),'residual ID');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
