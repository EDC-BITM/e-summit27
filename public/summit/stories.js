export function initStories(session) {
const { requestAnimationFrame } = session;
function summitStories(){
  'use strict';
  const {min,max,abs,floor}=Math;
  const sat=t=>max(0,min(1,t));
  const el=s=>document.querySelector(s);
  const list=s=>[...document.querySelectorAll(s)];
  const a=el('#about'),bill=el('.playbill');
  const stage=el('.lineup'),pitch=el('.challenge'),venue=el('.venue-tag'),visit=el('.find-event');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const captions={
    rd:['#ff769b','Build and demo a working product in 36 hours.'],
    gp:['#ffbc6e','Pitch your startup to angels and venture capitalists.'],
    lh1:['#ffa472','Trade a virtual portfolio through a shifting market.'],
    cat:['#ff829b','Turn your idea into a business plan with a mentor.'],
    lh3:['#90c9ff','Take the investor’s seat and bid for company stakes.'],
    main:['#ff8cdd','Prototype an interface for a real user problem.'],
    sac:['#ff9c75','Give a brand its look, its voice and its first ad.'],
    lawn:['#ff747d','Build your dream cricket squad on a fixed budget.']
  };
  // One stationary hit target for each sculpture, regardless of its current
  // scale or tilt. Moving between them slides a single pool of light.
  const items=list('.lineup button').map((button,i)=>{
    const key=button.dataset.key;
    const row=el('.event-list details[data-site="'+key+'"]');
    const [tint,text]=captions[key];
    const img=button.querySelector('img');
    const figure=document.createElement('div'),tilt=document.createElement('div');
    figure.className='artifact';tilt.className='incline';
    const reflection=img.cloneNode();
    reflection.className='mirror';reflection.setAttribute('aria-hidden','true');
    button.prepend(figure,reflection);
    figure.append(tilt);tilt.append(img);
    button.style.setProperty('--color',tint);
    button.style.setProperty('--delay',(-i*.574)+'s');
    button.setAttribute('aria-pressed','false');
    return {key,row,button,tilt,text,tint};
  });
  const rows=matchMedia('(max-aspect-ratio:1/1),(max-width:840px) and (min-height:560px)');
  const touchOnly=matchMedia('(hover:none),(pointer:coarse)');
  const light=el('.follow-light'),pin=a.querySelector('.story-pin');
  const columns=()=>rows.matches?4:8;
  let selected=-1,touch=null,tilting=null,pointerFrame=0,latest=null,metrics=null;
  function focusLight(){
    const cols=columns();
    const dx=(selected%cols)*100,dy=floor(selected/cols)*100;
    light.style.transform='translate3d('+dx+'%,'+dy+'%,0)';
  }
  function arrange(){
    const cols=columns();
    for(const [i,{button}] of items.entries()){
      const side=i%cols-(cols-1)*.5;
      // The eight pieces separate from the centre, then settle on the shelf.
      const delay=abs(side)*.035+(i>=cols?.056:0);
      button.style.setProperty('--from',(.209+delay).toFixed(3));
      button.style.setProperty('--to',(.764+delay).toFixed(3));
      button.style.setProperty('--fold',(-side*75)+'%');
      button.style.setProperty('--turn',(-side*17)+'deg');
      button.style.setProperty('--angle',(-side*2.6)+'deg');
    }
    if(selected>=0)focusLight();
    metrics=null;
  }
  function release(){
    if(tilting)tilting.style.removeProperty('transform');
    tilting=null;latest=null;
  }
  function pick(i){
    if(i===selected)return;
    release();
    const next=items[i];
    if(selected!==-1)items[selected].button.setAttribute('aria-pressed','false');
    selected=i;
    next.button.setAttribute('aria-pressed','true');
    light.style.setProperty('--tint',next.tint);
    bill.style.setProperty('--tint',next.tint);
    focusLight();
    pitch.textContent=next.text;
    venue.textContent='Proposed venue · '+session.venueMap.name(next.key);
    visit.setAttribute('aria-label','View '+next.button.textContent+' on the campus map');
    if(!reduce.matches&&pitch.animate){
      for(const motion of pitch.parentNode.getAnimations())motion.cancel();
      pitch.parentNode.animate([{opacity:.54,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.15,.69,.21,1)'});
    }
  }
  function shine(){
    pointerFrame=0;
    if(!latest||pin.inert)return;
    // Read layout at most once on entering or scrolling the lineup.
    const rect=metrics||(metrics=stage.getBoundingClientRect());
    const cols=columns(),rowCount=items.length/cols;
    const x=(latest.clientX-rect.left)*cols/rect.width;
    const y=(latest.clientY-rect.top)*rowCount/rect.height;
    if(x<0||x>=cols||y<0||y>=rowCount)return;
    const i=floor(y)*cols+floor(x);
    pick(i);
    if(reduce.matches)return;
    const u=x%1-.5,v=y%1-.5;
    tilting=items[i].tilt;
    tilting.style.transform='perspective(600px) translate3d('+(u*11).toFixed(2)+'%,'+(v*4).toFixed(2)+'%,0) rotateX('+(-v*36).toFixed(2)+'deg) rotateY('+(u*46).toFixed(2)+'deg) rotateZ('+(u*12).toFixed(2)+'deg)';
  }
  function track(event){
    if(!event.isPrimary||pin.inert)return;
    if(event.pointerType==='touch'&&touch!==event.pointerId)return;
    latest=event;
    if(!pointerFrame)pointerFrame=requestAnimationFrame(shine);
  }
  for(const [i,item] of items.entries()){
    const btn=item.button;
    session.listen(btn, 'pointerdown',e=>{
      if(e.isPrimary){if(e.pointerType==='touch')touch=e.pointerId;pick(i);track(e)}
    },{passive:true});
    session.listen(btn, 'click',e=>{
      if(e.pointerType==='touch'||(e.detail&&touchOnly.matches))return;
      pick(i);session.summitProgramme(item.row);
    });
    session.listen(btn, 'focus',()=>{if(btn.matches(':focus-visible'))pick(i)});
    session.listen(btn, 'keydown',e=>{
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns(),ArrowDown:columns(),Home:-i,End:7-i}[e.key];
      if(dir===undefined)return;
      e.preventDefault();
      const n=(i+dir+8)%8;pick(n);
      items[n].button.focus({preventScroll:true});
    });
  }
  session.listen(stage, 'pointermove',track,{passive:true});
  for(const event of ['pointerleave','pointercancel','pointerup']){
    session.listen(stage, event,e=>{
      touch=null;
      if(event!=='pointerup'||e.pointerType==='touch')release();
    },{passive:true});
  }
  session.listen(visit, 'click',()=>session.summitProgramme(items[selected].row));
  arrange();pick(3);
  session.listen(rows, 'change',arrange);
  session.listen(window, 'scroll',()=>{metrics=null},{passive:true});

  // The lineup timeline normally runs on the compositor. The fallback
  // drives the same keyframes from a paused animation on scroll only.
  const nativeTimeline=CSS.supports('animation-timeline:scroll(root)')&&CSS.supports('animation-range:0px 100svh');
  let galleryTop=0,galleryBottom=0,galleryH=1,lastProgress=-1;
  function gallery(y){
    const progress=sat(1+(y-galleryTop)/galleryH);
    if(!nativeTimeline&&lastProgress!==progress){
      pin.style.setProperty('--progress',progress.toFixed(5));lastProgress=progress;
    }
    const interactive=progress>=.762&&y<galleryBottom-galleryH*.09;
    if(pin.inert===interactive){pin.inert=!interactive;if(!interactive)release()}
    const animate=progress>.12&&y<galleryBottom;
    if(pin.classList.contains('in-view')!==animate)pin.classList.toggle('in-view',animate);
  }
  function fit(top){
    galleryTop=top(a);galleryH=pin.offsetHeight;
    galleryBottom=galleryTop+a.offsetHeight;
    lastProgress=-1;metrics=null;
  }
  function reset(){
    pin.inert=false;pin.classList.remove('in-view');pin.style.removeProperty('--progress');
    release();
  }
  return {fit,gallery,reset};
}
Object.assign(session, { summitStories });
}
