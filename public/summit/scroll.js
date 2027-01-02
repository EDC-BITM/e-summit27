export function initScroll(session) {
const { requestAnimationFrame, auditoriumScene, summitStories, makeReflection, cancelAnimationFrame } = session;
/* One continuous, reversible camera track for the E-Summit homepage.
   Scroll input and anchor navigation always remain with the browser. */
(() => {
  'use strict';
  const root=document.documentElement;
  const all=s=>[...document.querySelectorAll(s)];
  const get=s=>document.querySelector(s);
  const layer=get('#continuum');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compositor=CSS.supports('animation-timeline:scroll(root)')&&CSS.supports('animation-range:0px 100svh');
  const {max,min,abs,sin,exp}=Math;
  const clamp=n=>max(0,min(1,n));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  let motion=null;
  const scenes=all('.section');
  const clips=[];

  const headlines=[];
  const memory=new Map();
  const frameOfEvents=get('.events-frame'),leaving=get('.events-exit');
  let over=0;
  let enabled=false,w=0,h=0,heroHeight=0,limit=0,marks=[];
  let y=0,previous=0,clock=0,velocity=0;
  let mouseX=0,mouseY=0,px=0,py=0;
  let pending=0,reflow=true,lastFocus=null,updateFocus=false;
  function save(el){
    if(!memory.has(el))memory.set(el,el.getAttribute('style'));
  }
  function schedule(){
    if(enabled&&!pending&&!document.hidden)pending=requestAnimationFrame(frame);
  }
  function invalidate(){reflow=true;schedule()}
  function offset(el,key){
    let n=0;
    // the events frame is pinned while the camera comes down: count it where it comes to rest
    while(el){n+=el===frameOfEvents&&key==='offsetTop'?events.offsetHeight-el.offsetHeight-leaving.offsetHeight:el[key];el=el.offsetParent}
    return n;
  }
  // Measure only when the layout changes. Transforming a heading never feeds
  // its distorted box back into the next frame's scroll position.
  // A camera rail tied to layout coordinates. Never measure the transformed
  // photo or the sticky guide while scrolling, including on reverse journeys.
  const guide=get('.campus-map'),panel=get('.map-view');
  const events=get('#events'),stage=get('.event-stage'),eventTitle=get('#events .title-row>div');
  const banner=get('#events .title-row'),list=get('.event-list');
  // Estimate the fastest sustained display interval. A single slow
  // sample cannot trigger a change, and recovery needs headroom.
  const budget={busy:false,interval:1/60,pressure:0,
    sample(dt){
      if(dt<.004)return;
      if(dt<this.interval*.89)this.interval+=.26*(dt-this.interval);
      const late=dt>max(.012,this.interval*1.42);
      this.pressure=clamp(this.pressure+(late?.23:-.045));
      if(this.pressure>.64)this.busy=true;
      if(this.pressure<.14)this.busy=false;
    }};
  const hall=auditoriumScene();
  const stories=summitStories();
  let geometry,lastT=-1;
  const left=el=>offset(el,'offsetLeft'),top=el=>offset(el,'offsetTop');
  const mix=(a,b,t)=>a+(b-a)*t;
  function plan(){
    const stacked=w<=800;
    const my=top(panel)+panel.offsetHeight*.5;
    const mx=left(panel)+panel.offsetWidth*.5;
    const landing=root.classList.contains('landing');
    const end=top(frameOfEvents);
    const start=end-h*.79;
    const seam=top(stage)+stage.offsetHeight;
    // a frame taller than the screen (small phones, an open row) is read to its end before it holds
    over=max(0,frameOfEvents.offsetHeight-h);
    frameOfEvents.style.setProperty('--pin',-over+'px');
    geometry={stacked,mx,my,start,end,seam,mapW:panel.offsetWidth,mapH:panel.offsetHeight};
    lastT=-1;
    // From the last date to the open map. The number's camera needs to know where the map will be.
    // Without room for that (a direct link, say) the map simply has the campus behind it.
    session.summitDescent={landing,from:top(events)-h,to:end-h*.2,end,over,x:mx,y:my-end};
    hall.fit({w,h,top,events,stage,guide,panel,mx,my,end,over,seam,budget});
  }
  let travel=-1,lastScroll=-1;
  function shot(dt,initial){
    const {start,end}=geometry;
    const down=session.summitDescent;
    if(down?.landing){
      // The number's canvas lies over the whole frame and hands it over by fading.
      const v=clamp((y-down.from)/(down.to-down.from)),open=v>.9,shown=smooth(.80,.97,v);
      travel=-1;
      if(y<=end)session.venueMap?.pause(v<.7);
      panel.style.opacity=panel.style.transform='';
      guide.style.removeProperty('--controls');guide.style.removeProperty('--light');
      guide.classList.toggle('flying',!open);
      // the names, the heading and the programme settle onto the campus the camera has just opened
      frameOfEvents.style.opacity=shown===1?'':shown;
      list.style.translate=shown===1?'':'0 '+(1-shown)*34+'px';
      banner.style.opacity=list.style.opacity='';
      frameOfEvents.style.translate=over&&y<end+over?'0 '+(over-max(0,y-end))+'px':'';
      frameOfEvents.style.pointerEvents=open?'':'none';
      return;
    }
    frameOfEvents.style.pointerEvents=frameOfEvents.style.translate='';
    const raw=clamp((y-start)/(end-start));
    // Smooth only the camera. Page position, focus and anchor scrolling stay
    // native. Limit lag on large trackpad flicks and keyboard navigation.
    const prior=travel;
    const snap=initial&&prior<0||y<start-h*.09||y>end+h*.06;
    travel=snap?raw:raw+max(-.075,min(.075,(travel-raw)*exp(-dt*11.6)));
    if(abs(raw-travel)<.00026)travel=raw;
    if(travel!==raw)settling=true;
    const t=travel;
    if(t===lastT&&t===raw&&(lastScroll===y||t===0||t===1))return;
    lastT=t;lastScroll=y;
    frameOfEvents.style.opacity='';
    // Let the map settle into its natural position as the final date leaves.
    const reveal=smooth(.02,.95,t);
    panel.style.opacity=reveal;
    guide.style.setProperty('--controls',smooth(.47,.96,t));
    guide.style.setProperty('--light',reveal);
    guide.classList.toggle('flying',t<.7);
    banner.style.opacity=smooth(.03,.74,t);
    list.style.opacity=smooth(.18,.92,t);
    list.style.translate=t<1?'0 '+(1-reveal)*28+'px':'';
  }
  function clearPassage(){
    travel=-1;
    banner.style.opacity=banner.style.translate=banner.style.pointerEvents='';
    list.style.translate=list.style.opacity=list.style.pointerEvents='';
    for(const el of [guide,panel,eventTitle]){
      for(const prop of ['translate','scale','--controls','--light','visibility'])el.style.removeProperty(prop);
    }
    panel.style.opacity=eventTitle.style.opacity=panel.style.transform='';
    guide.classList.remove('flying');
    frameOfEvents.style.pointerEvents=frameOfEvents.style.translate=frameOfEvents.style.opacity='';
    frameOfEvents.style.removeProperty('--pin');
    session.venueMap?.fly(null);
    hall.reset();
  }
  function measure(){
    hall.free();
    w=root.clientWidth;h=window.innerHeight;
    heroHeight=get('#hero').offsetHeight;
    limit=max(0,root.scrollHeight-h);
    marks=scenes.map(el=>offset(el,'offsetTop'));
    for(const c of [...headlines,...clips]){
      const {el}=c;
      c.flat=false;c.last=null;
      c.disabled=!el.offsetWidth;
      if(c.disabled)continue;
      c.mid=offset(el,'offsetTop')+el.offsetHeight*.5;
      c.left=offset(el,'offsetLeft');
      c.width=el.offsetWidth;
      c.height=el.offsetHeight;
      if(c.letters)for(const f of c.letters){
        f.x=(offset(f.el,'offsetLeft')+f.el.offsetWidth*.5-c.left)/c.width;
      }
    }
    // Finish measurements before touching backing stores or rail styles.
    stories.fit(top);
    session.summitNav?.measure();
    plan();
    if(motion)motion.resize(w,h);
    for(const line of headlines)line.pose=null;
    reflow=false;
  }
  function addClip(selector,kind){
    all(selector).forEach((el,i)=>{
      save(el);
      clips.push({el,kind,i,pinned:!!el.closest('#events'),onstage:!!el.closest('#speakers')});
    });
  }
  function heading(el,kind){
    const old=[...el.childNodes],words=[],letters=[];
    const label=old.map(n=>n.nodeName==='BR'?' ':n.textContent).join('');
    const holder=el;
    const oldHolderLabel=holder.getAttribute('aria-label');
    save(el);save(holder);
    holder.setAttribute('aria-label',label);
    function split(word,dot){
      const token=document.createElement('b');
      token.className='flow-word';token.setAttribute('aria-hidden','true');
      for(const char of word){
        const unit=document.createElement('i');
        unit.className='flow-letter'+(dot?' flow-dot':'');
        unit.textContent=char;
        token.append(unit);letters.push({el:unit,char,x:0});
      }
      if(dot&&words.length&&words.at(-1).nodeName==='B')words.at(-1).append(token);
      else words.push(token);
    }
    for(const node of old){
      if(node.nodeName==='BR'){words.push(document.createElement('br'));continue}
      for(const part of node.textContent.split(/(\s+)/)){
        if(!part)continue;
        if(part.trim())split(part,node.nodeType===1);
        else words.push(document.createTextNode(part));
      }
    }
    el.replaceChildren(...words);
    headlines.push({el,kind,letters,holder,old,oldHolderLabel,focus:0});
  }
  function prepare(){
    all('.section:not(.about) h2').forEach(el=>heading(el,'title'));

    heading(get('.mail'),'mail');
    addClip('.section:not(.about) .kicker','micro');
    addClip('.venue-info>p:not(.kicker)','prose');
    addClip('.section:not(.about) .outline,.filters','action');
    addClip('.reel','gallery');

    addClip('.questions details','answer');
    addClip('.foot','bottom');
  }

  // the scroll position as the events see it: they stop moving once they have been read
  const held=()=>geometry?min(y,geometry.end+over):y;
  function drawClip(c){
    if(c.disabled)return;
    const {el,kind,i}=c;
    const u=(c.mid-(c.onstage?hall.stageY:c.pinned?held():y))/h;
    if(u>1.64||u<-.72)return;
    if(c.last===u&&c.speed===velocity&&c.focus===lastFocus&&!reflow)return;
    c.last=u;c.speed=velocity;c.focus=lastFocus;
    const tall=min(.4,c.height/h*.43);
    const screen=(u-.5)/(1+2*tall)+.5;
    const incoming=smooth(.822,1.053,screen);
    const outgoing=c.pinned?smooth(-.02,-.2,screen):smooth(.155,-.068,screen);
    const edge=max(incoming,outgoing);
    const drive=incoming-outgoing;
    const speed=abs(velocity);
    let a=1-.91*edge,blur=edge*(1.6+speed*1.9);
    let transform='';
    if(kind==='gallery'){
      const phase=-smooth(.36,-.39,u);
      session.summitGallery?.setDepth(phase);
      return;
    }else if(kind==='answer'){
      // Keep the native summary and the answer animation independent.
      // Only animate entry, so switching questions never replays it.
      const r=smooth(.818,1.03,screen);
      transform='translate3d('+(r*34)+'px,'+(r*17)+'px,0)';
      blur=r*2.35;a=1-.84*r;
      if(el.open||el.classList.contains('unfold')){blur=0;transform='none';a=1}
    }else if(kind==='bottom'){
      a=.47+.53*smooth(.04,0,(limit-y)/h);
      transform='translateY('+(1-a)*16+'px)';blur=0;
    }else{
      const height=kind==='micro'?21:kind==='action'?18:32;
      transform='perspective(1000px) translate3d(0,'+(drive*height)+'px,0) rotateX('+(-drive*16)+'deg)';
      if(kind==='prose'||kind==='action')blur=edge*speed*1.7;
      if(kind==='prose')a=max(.45,a);
      if(kind==='action')a=max(.72,a);
    }
    if(lastFocus&&el.contains(lastFocus)){a=1;blur=0;transform='none'}
    const flat=kind!=='bottom'&&kind!=='answer'&&blur<.12&&a===1&&drive===0;
    if(flat&&c.flat)return;
    c.flat=flat;
    el.style.transform=transform;
    el.style.opacity=clamp(a);
    el.style.filter=blur>.12?'blur('+blur.toFixed(2)+'px)':'none';
  }

  function drawLine(line){
    if(line.disabled)return;
    const {el,kind,letters}=line;
    const u=(line.mid-(el.id==='speakers-h'?hall.stageY:el.id==='events-h'?held():y))/h;
    if(u>1.22||u<-.22)return;
    const atEnd=1-smooth(0,.28,(limit-y)/h);
    const venue=el.id==='venue-h';
    const incoming=kind==='mail'?smooth(.707,1.048,u)*(1-atEnd):smooth(venue?.761:.754,1.055,u);
    const outgoing=el.id==='events-h'?smooth(-.02,-.2,u):smooth(.183,-.04,u);
    const edge=max(incoming,outgoing);
    const drive=incoming-outgoing;
    const v=velocity*edge;
    const scale=1-edge*.18;
    const bow=.5*drive+v*.13;
    const roll=34*drive+v*4;
    const surge=drive*.32;
    const amount=edge;
    const haze=edge*(kind==='mail'?4.2:venue?3.75:1.6);
    const pose=bow.toFixed(3)+'/'+amount.toFixed(3)+'/' +v.toFixed(2);
    if(line.pose===pose)return;
    line.pose=pose;
    const whole='perspective(1050px) translate3d(0,'+surge.toFixed(4)+'em,0) rotateX('+(-roll).toFixed(2)+'deg) scale('+scale.toFixed(4)+')';
    el.style.transform=whole;
    el.style.opacity=String(clamp(1-edge*.91));
    el.style.filter=haze>.11?'blur('+haze.toFixed(1)+'px)':'none';
    // Only give moving edges a coloured split. Full contrast returns at rest.
    const split=amount<.14?0:amount<.4?.011:amount<.72?.023:.038;
    if(line.split!==split){
      line.split=split;
      el.style.setProperty('--split',split+'em');
    }

    for(let i=0;i<letters.length;i++){
      const {el:cell,x}=letters[i];
      const p=(x-.5)*2;
      const wave=sin(p*3.6+u*5.15+clock*.18);
      const warp=wave*(edge*.149+abs(v)*.057);
      const lift=(p*p-.26)*bow+warp;
      if(kind==='mail'||venue){
        const delayed=smooth(.045,.99,incoming*(1.62-.68*x));
        cell.style.opacity=1-.89*delayed;
        cell.style.translate='0 '+(delayed*(.56+.31*x))+'em';
      }
      const spread=p*abs(p)*amount*.26;
      const angle=p*bow*30+warp*15;
      const sy=1+amount*p*p*.39;
      const sx=1+amount*p*p*.14;
      cell.style.transform='translate3d('+spread.toFixed(3)+'em,'+lift.toFixed(3)+'em,0) skewY('+angle.toFixed(2)+'deg) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
    }
  }

  let settling=false;
  function follow(value,target,rate,dt){
    const d=(target-value)*exp(-dt*rate);
    if(abs(d)<.0015)return target;
    settling=true;
    return target-d;
  }
  function wake(){updateFocus=true;schedule()}
  // Only a deliberate selection in the gallery invokes this flight.
  // Sample the page and the camera together. Native smooth scrolling can
  // otherwise run frames ahead of the map on a busy main thread.
  let flight=null;
  function interrupt(){flight=null}
  for(const event of ['pointerdown','wheel','touchstart','keydown','resize','hashchange','pagehide']){
    session.listen(window, event,interrupt,{passive:true,capture:true});
  }
  session.summitNav.flyToEvent=distance=>{
    if(!enabled||document.hidden||reduced.matches)return false;
    const from=window.scrollY;
    flight={from,distance,elapsed:0,lastY:from,duration:min(1.36,.72+.137*abs(distance)/max(1,h))};
    invalidate();
    return true;
  };
  function advance(dt){
    const f=flight;
    if(abs(window.scrollY-f.lastY)>1.5){interrupt();return}
    // Bound large skips, leave wheel gestures and scrollbars untouched.
    f.elapsed+=min(dt,.076);
    const t=min(1,f.elapsed/f.duration);
    const progress=t*t*(3-2*t);
    window.scrollTo({top:f.from+f.distance*progress,behavior:'instant'});
    f.lastY=window.scrollY;
    if(t===1)flight=null;
    else settling=true;
  }
  function frame(now){
    pending=0;
    if(!enabled||document.hidden)return;
    const dt=previous?min(.16,max(.001,(now-previous)/1000)):1/60;
    previous=now;
    clock+=dt;
    settling=false;
    const initial=reflow;
    const focusChanged=updateFocus;
    updateFocus=false;
    if(reflow)measure();
    if(flight)advance(dt);
    const target=max(0,min(limit,scrollY));
    const old=y;
    // Never translate the document to cancel an already composited scroll.
    // Keep the physical scroll offset as the one source of truth.
    y=target;
    const speed=max(-1,min(1,(y-old)/dt/h*.42));
    const lastVelocity=velocity;
    velocity=follow(velocity,speed,9.6,dt);
    const moving=initial||old!==y;
    if(moving)stories.gallery(y);
    if(!initial&&moving&&lastVelocity!==0)budget.sample(dt);
    const scrolling=moving||velocity!==0||lastVelocity!==0;
    const wasX=px,wasY=py;
    if(y>0&&!hall.opaque){
      px=follow(px,mouseX,8.6,dt);
      py=follow(py,mouseY,8.6,dt);
    }
    const pointing=wasX!==px||wasY!==py;

    if(moving||travel>0&&travel<1)shot(dt,initial);
    if((moving||hall.settling)&&hall.draw(y,dt,initial))settling=true;
    if(motion&&!hall.opaque&&(scrolling||pointing)){
      const amount=smooth(.49,1.04,y/heroHeight);
      if(scrolling)layer.style.opacity=amount;
      if(amount>.001){
        const seams=marks.map((height,i)=>(height-y)/h+(i===0?-.045:0));
        motion.draw(y/h,velocity,px,py,seams,scrolling);
      }
    }
    if(moving){
      if(old<heroHeight*1.7||y<=heroHeight*1.7||initial){
        window.dispatchEvent(new CustomEvent('summit:scroll',{detail:{offset:y,compositor}}));
      }
    }
    if(!hall.covers&&(scrolling||focusChanged)){
      for(const c of clips)drawClip(c);
    }
    if(!hall.covers&&scrolling)for(const line of headlines)drawLine(line);
    if(settling||speed)schedule();
    else previous=0;
  }

  const size=session.resize(invalidate);
  function start(){
    if(enabled||reduced.matches)return;
    enabled=true;
    if(!motion)motion=makeReflection(layer);
    y=scrollY;
    root.classList.add('depth');
    prepare();
    for(const el of [...scenes,get('#hero'),get('#about')])if(el.id!=='faqs')size.observe(el);
    invalidate();
  }
  function stop(){
    if(!enabled)return;
    enabled=false;interrupt();
    cancelAnimationFrame(pending);pending=0;size.disconnect();
    layer.style.opacity=0;
    root.classList.remove('depth');
    stories.reset();
    clearPassage();
    session.summitGallery?.setDepth(0);

    for(const {el,holder,old,oldHolderLabel} of headlines){
      el.replaceChildren(...old);
      if(oldHolderLabel===null)holder.removeAttribute('aria-label');
      else holder.setAttribute('aria-label',oldHolderLabel);
    }
    for(const [el,style] of memory){
      if(style===null)el.removeAttribute('style');
      else el.setAttribute('style',style);
    }
    clips.length=0;headlines.length=0;memory.clear();
    window.dispatchEvent(new CustomEvent('summit:scroll',{detail:{offset:0}}));
    previous=velocity=0;
  }
  session.listen(window, 'resize',invalidate);
  session.listen(window, 'scroll',schedule,{passive:true});
  session.listen(window, 'pageshow',invalidate);
  session.listen(window, 'summit:atlas',invalidate);
  session.listen(window, 'summit:layout',invalidate);
  session.listen(window, 'pointermove',event=>{
    if(!enabled||!w||!h)return;
    if(event.pointerType==='touch'){if(hall.aim(null))schedule();return}
    if(hall.aim(event.clientX,event.clientY))schedule();
    if(y<heroHeight*.48||hall.opaque)return;
    mouseX=event.clientX/w*2-1;mouseY=event.clientY/h*2-1;
    if(scrollY>0)schedule();
  },{passive:true});
  function releasePointer(){
    if(!enabled)return;
    mouseX=mouseY=0;hall.aim(null);wake();
  }
  session.listen(document, 'pointerleave',releasePointer);
  session.listen(document, 'pointercancel',releasePointer);
  session.listen(window, 'blur',releasePointer);
  session.listen(document, 'focusin',e=>{
    lastFocus=e.target;wake();
    // Tabbing into the events while the camera is still above them goes straight to the open map.
    const down=session.summitDescent;
    if(down?.landing&&scrollY<down.to-1&&frameOfEvents.contains(e.target)&&e.target.matches(':focus-visible'))window.scrollTo({top:geometry.end,behavior:'instant'});
  });
  session.listen(document, 'focusout',()=>{lastFocus=null;wake()});
  session.listen(document, 'visibilitychange',()=>{if(document.hidden){interrupt();releasePointer()}previous=0;schedule()});
  session.listen(document, 'toggle',invalidate,true);
  session.listen(document, 'click',e=>{
    if(!enabled)return;
    if(e.target.closest('.filters,.more')){
      invalidate();
    }
  });
  document.fonts.ready.then(session.guard(invalidate));
  session.listen(reduced, 'change',()=>reduced.matches?stop():start());
  start();
})();
}
