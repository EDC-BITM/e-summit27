/* A small moving window refracts the rendered page, including the type,
   the lights behind it and anything crossing a section boundary. */
(() => {
  'use strict';
  const fine=matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const root=document.documentElement;
  const get=s=>document.querySelector(s);
  const point=get('.point'),ring=get('.reticle'),windowEl=get('.wake');
  const filter=get('#refract'),profile=filter.querySelector('feImage');
  const matrix=filter.querySelector('feColorMatrix');
  const {exp,min,max,abs,hypot,round}=Math;
  const translate=(x,y)=>'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
  const large='#summit,h1:not(.sr-only),h2:not(.sr-only),.event-list summary>span,.credit strong,.mail';
  const controls='a,button,summary,[role=button]';
  // Support for url() in backdrop-filter is parsed even in browsers that
  // cannot sample the backdrop. Use the real heading on those engines.
  const backdrop=CSS.supports('backdrop-filter','url(#refract)')&&
    !CSS.supports('-webkit-touch-callout','none')&&!CSS.supports('-moz-appearance','none');
  let size=0,ready=false,active=false,frame=0,last=0,down=false,host=null;
  let x=0,y=0,tx=0,ty=0,sx=0,sy=0,amount=0,goal=0;
  let ink=null,scrolling=false,scrollTimer,previousMatrix='';
  let simple=false,slowTime=0;
  const afterlight=document.createElement('div');
  afterlight.className='afterlight';afterlight.setAttribute('aria-hidden','true');
  document.body.append(afterlight);
  let surface=null,boxCache=null,following=null,inGallery=false;
  const magnet='.site-mast__nav a,.site-mast__register,.mast nav a,.mast .register-link,.brochure,.outline,.deck-controls button,.jump,.copy-draft,.foot a';
  function setSurface(next){
    if(next===surface)return;
    if(surface){
      for(const prop of ['--pool','--mx','--my'])surface.style.removeProperty(prop);
      surface.classList.remove('tracking');
    }
    surface=next;boxCache=null;
  }
  // A single soft reflection outside the gallery. The selection light
  // already tracks the pointer over the sculptures.
  function trail(speed){
    if(scrolling||inGallery)afterlight.style.opacity=0;
    else{
      afterlight.style.transform=translate(tx,ty);
      afterlight.style.opacity=.25+.46*speed;
    }
    if(surface&&boxCache){
      const u=Math.max(-1,Math.min(1,(tx-boxCache.left)*2/boxCache.width-1));
      const v=Math.max(-1,Math.min(1,(ty-boxCache.top)*2/boxCache.height-1));
      surface.style.setProperty('--pool',(50+u*50).toFixed(2)+'%');
      surface.style.setProperty('--mx',(following?u*4:0).toFixed(2)+'px');
      surface.style.setProperty('--my',(following?v*2.7:0).toFixed(2)+'px');
      if(!surface.classList.contains('tracking'))surface.classList.add('tracking');
    }
  }
  let textMap,textMatrix,insideList=false,lastMatrix;
  function simplify(){
    if(simple)return;
    simple=true;
    const pass=filter.querySelector('feDisplacementMap');
    while(pass.nextElementSibling)pass.nextElementSibling.remove();
    filter.querySelector('feGaussianBlur').remove();
    pass.setAttribute('in','SourceGraphic');
  }

  // Preload just the pointer map for mouse users. It is independent of
  // layout, text content and the screen's pixel density.
  function build(){
    if(size||!fine.matches)return;
    const low=matchMedia('(update: slow)').matches||navigator.hardwareConcurrency<=2;
    const ratio=window.devicePixelRatio||1;
    size=2*round(min(low?208:ratio>1.6?248:304,max(174,innerWidth*.31))*.5);
    const half=size/2;
    windowEl.style.cssText='width:'+size+'px;height:'+size+'px;left:-'+half+'px;top:-'+half+'px';
    profile.setAttribute('width',size);
    profile.setAttribute('height',size);
    if(!backdrop||low||ratio>1.6)simplify();
    // The title of a disclosure and its answer can be only a few
    // pixels apart. Refract the title alone in a single pass so an
    // opening answer stays legible, even inside a scaled viewport.
    {
      const textFilter=filter.cloneNode(true);
      textFilter.id='text-refract';
      textMap=textFilter.querySelector('feImage');
      textMatrix=textFilter.querySelector('feColorMatrix');
      const pass=textFilter.querySelector('feDisplacementMap');
      while(pass.nextElementSibling)pass.nextElementSibling.remove();
      textFilter.querySelector('feGaussianBlur')?.remove();
      pass.setAttribute('in','SourceGraphic');
      // Outside the map the displacement must be neutral, including the
      // transparent padding that keeps letters and their glow from clipping.
      const space='http://www.w3.org/2000/svg';
      const fill=document.createElementNS(space,'feFlood');
      fill.setAttribute('flood-color','#808000');fill.setAttribute('result','neutral');
      const over=document.createElementNS(space,'feComposite');
      over.setAttribute('in','profile');over.setAttribute('in2','neutral');
      over.setAttribute('operator','over');over.setAttribute('result','padded');
      textMatrix.before(fill,over);
      textMatrix.setAttribute('in','padded');
      textFilter.setAttribute('x','-13%');textFilter.setAttribute('y','-42%');
      textFilter.setAttribute('width','126%');textFilter.setAttribute('height','184%');
      filter.after(textFilter);
    }
    const map=new Image();
    map.onload=()=>{
      profile.setAttribute('href',map.src);
      textMap.setAttribute('href',map.src);
      ready=true;schedule();
    };
    map.src='/summit/assets/wake.png';
  }
  function schedule(){
    if(active&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function setHost(el){
    if(host===el)return;
    if(host)host.classList.remove('refracted');
    host=el;
    if(host)host.classList.add('refracted');
  }
  function hide(){
    if(!active)return;
    active=false;down=false;amount=last=0;
    ink=null;setSurface(null);
    cancelAnimationFrame(frame);frame=0;
    setHost(null);
    root.classList.remove('has-point');
    ring.className='reticle';
    windowEl.className='wake';
  }
  function aim(el){
    if(!(el instanceof Element))return;
    if(el.closest('input,textarea,select,[contenteditable]')){hide();return}
    insideList=!!el.closest('.event-list,.questions,.lineup,.playbill,.credential,.campus-map,.track');
    following=el.closest(magnet);
    const target=following||el.closest('.questions summary,.event-list summary,.track,.mail,.about-visual');
    setSurface(scrolling?null:target);
    inGallery=!!el.closest('.lineup');
    ink=el.closest(large)||el.closest('.questions summary')||(innerWidth<=800?el.closest('.mast nav a,.site-mast__nav a'):null);
    const link=el.closest(controls);
    ring.classList.toggle('action',!!link);
    if(ink)goal=ink.id==='summit'?1:ink.tagName==='SUMMARY'?.37:.89;
    else if(el.closest('.event-list summary,.campus-meta'))goal=.65;
    else if(el.closest('figcaption,.questions summary,.theme'))goal=.37;
    else if(el.closest('.mast,button,a,p,.meta,.foot,.filters,.portraits,.track,.campus-map'))goal=.17;
    else goal=.45;
    schedule();
  }
  function move(e){
    if(!fine.matches||e.pointerType!=='mouse'||e.target.closest('input,textarea,select,[contenteditable]')){hide();return}
    x=e.clientX;y=e.clientY;
    if(!active){
      build();
      tx=sx=x;ty=sy=y;
      active=true;
      aim(e.target);
      ring.style.transform=translate(x,y);
      root.classList.add('has-point');
    }
    // The core stays exactly on the click target. The ring and the displaced
    // image have their own inertia, independent of pointer sampling rate.
    schedule();
  }
  function displace(dx,dy,speed,weight,output){
    const q=weight*(.84+.16*speed)*size/304;
    const spin=.255-.135*speed;
    const a=q*(.38+dx*dx*.39+.07*speed),b=q*(dx*dy*.39-spin);
    const c=q*(dx*dy*.39+spin),d=q*(.28+dy*dy*.46+.08*speed);
    const pull=q*.274;
    const center=128/255;
    const row=(u,v,p)=>[u,v,-p*pull,-center*(u+v),.5].map(n=>n.toFixed(4)).join(' ');
    const next=row(a,b,dx)+' '+row(c,d,dy)+' 0 0 0 0 0 0 0 0 0 1';
    if(lastMatrix!==output||previousMatrix!==next){
      lastMatrix=output;previousMatrix=next;output.setAttribute('values',next);
    }
  }
  function draw(now){
    frame=0;
    if(!active)return;
    const dt=last?min(.125,max(.001,(now-last)/1000)):1/60;
    last=now;
    const follow=1-exp(-dt*13.8),tail=1-exp(-dt*8.4);
    tx+=(x-tx)*follow;ty+=(y-ty)*follow;
    sx+=(tx-sx)*tail;sy+=(ty-sy)*tail;
    // A short trail stretches the nearest strokes parallel to motion.
    // The delayed term changes sign on release, giving a soft return.
    const ux=x-tx,uy=y-ty;
    const ax=ux-.16*(tx-sx),ay=uy-.16*(ty-sy);
    const mag=hypot(66,ax,ay),dx=ax/mag,dy=ay/mag;
    const speed=hypot(dx,dy);
    const zoom=down?.64:1;
    const angle=Math.atan2(ay,ax);
    const length=1+speed*.62,thickness=1-speed*.23;
    const useBackdrop=backdrop&&!insideList&&!!ink;
    const box=!useBackdrop&&!scrolling&&ink&&ready?ink.getBoundingClientRect():null;
    if(surface&&!boxCache)boxCache=surface.getBoundingClientRect();
    trail(speed);
    point.style.transform=translate(x,y);
    ring.style.transform=translate(x-dx*15,y-dy*15)+' rotate('+angle+'rad) scale('+length*zoom+','+thickness*zoom+')';
    // Reduce optical passes on devices that repeatedly miss frames during
    // active movement. Do not count idle tabs or long pauses as slow frames.
    if(!simple&&speed>.1&&dt<.09&&!scrolling){
      slowTime=max(0,slowTime+(dt>.028?dt:-dt*.75));
      if(slowTime>.62)simplify();
    }
    // Ease the strength too, so leaving a headline never snaps the strokes
    // back into place. Body copy returns to full sharpness at rest.
    const energy=scrolling?min(1,speed*1.36):goal<.5?min(1,speed*2.4):1;
    const target=(ink?goal:0)*(down?.6:1)*energy;
    amount+=(target-amount)*(1-exp(-dt*17));
    if(abs(target-amount)<.002)amount=target;
    const cx=x-dx*26,cy=y-dy*26;
    if(!scrolling&&ready&&amount>.019&&(useBackdrop||box)){
      displace(dx,dy,speed,amount,useBackdrop?matrix:textMatrix);
      if(useBackdrop){
        setHost(null);
        windowEl.style.transform=translate(round(cx),round(cy));
        windowEl.classList.add('bending');
      }else{
        windowEl.classList.remove('bending');
        textMap.setAttribute('x',round(cx-box.left-size*.5));
        textMap.setAttribute('y',round(cy-box.top-size*.5));
        setHost(ink);
      }
    }else{
      windowEl.classList.remove('bending');
      setHost(null);
    }
    if(abs(ux)+abs(uy)+abs(tx-sx)+abs(ty-sy)>1.1||amount!==target)schedule();
    else{last=0;tx=sx=x;ty=sy=y}
  }
  function press(e){
    if(e.pointerType!=='mouse'){hide();return}
    if(!active)return;
    down=e.type==='pointerdown';
    if(down&&e.button===0)ring.animate([
      {opacity:.95,scale:1.1},{opacity:.52,scale:1.9},{opacity:1,scale:1}
    ],{duration:390,easing:'cubic-bezier(.23,.65,.31,1)'});
    schedule();
  }
  document.addEventListener('pointermove',move,{passive:true});
  document.addEventListener('pointerover',e=>{if(active&&e.pointerType==='mouse')aim(e.target)},{passive:true});
  document.addEventListener('pointerleave',hide);
  window.addEventListener('pointerdown',press,{passive:true});
  window.addEventListener('pointerup',press,{passive:true});
  window.addEventListener('pointercancel',hide);
  window.addEventListener('scroll',()=>{
    if(!active)return;
    if(!scrolling){scrolling=true;setSurface(null);schedule()}
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(()=>{
      scrolling=false;
      if(active)aim(document.elementFromPoint(x,y));
    },110);
  },{passive:true});
  window.addEventListener('resize',()=>{boxCache=null});
  window.addEventListener('blur',hide);
  document.addEventListener('visibilitychange',hide);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')hide()});
  fine.addEventListener('change',()=>fine.matches?build():hide());
  build();
})();
