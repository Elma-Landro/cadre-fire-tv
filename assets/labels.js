'use strict';
// The label and media are laid out in display coordinates before rotating the frame.
window.CadreLabels=(function(){
 const $=id=>document.getElementById(id), hud=$('hud'), frame=$('frame'),stage=$('stage');
 const text=(id,value)=>{const e=$(id);if(e.textContent!==value)e.textContent=value};
 const join=(...items)=>items.filter(Boolean).join(' · ');
 const shorten=(id,n=8)=>id.length>2*n+2?id.slice(0,n)+'…'+id.slice(-n+2):id;
 function describe(o,expanded,number,total,fav){
  const token=o.token||'', contract=o.contract||'';
  const network=o.chain||'';
  const title=o.title||'Sans titre';
  const sameTitle=title.toLowerCase()===String(o.collection).toLowerCase();
  const id=token&&!title.includes(token)&&token.length<=14?token:'';
  text('credit',join(o.artist,o.year));
  text('title',title);
  text('collection',(sameTitle?'':o.collection||''));
  const season=!o.year&&o.collectionYear?'Collection '+o.collectionYear:'';
  text('edition',o.edition||(o.collectionBy?join(o.collectionBy,season):season));
  text('chain',join(network,expanded?'':id,fav?'♥':''));
  text('facts',expanded?[
    join(o.standard,token?shorten(token,12):'',o.supply?o.supply+' ex.':''),
    contract?'Contrat '+shorten(contract,8):'',
    join(o.kind,!o.svg&&o.w&&o.h?o.w+' × '+o.h:''),
    o.isPreview?'Aperçu fixe':''
   ].filter(Boolean).join('\n'):'');
  text('count',expanded?number+' / '+total:'');
 }
 function place(e,x,y,w,h){
  Object.assign(e.style,{left:Math.round(x)+'px',top:Math.round(y)+'px',width:Math.max(1,Math.floor(w))+'px',height:Math.max(1,Math.floor(h))+'px'})
 }
 function layout(o,mode,opts,number,total){
  const w=parseFloat(frame.style.width),h=parseFloat(frame.style.height);
  const el=stage.firstElementChild, short=Math.min(w,h), margin=short*opts.margin/100;
  const pad=short*.029;
  const turn=opts.pieceTurn||0,swap=turn%2;
  function fitArt(x,y,width,height){
   if(swap)place(stage,x+(width-height)/2,y+(height-width)/2,height,width);
   else place(stage,x,y,width,height);
   stage.style.transform=turn?'rotate('+(turn*90)+'deg)':'none'
  }
  $('title').style.fontSize='';
  frame.classList.toggle('light',opts.mat===1||opts.mat===2);
  if(!o||!mode||!el){hud.hidden=true;fitArt(margin,margin,w-2*margin,h-2*margin);return}
  const expanded=mode===2;
  const nativeRatio=(el.videoWidth||el.naturalWidth||o.w||1)/(el.videoHeight||el.naturalHeight||o.h||1);
  const ratio=swap?1/nativeRatio:nativeRatio;
  const width=w-2*margin,height=h-2*margin;
  const gapX=(w-Math.min(width,height*ratio))/2;
  const gapY=(h-Math.min(height,width/ratio))/2;
  // Prefer existing side space, including after a physical rotation. When there is no
  // room, reserve just one edge and refit the entire image into the remaining rectangle.
  const side=w>h && gapX>=short*(expanded ? .29 : .205);
  let font=short*(side ? (gapX<short*.28 ? .024 : .029) : w>h ? .029 : .031);
  hud.hidden=false;
  hud.className=(side?'side':'strip')+(expanded?' expanded':'');
  describe(o,expanded,number,total,opts.favorites.indexOf(o.id)!==-1);
  hud.style.fontSize=font+'px';
  if(side){
   const labelW=Math.min(short*.408,gapX-pad*2);
   fitArt(margin,margin,width,height);
   place(hud,(w-gapX)+(gapX-labelW)/2,short*.06,labelW,h-short*.124);
   // Avoid breaking an unspaced name over two lines.
   const title=$('title');
   if(!/\s/.test(o.title)&&o.title.length<=22){
    title.style.whiteSpace='nowrap';
    const k=title.scrollWidth;
    if(k>labelW-2)title.style.fontSize=Math.max(.92,parseFloat(getComputedStyle(title).fontSize)/font*(labelW-3)/k)+'em';
    title.style.whiteSpace='';
   }
  }else{
   const edge=w>h?short*.048:short*.052;
   const boxW=w-2*edge;
   // Measure the exact text before reserving space. Narrow portraits and long
   // NFT names can wrap to additional lines on the Fire OS fonts.
   const cap=$('cap');
   place(hud,edge,0,boxW,h);
   cap.style.height='auto';
   let textH=cap.offsetHeight;
   const maxHeight=h*(expanded ? .245 : .145);
   if(textH>maxHeight){
    font=Math.max(short*.023,font*maxHeight/textH);
    hud.style.fontSize=font+'px';textH=cap.offsetHeight;
   }
   cap.style.height='';
   const base=short*.033;
   const band=textH+base+short*.021;
   const origin=gapY>=band?h-gapY+(gapY-textH)*.5:h-base-textH;
   fitArt(margin,margin,width,gapY>=band?height:Math.min(height,h-band-margin));
   place(hud,edge,origin,boxW,textH+1);
  }
  // The text box never extends into the art, including with larger substituted fonts.
  for(let k=0;k<8&&$('cap').scrollHeight>hud.clientHeight+1;k++)hud.style.fontSize=(font*=.93)+'px';
 }
 return {layout};
})();
