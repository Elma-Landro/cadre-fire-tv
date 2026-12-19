'use strict';
// Trusted local asset names. No network media from Drive ever becomes an HTML frame.
window.CadreLive=(function(){
 const valid=new Map(window.BUILTIN.filter(x=>/^[a-z0-9][a-z0-9_-]*$/.test(x.program||'')&&x.w>0&&x.h>0).map(x=>[x.program,x]));
 let slot=null;
 function fit(){
  if(!slot)return;
  const {box,frame,w,h,cap}=slot;
  const sw=box.clientWidth,sh=box.clientHeight;
  if(!sw||!sh)return;
  const ratio=w/h,scale=Math.min(sw/w,sh/h),W=Math.max(1,Math.floor(w*scale)),H=Math.max(1,Math.floor(h*scale));
  // Cap the drawing buffer on the Lite.
  const inside=Math.min(cap,W);
  frame.style.width=inside+'px';frame.style.height=Math.round(inside/ratio)+'px';
  frame.style.transform='translate(-50%,-50%) scale('+(W/inside)+')'
 }
 function clear(){
  if(!slot)return;
  const old=slot;slot=null;
  clearTimeout(old.timeout);if(old.frame.parentNode)old.frame.remove();
 }
 function attach(name,title,ready,failed){
  clear();
  if(!valid.has(name))throw Error('Programme absent');
  const box=document.createElement('div'),frame=document.createElement('iframe');
  box.setAttribute('aria-label',title);box.className='program';
  box.dataset.program=name;
  const {w,h}=valid.get(name),cap=960;
  const token=slot={box,frame,w,h,cap,name,ready,failed,settled:false};
  frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('allow','autoplay');
  frame.setAttribute('referrerpolicy','no-referrer');frame.title=title;frame.tabIndex=-1;
  frame.src='art/'+name+'.html';
  token.timeout=setTimeout(()=>{if(slot===token&&!token.settled)failed()},18000);
  box.appendChild(frame);return box
 }
 window.addEventListener('message',e=>{
  if(!slot||e.source!==slot.frame.contentWindow||!e.data||e.origin!=='null')return;
  const action=e.data.cadre;
  if(action==='failed'){slot.failed();return}
  if(action!=='ready'||slot.settled)return;
  clearTimeout(slot.timeout);slot.settled=true;slot.box.dataset.ready='true';slot.ready()
 });
 return {attach,fit,clear,active:()=>slot&&slot.name,ok:()=>!!slot&&slot.settled}
})();
