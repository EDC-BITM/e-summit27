// Particle orbit behind the registration pass. The gallery has no render loop.
function illuminatePass(canvas){
  'use strict';
  const {min,max,sin,cos}=Math;
  const tau=2*Math.PI;
  const sat=t=>max(0,min(1,t));
  const step=(a,b,t)=>{const n=sat((t-a)/(b-a));return n*n*(3-2*n)};
  const mix=(a,b,t)=>a+(b-a)*t;

  const make=()=>typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas');
  const token={canvas,g:canvas.getContext('2d')};
  let time=0,px=0,py=0;
  let seed=4761;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const motes=Array.from({length:218},()=>({x:rand(),z:rand(),y:rand(),p:rand()*tau}));
  // A stamp is generated once. Tiny lights and sparks never allocate
  // radial gradients or trigger CSS blur while moving.
  function stamp(colors){
    const c=make();c.width=c.height=192;
    const g=c.getContext('2d'),gradient=g.createRadialGradient(96,96,0,96,96,96);
    for(const [at,color] of colors)gradient.addColorStop(at,color);
    g.fillStyle=gradient;g.fillRect(0,0,192,192);
    return c;
  }
  const rose=stamp([[0,'#ff80aece'],[.08,'#ff508bb0'],[.28,'#ff095950'],[.59,'#d001341e'],[1,'#92003500']]);
  const dust=stamp([[0,'#fffbdb'],[.2,'#fff2ba'],[.37,'#ffbc50ac'],[1,'#ff570000']]);
  function glow(g,stamp,x,y,sx,sy,alpha){
    if(alpha<.006)return;
    g.globalAlpha=min(1,alpha);g.drawImage(stamp,x-sx,y-sy,2*sx,2*sy);
  }
  function floats(g,w,h,alpha,depth){
    g.globalCompositeOperation='lighter';
    for(const s of motes){
      const z=s.z*s.z,v=(s.y+10-time*(.011+.032*z)+depth*.19*z)%1;
      const x=(s.x+2+sin(v*6+s.p)*.025+px*z*.034)%1*w;
      const y=(v+z*py*.036)*h;
      const r=1.15+z*2.3+(s.z>.96?6:0);
      glow(g,s.p<1?rose:dust,x,y,r,r*(1.15+.29*z),alpha*(.25+.21*sin(time*2+s.p*7))*(s.z>.96?.43:1));
    }
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  function orbit(t,entry){
    const {w,h,portrait,g}=token;
    const rollIn=step(.73,-.06,entry),drift=step(0,1,t);
    const x=w*(portrait?.5:.72),y=h*(portrait?.34:.49);
    const radius=portrait?min(w*.49,h*.32):min(w*.287,h*.47);
    g.clearRect(0,0,w,h);
    g.globalCompositeOperation='lighter';
    glow(g,rose,x+px*radius*.34,y+py*radius*.19,radius*1.57,radius*1.52,.43);
    const tilt=-.36+.14*py+.18*t;
    const ct=cos(tilt),st=sin(tilt);
    g.lineWidth=.75;
    for(let j=0;j<9;j++){
      const R=radius*(1+.033*j+.77*(1-rollIn));
      g.beginPath();
      g.strokeStyle=j%3?'#ff4369':'#ffa367';
      for(let i=0;i<=112;i++){
        const phase=i/112*tau;
        const depth=sin(phase);
        const u=cos(phase),v=depth*(.39+.11*t+.052*px+.009*j)+.086*cos(phase*3+j*.17+time*.38);
        const k=R/(1+.24*depth);
        const ax=x+k*(ct*u-st*v),ay=y+k*(st*u+ct*v);
        if(i===0)g.moveTo(ax,ay);else g.lineTo(ax,ay);
        const f=.5+.5*cos(phase*3+time*.83+drift*6+j*.11);
        if(i%2===0&&f>.44){
          const r=1.35+2.4*f**12;
          glow(g,j%3?rose:dust,ax,ay,r,r,.48*f**3);
        }
        if(f>.995&&!(j%4))glow(g,rose,ax,ay,23,23,.38);
      }
      g.globalAlpha=(.14+.09*cos(time+j*.39))*rollIn;g.stroke();
    }
    floats(g,w,h,.96,t*.3);
  }

  return frame=>{
    const {t,entry,w,h,width,height}=frame;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    token.w=w;token.h=h;token.portrait=w<=h;
    token.g.setTransform(width/w,0,0,height/h,0,0);
    ({time,px,py}=frame);orbit(t,entry);
  };
}

function summitStories(){
  'use strict';
  const {min,max,abs,round,exp,sin,floor}=Math;
  const sat=t=>max(0,min(1,t));
  const step=(a,b,t)=>{const n=sat((t-a)/(b-a));return n*n*(3-2*n)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const el=s=>document.querySelector(s);
  const list=s=>[...document.querySelectorAll(s)];
  const fade=(e,a)=>{e.style.opacity=sat(a).toFixed(3)};
  const a=el('#about'),b=el('#seats'),bill=el('.playbill');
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
    venue.textContent='Proposed venue · '+window.venueMap.name(next.key);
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
    btn.addEventListener('pointerdown',e=>{
      if(e.isPrimary){if(e.pointerType==='touch')touch=e.pointerId;pick(i);track(e)}
    },{passive:true});
    btn.addEventListener('click',e=>{
      if(e.pointerType==='touch'||(e.detail&&touchOnly.matches))return;
      pick(i);window.summitProgramme(item.row);
    });
    btn.addEventListener('focus',()=>{if(btn.matches(':focus-visible'))pick(i)});
    btn.addEventListener('keydown',e=>{
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns(),ArrowDown:columns(),Home:-i,End:7-i}[e.key];
      if(dir===undefined)return;
      e.preventDefault();
      const n=(i+dir+8)%8;pick(n);
      items[n].button.focus({preventScroll:true});
    });
  }
  stage.addEventListener('pointermove',track,{passive:true});
  for(const event of ['pointerleave','pointercancel','pointerup']){
    stage.addEventListener(event,e=>{
      touch=null;
      if(event!=='pointerup'||e.pointerType==='touch')release();
    },{passive:true});
  }
  visit.addEventListener('click',()=>window.summitProgramme(items[selected].row));
  arrange();pick(3);
  rows.addEventListener('change',arrange);
  window.addEventListener('scroll',()=>{metrics=null},{passive:true});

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
  const token={pin:b.firstElementChild,canvas:el('.halo'),painted:0};
  const small=navigator.hardwareConcurrency<=4||navigator.deviceMemory<4;
  let time=0,cover=false,moved=-8,aimX=0,aimY=0,px=0,py=0;
  function fit(top){
    galleryTop=top(a);galleryH=pin.offsetHeight;
    galleryBottom=galleryTop+a.offsetHeight;
    lastProgress=-1;metrics=null;
    const w=token.w=token.pin.offsetWidth,h=token.h=token.pin.offsetHeight;
    token.top=top(b);token.length=max(1,b.offsetHeight-h);
    token.portrait=w<=h;token.edge=-1;token.painted=0;
    const density=min(window.devicePixelRatio||1,(small?810:1170)/max(w,h));
    token.width=round(w*density);token.height=round(h*density);
  }
  function reset(){
    cover=false;
    pin.inert=false;pin.classList.remove('in-view');pin.style.removeProperty('--progress');
    for(const node of [token.pin,invitation,suspend,card])node.removeAttribute('style');
    time=0;release();
    if(reduce.matches)still();
  }
  // Only the pass has an animated canvas. Its renderer starts when the
  // visitor approaches registration and drops stale frames during a fling.
  let worker=null,local=null,attached=false,pending=false,queued=null,lastFrame=null;
  function paintQueued(){
    if(pending||!queued)return;
    const frame=queued;queued=null;
    if(worker){pending=true;worker.postMessage(frame)}
    else local(frame);
  }
  function localLights(){
    if(local)return;
    worker?.terminate();worker=null;pending=false;
    if(attached){
      const node=token.canvas.cloneNode(false);
      token.canvas.replaceWith(node);token.canvas=node;
    }
    token.canvas.dataset.renderer='local';
    local=illuminatePass(token.canvas);
    queued=lastFrame;paintQueued();
  }
  function warm(){
    if(local||worker)return;
    if(!window.Worker||!token.canvas.transferControlToOffscreen||reduce.matches){
      localLights();return;
    }
    try{
      const body=illuminatePass.toString()+';let paint;onmessage=({data})=>{if(data.canvas)paint=illuminatePass(data.canvas);else paint(data);postMessage(1)}';
      const url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}));
      try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      worker.onerror=localLights;
      worker.onmessage=()=>{pending=false;paintQueued()};
      const canvas=token.canvas.transferControlToOffscreen();
      attached=true;token.canvas.dataset.renderer='worker';pending=true;
      worker.postMessage({canvas},[canvas]);
    }catch(e){localLights()}
  }
  function updateLights(t,entry){
    warm();
    const {w,h,width,height}=token;
    queued=lastFrame={w,h,width,height,t,entry,px,py,time};
    paintQueued();
  }
  const invitation=el('.invitation'),suspend=el('.suspension'),card=el('.credential');
  const name=el('#inscribe'),fullname=el('#request input[name=fullName]'),printing=el('.pass-name');
  function inscribe(origin){
    const text=origin.value.trim().replace(/\s+/g,' ');
    printing.textContent=text||'Your name';
    printing.style.setProperty('--letters',min(7.5,max(3.7,118/max(12,[...text].length)))+'cqw');
    if(origin===name&&fullname.value!==name.value){
      fullname.value=name.value;fullname.dispatchEvent(new Event('input',{bubbles:true}));
    }else if(origin===fullname&&name.value!==fullname.value)name.value=fullname.value;
  }
  for(const input of [name,fullname])input.addEventListener('input',()=>inscribe(input));
  inscribe(fullname);
  card.addEventListener('click',()=>card.setAttribute('aria-pressed',String(card.getAttribute('aria-pressed')!=='true')));
  // A moving lamp skims the foil. The orbit consists of projected points
  // on a tilted annulus with three luminous travelling highlights.
  function orbital(t,entry){
    const {h}=token;
    const rollIn=step(.73,-.06,entry),drift=step(0,1,t);
    const angle=(1-rollIn)*-113+px*17+13-17*drift;
    const wobble=sin(time*1.04)*2.2;
    const lean=py*-13+6-9*drift+wobble;
    const scale=mix(.55,1,rollIn)*(.93+.085*drift);
    suspend.style.transform='translate3d(0,'+((1-rollIn)*h*.093+wobble*1.7)+'px,0) rotateX('+lean+'deg) rotateY('+angle+'deg) rotateZ('+((1-rollIn)*36+11-16*drift+wobble*.45)+'deg) scale('+scale+')';
    card.style.setProperty('--light-x',(54+41*px-27*drift+8*wobble)+'%');
    card.style.setProperty('--light-y',(29+35*py+42*drift)+'%');
  }
  function draw(y,now,dt,busy,moving){
    if(moving)gallery(y);
    const {h,top,length,pin}=token;
    const d=y-top;
    cover=d>=0&&d<=length;
    if(d< -1.03*h||d>length+1.03*h)return false;
    const entry=sat(-d/h),t=sat(d/length);
    if(token.edge!==entry){
      fade(pin,step(1,.18,entry));
      fade(invitation,step(.64,.12,entry));
      invitation.style.translate='0 '+h*entry*.16+'px';
      token.edge=entry;
    }
    if(entry>=.985||d>length+.985*h)return false;
    const fresh=now*.001-moved<2;
    const damp=1-exp(-dt*6.7);
    px+=((fresh?aimX:0)-px)*damp;py+=((fresh?aimY:0)-py)*damp;
    time+=min(.055,dt);
    orbital(t,entry);
    if(now-token.painted>=(busy||!fresh?30:14)){
      token.painted=now;updateLights(t,entry);
    }
    return true;
  }
  function still(){
    if(!reduce.matches)return;
    pin.inert=false;fit(n=>n.offsetTop);
    px=py=0;
    orbital(.42,0);updateLights(.42,0);
  }
  function pointer(event){
    if(reduce.matches||!event.isPrimary)return;
    const x=event.clientX,y=event.clientY;
    moved=performance.now()*.001;
    aimX=max(-1,min(1,(x/token.w-(token.portrait?.5:.72))*4.7));
    aimY=max(-1,min(1,(y/token.h-(token.portrait?.34:.49))*3.3));
  }
  for(const type of ['pointermove','pointerdown'])b.addEventListener(type,pointer,{passive:true});
  b.addEventListener('pointerleave',()=>{moved=-8});
  addEventListener('resize',still);
  still();
  return {fit,draw,reset,get opaque(){return cover}};
}
/* Registration stays local. Event checkboxes are the source of truth for
   both the ticket artwork and the plain text email, in lineup order. */
