// Use synthetic metadata and dimensions. No image, wallet or network needed.
(()=>{
 const $=id=>document.getElementById(id);
 const frame=$('frame'),stage=$('stage'),hud=$('hud');
 const check=(v,m)=>{if(!v)throw Error(m)};
 const opts={margin:0,mat:0,favorites:[],pieceTurn:0};
 const item={id:'test',title:'Étude',collection:'Géométries',artist:'Test',year:2026,
  w:1024,h:768,chain:'Test',standard:'Série',token:'#10',supply:'120',
  contract:'0123456789'.repeat(4),kind:'GIF'};
 const render=(o,mode=2)=>CadreLabels.layout(o,mode,opts,2,16);
 const size=(w,h)=>Object.assign(frame.style,{width:w+'px',height:h+'px',transform:'none',left:0,top:0});
 function validate(o){
  const box=hud.getBoundingClientRect(),a=stage.getBoundingClientRect();
  const r=opts.pieceTurn%2?o.h/o.w:o.w/o.h;
  const w=Math.min(a.width,a.height*r),h=Math.min(a.height,a.width/r);
  check(a.left+(a.width+w)/2<box.left || a.top+(a.height+h)/2<box.top,'art overlaps caption');
  check(box.top>=0&&box.left>=0&&box.right<=frame.clientWidth+1&&box.bottom<=frame.clientHeight+1,'outside frame');
  for(const id of ['credit','title','collection','edition','chain','facts','count']){
   const e=$(id);if(!e.textContent)continue;
   const b=e.getBoundingClientRect();
   check(b.height>0&&b.left>=box.left-1&&b.right<=box.right+1&&b.top>=box.top-1&&b.bottom<=box.bottom+1,id+' clipped');
   check(e.scrollWidth<=e.clientWidth+1,id+' too wide')
  }
 }
 try{
  $('empty').hidden=true;
  const video=document.createElement('video');stage.appendChild(video);
  size(1280,720);
  render(item,1);
  const original=stage.style.cssText;
  render(item);
  check(stage.style.cssText===original&&stage.offsetHeight===720,'4:3 image moved');
  check(hud.classList.contains('side')&&$('count').textContent==='2 / 16','side label');
  validate(item);
  const wide={...item,w:1920,h:1080,title:'Une longue étude en trois mouvements '.repeat(3),collection:'W'.repeat(68)};
  render(wide);
  check(hud.classList.contains('strip')&&stage.offsetTop>0,'panorama needs space');
  check($('record').getBoundingClientRect().left-$('byline').getBoundingClientRect().right<50,'split label');
  validate(wide);
  for(const [w,h] of [[1280,720],[720,1280],[1920,1080]]){
   size(w,h);
   for(const margin of [0,6,12])for(const turn of [0,1,2,3]){
    opts.margin=margin;opts.pieceTurn=turn;
    for(const o of [item,wide,{...item,w:600,h:1000,artist:'',title:'Portrait'}]){
     render(o);validate(o)
    }
   }
  }
  opts.margin=opts.pieceTurn=0;
  size(1280,720);render(item,0);
  check(hud.hidden&&stage.style.cssText===original,'hide or restore');
  render(item,1);
  check(!$('facts').textContent&&!$('count').textContent,'old metadata');
  document.title='SUCCESS'
 }catch(e){document.title='FAIL '+e.message}
})();
