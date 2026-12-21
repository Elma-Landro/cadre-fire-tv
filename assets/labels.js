'use strict';
// The label and media are laid out in display coordinates before rotating the frame.
window.CadreLabels=(function(){
 const $=id=>document.getElementById(id), hud=$('hud'), frame=$('frame'),stage=$('stage');
 const text=(id,value)=>{const e=$(id);if(e.textContent!==value)e.textContent=value};
 const join=(...items)=>items.filter(Boolean).join(' · ');
 const shorten=(id,n=8)=>id.length>2*n+2?id.slice(0,n)+'…'+id.slice(-n+2):id;
 function describe(o,expanded,number,total,fav,narrow){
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
    [join(o.standard,token?shorten(token,12):''),o.supply?o.supply+' ex.':''].filter(Boolean).join(narrow?'\n':' · '),
    contract?'Contrat'+(narrow?'\n':' ')+shorten(contract,8):'',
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
  // Switching to the complete label must not push a 4:3 piece into a
  // smaller viewport when the brief label already fits beside it.
  const side=w>h && gapX>=short*.205;
  const narrow=side&&gapX<short*.28;
  let font=short*(narrow ? .024 : w>h ? .029 : .031);
  hud.hidden=false;
  hud.className=(side?'side':'strip')+(expanded?' expanded':'');
  describe(o,expanded,number,total,opts.favorites.indexOf(o.id)!==-1,narrow);
  const cap=$('cap'), record=$('record');
  record.hidden=!record.textContent;
  cap.classList.toggle('single',record.hidden);
  hud.style.fontSize=font+'px';
  if(side){
   const inset=short*(narrow ? .021 : .029);
   const labelW=Math.min(short*.408,gapX-inset-short*.033);
   fitArt(margin,margin,width,height);
   place(hud,w-gapX+Math.min((gapX-labelW)/2,gapX-labelW-short*.033),short*.06,labelW,h-short*.124);
   // Avoid breaking an unspaced name over two lines.
   const title=$('title');
   if(o.title&&!/\s/.test(o.title)&&o.title.length<=22){
    title.style.whiteSpace='nowrap';
    const k=title.scrollWidth;
    if(k>labelW-2)title.style.fontSize=Math.max(.92,parseFloat(getComputedStyle(title).fontSize)/font*(labelW-3)/k)+'em';
    title.style.whiteSpace='';
   }
   // A bottom-aligned flex column can overflow above its scroll origin.
   // Measure natural height even when the WebView reports no scroll.
   cap.style.height='auto';
   for(let k=0;k<15&&cap.offsetHeight>hud.clientHeight;k++)hud.style.fontSize=(font*=.93)+'px';
   cap.style.height='';
  }else{
   const edge=w>h?short*.048:short*.052;
   const boxW=w-2*edge;
   // Measure the exact text before reserving space. Narrow portraits and long
   // NFT names can wrap to additional lines on the Fire OS fonts.
   place(hud,edge,0,boxW,h);
   cap.style.height='auto';
   let textH=cap.offsetHeight;
   const maxHeight=h*(expanded ? .245 : .145);
   if(textH>maxHeight){
    font=Math.max(short*.023,font*maxHeight/textH);
    hud.style.fontSize=font+'px';textH=cap.offsetHeight;
   }
   // Reserve enough height even for long metadata from an external album.
   for(let k=0;k<12&&textH>h*.35;k++){
    hud.style.fontSize=(font*=.93)+'px';
    textH=cap.offsetHeight;
   }
   cap.style.height='';
   const base=short*.033;
   const band=textH+base+short*.021;
   const origin=gapY>=band?h-gapY+(gapY-textH)*.5:h-base-textH;
   if(gapY>=band)fitArt(margin,margin,width,height);
   else{
    const top=Math.max(margin,base);
    fitArt(margin,top,width,h-top-Math.max(margin,band));
   }
   place(hud,edge,origin,boxW,textH+1);
  }
 }
 return {layout};
})();