(() => {
  const get=s=>document.querySelector(s);
  const form=get('#request'),status=get('#request-status'),output=form.querySelector('[readonly]');
  const editor=get('#entry-form'),proof=get('#proofread'),paper=get('.proof'),draft=get('#draft');
  const email='edc-bitmesra@bitmesra.ac.in';
  const subject='E-Summit 2027 registration request';
  const intro=status.textContent;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const name=form.elements.fullName,org=form.elements.organisation;
  const required=[...form.querySelectorAll('input[required]')];
  const indicators=[...form.querySelectorAll('.punches i')];
  const symbols=[...document.querySelectorAll('.lineup button')];
  let current='',revision=0;
  for(const button of symbols){
    const label=document.createElement('label'),text=document.createElement('span');
    const img=button.querySelector('.incline img')||button.querySelector('img');
    const art=document.createElement('img');
    art.alt='';art.width=29;art.height=29;art.src=img.src;art.decoding='async';
    const box=document.createElement('input');
    box.type='checkbox';box.name='event';box.value=text.textContent=button.querySelector('span').textContent;
    label.append(box,art,text);
    get('#choices').append(label);
  }
  const count=get('#print-events'),printed=get('#print-name'),school=get('#print-org');
  const announcement=get('#filled');
  function refresh(){
    revision++;
    // Changing the name on the pass also invalidates a prepared draft.
    if(!proof.hidden){
      proof.hidden=true;editor.hidden=false;paper.classList.remove('reviewed');
      window.dispatchEvent(new Event('summit:layout'));
    }
    status.textContent=intro;output.hidden=true;output.value='';
    const chosen=form.querySelectorAll('input[name="event"]:checked').length;
    printed.textContent=name.value.trim()||'Your name';
    printed.style.fontSize=Math.max(3.8,Math.min(7.6,104/Math.max(1,printed.textContent.length)))+'cqw';
    school.textContent=org.value.trim()||'College or organisation';
    count.textContent=chosen?chosen+(chosen===1?' event':' events'):'05 — 07 Mar';
    let n=0;
    required.forEach((field,i)=>{
      const valid=field.validity.valid;
      if(valid)n++;
      indicators[i].classList.toggle('done',valid);
    });
    announcement.textContent=n+' of 3 complete';
    paper.classList.toggle('filled',n===3);
  }
  form.addEventListener('input',refresh);
  form.addEventListener('change',e=>{
    if(e.target.name!=='event'||motion.matches||!paper.animate)return;
    get('.admit-base').animate([{opacity:.4},{opacity:1}],{duration:325});
  });
  function switchView(review){
    revision++;
    output.hidden=true;output.value='';status.textContent=intro;
    proof.hidden=!review;editor.hidden=review;
    const view=review?proof:editor;
    paper.classList.toggle('reviewed',review);
    if(review)draft.textContent=current;
    const focus=review?proof.querySelector('h3'):name;
    focus.focus({preventScroll:true});
    if(!motion.matches&&view.animate){
      view.animate([{transform:'perspective(1000px) rotateX('+(review?-8:7)+'deg) translateY(15px)',opacity:.1},
                    {transform:'none',opacity:1}],{duration:400,easing:'cubic-bezier(.18,.71,.22,1)'});
    }
    const b=view.getBoundingClientRect();
    if(b.top<86||b.top>innerHeight*.55)form.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
    window.dispatchEvent(new Event('summit:layout'));
  }
  get('#revise').addEventListener('click',()=>switchView(false));
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const info=new FormData(form),value=key=>String(info.get(key)||'').trim();
    const choices=info.getAll('event');
    const body=['Hello EDC BIT Mesra,','','I’d like to register for E-Summit 2027.',
      '','Name: '+value('fullName'),'Email: '+value('email'),
      value('phone')?'Phone: '+value('phone'):null,
      'College or organisation: '+value('organisation'),
      choices.length?'Events of interest: '+choices.join(', '):null,
      value('message')?'Message: '+value('message'):null,
      '','Thank you,',value('fullName')].filter(s=>s!==null).join('\r\n');
    if(proof.hidden||body!==current||event.submitter?.value==='review'){
      current=body;switchView(true);return;
    }
    output.hidden=true;
    if(event.submitter?.value==='copy'){
      const full='To: '+email+'\r\nSubject: '+subject+'\r\n\r\n'+body;
      const prev=revision;
      try{
        await navigator.clipboard.writeText(full);
        if(prev===revision)status.textContent='Copied. Paste the request into your email app and send it to '+email+'.';
      }catch{
        if(prev!==revision)return;
        status.textContent='Copy the text below and email your request to '+email+'.';
        output.value=full;output.hidden=false;output.focus();output.select();
      }
    }else if(event.submitter?.value==='email'){
      status.textContent='Send the draft in your email app. If it didn’t open, choose Copy request.';
      location.href='mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
    }
  });
  form.hidden=false;
  refresh();
  window.addEventListener('pageshow',refresh);
})();
