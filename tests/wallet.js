// Test isolé sans compte ni réseau, depuis la page vide.
(async()=>{
 const press=window.fireKey, stage=document.getElementById('stage');
 const sleep=t=>new Promise(r=>setTimeout(r,t));
 const wait=async(f,m)=>{for(let i=0;i<100;i++){if(f())return;await sleep(30)}throw Error(m)};
 const choose=t=>{const el=Array.from(document.querySelectorAll('button')).find(b=>b.firstChild.textContent===t);if(!el)throw Error(t);el.click()};
 const address='1'+'B'.repeat(30);
 try{
  window.prompt=()=>address;window.confirm=()=>true;
  window.XMLHttpRequest=class{
   open(m,u){this.url=u}
   send(){
    this.status=200;
    this.response=this.url.includes('tokenscan.io')?new Blob([JSON.stringify({address,total:1,data:[{asset:'EXAMPLE',quantity:1}]})]):new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>']);
    setTimeout(()=>this.onload(),1)
   }
  };
  press(82);choose('Source');choose('Actualiser via TokenScan');
  await wait(()=>stage.childElementCount===1,'image');
  press(23);if(!CadreDrive.get('options',{}).paused)throw Error('pause');
  press(82);choose('Source');choose('Oublier les inventaires');
  await wait(()=>!stage.childElementCount&&!CadreNet.heldBTC().length,'reset');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
