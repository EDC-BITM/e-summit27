(() => {
  'use strict';
  const select = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mast=select('.mast'), menu=select('.menu');
  function toggleNav(open){
    mast.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?'Close menu':'Open menu');
  }
  menu.addEventListener('click',e=>{
    const opening = !mast.classList.contains('open');
    toggleNav(opening);
    if(opening && e.detail===0)select('nav a').focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
    if(!menu.contains(e.target))toggleNav(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && mast.classList.contains('open')){toggleNav(false);menu.focus()}
  });
  document.addEventListener('focusin',e=>{if(!mast.contains(e.target))toggleNav(false)});
  matchMedia('(min-width:801px)').addEventListener('change',()=>toggleNav(false));
  const links=all('nav a');
  // Page links name their homepage section in data-section; the rest use the hash.
  const anchors=links.map(a=>select(a.dataset.section?'#'+a.dataset.section:a.hash));
  let checkpoints=[],navBottom=0,lastMark=-2;
  function measureNav(){
    checkpoints=anchors.map(a=>a.getBoundingClientRect().top+scrollY+(a.id==='story'&&document.documentElement.matches('.gl:not(.unlit)')?innerHeight*1.55:0));
    navBottom=document.documentElement.scrollHeight-6;
  }
  window.summitNav={measure:measureNav};
  measureNav();
  function mark(){
    const topY=scrollY,h=innerHeight;
    const bottom=h+topY>=navBottom;
    const on=bottom?anchors.length-1:checkpoints.reduce((i,top,n)=>top-topY<=h*.31?n:i,-1);
    mast.classList.toggle('scrolled',topY>28);
    if(on===lastMark)return;lastMark=on;
    links.forEach((a,i)=>{
      a.classList.toggle('current',i===on);
      if(i===on){if(!a.hasAttribute('aria-current'))a.setAttribute('aria-current','location')}
      else a.removeAttribute('aria-current');
    });
  }
  let markTick=0;
  function requestMark(){
    if(!markTick)markTick=requestAnimationFrame(()=>{markTick=0;mark()});
  }
  window.addEventListener('scroll',requestMark,{passive:true});
  new ResizeObserver(()=>{measureNav();requestMark()}).observe(document.body);
  window.addEventListener('resize',()=>{measureNav();requestMark()});
  window.addEventListener('summit:layout',requestMark);
  mark();

  const clock=select('#local-time');
  const ist=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const refresh=()=>{clock.textContent=ist.format(new Date())};
  let clockTimer;
  function clockState(){
    clearInterval(clockTimer);
    if(document.hidden||!clockInView)return;
    refresh();clockTimer=setInterval(refresh,1000);
  }
  let clockInView=true;
  new IntersectionObserver(([e])=>{clockInView=e.isIntersecting;clockState()}).observe(clock);
  document.addEventListener('visibilitychange',clockState);
  clockState();

  const track=select('#atmosphere'), sound=select('.sound'), label=select('#sound-label');
  track.volume=.48;
  function audioState(playing){
    label.textContent=playing?'on':'off';
    sound.setAttribute('aria-pressed',String(playing));
  }
  track.addEventListener('playing',()=>audioState(true));
  track.addEventListener('pause',()=>audioState(false));
  sound.addEventListener('click',async()=>{
    if(track.paused){
      try{await track.play()}catch{audioState(false);label.textContent='unavailable'}
    }else track.pause();
  });

  const filters=all('.filters button'),events=all('.event-list details');
  const map=select('.campus-map');
  map.hidden=false;
  const guide=campusGuide(map,reduced,site=>{
    const row=events.find(item=>item.dataset.site===site&&!item.hidden);
    if(row){if(row.open)preview(row);else row.open=true}
  });
  window.venueMap=guide;
  function preview(row){
    if(row?.hidden)return;
    events.forEach(item=>item.classList.toggle('selected',item===row));
    guide.select(row?.dataset.site||null);
  }
  function restore(){
    const chosen=events.find(d=>d.open&&!d.hidden);
    guide.filter(events.filter(d=>!d.hidden).map(d=>d.dataset.site));
    preview(chosen);
  }
  let checkScroll=0,fromMontage=null;
  window.summitProgramme=row=>{
    if(row.hidden)filters.find(filter=>filter.dataset.show==='all').click();
    fromMontage=row;
    if(row.open){preview(row);revealDetails(row)}else row.open=true;
  };
  function revealDetails(row){
    const jumping=fromMontage===row;
    fromMontage=null;
    cancelAnimationFrame(checkScroll);
    checkScroll=requestAnimationFrame(()=>{
      if(!row.open||row.hidden)return;
      const box=row.getBoundingClientRect();
      const header=innerHeight>550&&innerWidth<=800?map.offsetHeight+94:92;
      const detailY=Math.min(box.top-header,Math.max(0,box.bottom-innerHeight+20));
      const dy=jumping?Math.max(select('#events').getBoundingClientRect().top-46,detailY):detailY;
      if(jumping)row.querySelector('summary').focus({preventScroll:true});
      if(Math.abs(dy)<=1)return;
      if(jumping&&!reduced.matches&&window.summitNav.flyToEvent?.(dy))return;
      window.scrollBy({top:dy,behavior:reduced.matches?'instant':'smooth'});
    });
  }
  for(const row of events){
    const summary=row.querySelector('summary');
    // Preview the route without moving the selected camera or opening a row.
    summary.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')guide.scout(row.dataset.site)});
    summary.addEventListener('pointerleave',()=>guide.scout(null));
    summary.addEventListener('focus',()=>{if(summary.matches(':focus-visible'))guide.scout(row.dataset.site)});
    summary.addEventListener('blur',()=>guide.scout(null));
    const venue=document.createElement('span');
    venue.className='room mono';
    venue.textContent=guide.name(row.dataset.site)+' · Proposed';
    summary.after(venue);
    row.addEventListener('toggle',()=>{
      if(row.hidden)return;
      if(row.open){
        events.forEach(d=>{if(d!==row&&d.open)d.open=false});
        preview(row);revealDetails(row);
      }else if(!events.some(d=>d.open&&!d.hidden))preview(null);
    });
  }
  restore();
  select('.filters').hidden=false;
  filters.forEach(filter=>filter.addEventListener('click',()=>{
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b===filter)));
    let n=0;
    events.forEach(item=>{
      item.hidden=!(filter.dataset.show==='all'||filter.dataset.show===item.dataset.kind);
      if(item.hidden)item.open=false;
      else if(!reduced.matches)item.animate([{opacity:.1,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
         {duration:365,delay:n++*26,fill:'backwards',easing:'cubic-bezier(.19,.7,.25,1)'});
    });
    restore();mark();
  }));

  // Keep a circular, unbounded coordinate. Only the nearest copy of each
  // photograph is projected onto the arc, including during a drag.
  const more=select('.more'),grid=select('.portraits'),reel=select('.reel'),trackEl=select('.track');
  const credit=select('.credit'),ticks=select('.ticks');
  const figures=all('.portraits figure');
  const total=figures.length,mod=x=>((x%total)+total)%total;
  let pos=0,goal=0,delta=0,phase=0,selected=-1,grab=null,queued=0,prevTime=0,live=false,zoom=false;
  const buttons=[],steps=[],names=[],roles=[];
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const relative=(i,p)=>mod(i-p+total/2)-total/2;
  const two=n=>String(n).padStart(2,'0');
  const counter=document.createElement('span');
  counter.className='count mono';ticks.after(counter);
  function syncInfo(){
    const id=mod(Math.round(goal));
    if(id===selected)return;
    selected=id;
    credit.querySelector('strong').textContent=names[id];
    credit.querySelector('span').textContent=roles[id];
    counter.textContent=two(id+1)+' / '+two(total);
    if(!reduced.matches)credit.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:345,easing:'ease-out'});
    steps.forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===id));
      buttons[i].tabIndex=i===id?0:-1;
      if(i===id)buttons[i].setAttribute('aria-pressed',String(zoom));
      else buttons[i].removeAttribute('aria-pressed');
      buttons[i].setAttribute('aria-label',(i===id?'Toggle close-up of ':'Show ')+names[i]);
    });
  }
  function render(){
    const z=Math.abs(phase),fold=z*z;
    for(let i=0;i<total;i++){
      const d=relative(i,pos),u=Math.abs(d);
      const el=buttons[i];
      if(u>=3.6){el.style.visibility='hidden';continue}
      el.style.visibility='visible';
      const spread=d*(99-4*u)*(1-.54*fold);
      const depth=-u*(.5+u*.091)-fold*1.25;
      const rise=(1.6*u*u+phase*13*(1+.58*u));
      const turn=clamp(d*12,-38,38)*(1+.48*fold);
      const twist=1.8*d*(1+fold*.6);
      const alpha=clamp(1.16-u*.26,0,1)*clamp(3.6-u,0,1)*(1-.7*fold);
      el.style.opacity=alpha.toFixed(3);
      el.style.setProperty('--position',Math.min(3,u).toFixed(2));
      el.style.zIndex=String(20-Math.round(5*u));
      el.style.transform='translate3d('+spread.toFixed(3)+'%,'+rise.toFixed(3)+'%,calc(var(--card)*'+depth.toFixed(3)+')) rotateY('+turn.toFixed(2)+'deg) rotateZ('+twist.toFixed(2)+'deg) rotateX('+(-phase*29).toFixed(2)+'deg)';
      el.classList.toggle('front',u<.5);
    }
  }
  function frame(now){
    queued=0;
    if(!live||reel.hidden)return;
    const dt=prevTime?clamp((now-prevTime)/1000,.001,.08):1/60;
    prevTime=now;
    if(reduced.matches||grab){pos=goal;delta=0}
    else{
      const k=14.5,d=pos-goal,c=delta+k*d,f=Math.exp(-k*dt);
      pos=goal+(d+c*dt)*f;delta=(delta-k*c*dt)*f;
    }
    if(Math.abs(pos-goal)+Math.abs(delta)<.002){pos=goal;delta=0;prevTime=0}
    render();
    if(pos!==goal)queue();
  }
  function queue(){if(live&&!queued&&!reel.hidden)queued=requestAnimationFrame(frame)}
  function choose(n){
    goal=Math.round(n);setZoom(false);
    syncInfo();queue();
  }
  let loadingPortraits=false;
  function loadPortraits(){
    if(loadingPortraits)return;
    loadingPortraits=true;
    for(const node of [...buttons,...figures]){
      const image=node.querySelector('img');
      if(image.loading!=='eager')image.loading='eager';
      if(node.classList.contains('portrait')&&image.decode)image.decode().catch(()=>{});

    }
  }
  function showGrid(on,index){
    loadPortraits();
    grid.hidden=!on;reel.hidden=on;
    more.textContent=on?'Gallery view':'All speakers';
    more.setAttribute('aria-expanded',String(on));
    if(!on){
      goal=pos=index??selected;delta=0;
      choose(goal);render();
    }
    window.dispatchEvent(new Event('summit:layout'));
  }
  function setZoom(active){
    zoom=active;
    reel.classList.toggle('close-up',zoom);
    buttons[selected]?.setAttribute('aria-pressed',String(zoom));
  }
  let suppress=false;
  figures.forEach((f,i)=>{
    const pic=f.querySelector('img');
    names.push(pic.alt);roles.push(f.querySelector('small').textContent);
    const card=document.createElement('button'),dot=document.createElement('button');
    card.className='portrait';
    const image=pic.cloneNode();
    image.alt='';image.draggable=false;image.loading='lazy';image.decoding='async';
    const bust=document.createElement("span");bust.className="bust";bust.append(image);card.append(bust);trackEl.append(card);buttons.push(card);
    dot.setAttribute('aria-label','Show '+pic.alt);
    dot.title=pic.alt;ticks.append(dot);steps.push(dot);
    dot.addEventListener('click',()=>choose(goal+relative(i,goal)));
    card.addEventListener('click',e=>{
      if(suppress&&e.detail)return;
      if(selected===i)setZoom(!zoom);
      else choose(goal+relative(i,goal));
    });
    const link=document.createElement('button');
    link.className='open-portrait';
    link.setAttribute('aria-label','View '+pic.alt+' in gallery');
    f.append(link);
    link.addEventListener('click',()=>{
      showGrid(false,i);
      select('#speakers').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
      buttons[i].focus({preventScroll:true});
    });
  });
  new IntersectionObserver(([e],obs)=>{
    if(!e.isIntersecting)return;
    loadPortraits();
    obs.disconnect();
  },{rootMargin:'1850px'}).observe(select('#speakers'));
  select('.prev').addEventListener('click',()=>choose(goal-1));
  select('.next').addEventListener('click',()=>choose(goal+1));
  reel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){setZoom(false);return}
    const n={ArrowLeft:goal-1,ArrowRight:goal+1,Home:0,End:total-1}[e.key];
    if(n===undefined)return;
    e.preventDefault();choose(n);
    if(trackEl.contains(e.target))buttons[selected].focus({preventScroll:true});
    if(ticks.contains(e.target))steps[selected].focus({preventScroll:true});
  });
  trackEl.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    suppress=false;
    grab={x:e.clientX,id:e.pointerId,base:pos,speed:0,last:e.clientX,when:e.timeStamp,step:buttons[selected].offsetWidth*.91};
  });
  trackEl.addEventListener('pointermove',e=>{
    if(grab?.id!==e.pointerId)return;
    const travel=grab.x-e.clientX;
    if(Math.abs(travel)<5&&!suppress)return;
    if(!suppress){trackEl.setPointerCapture(e.pointerId);suppress=true;setZoom(false)}
    const dt=Math.max(8,e.timeStamp-grab.when);
    grab.speed=grab.speed*.4+(grab.last-e.clientX)/dt*.6;
    grab.last=e.clientX;grab.when=e.timeStamp;
    goal=grab.base+travel/grab.step;
    syncInfo();queue();
  });
  function release(e){
    if(grab?.id!==e.pointerId)return;
    if(!suppress){grab=null;return}
    const momentum=e.type==='pointerup'&&e.timeStamp-grab.when<110?clamp(grab.speed*145/grab.step,-1.8,1.8):0;
    grab=null;choose(goal+momentum);
    setTimeout(()=>suppress=false,0);
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  more.hidden=false;grid.hidden=true;reel.hidden=false;
  more.addEventListener('click',()=>showGrid(grid.hidden));
  syncInfo();render();
  new IntersectionObserver(([e])=>{live=e.isIntersecting;prevTime=0;queue()},{rootMargin:'120px'}).observe(reel);
  window.summitGallery={setDepth(p){const next=reduced.matches?0:p;if(phase!==next){phase=next;queue()}}};
  reduced.addEventListener('change',queue);
})();

/* Native summaries handle focus, keyboard activation and no-script use.
   Keep an answer in layout during its exit so the adjacent rows glide. */
(() => {
  const nodes=[...document.querySelectorAll('.questions details')];
  document.querySelector('#find-birla').addEventListener('click',()=>{
    window.summitProgramme(document.querySelector('.event-list [data-site="gp"]'));
  });
  if(!Element.prototype.animate)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const rows=nodes.map(el=>{
    el.removeAttribute('name');
    return {el,button:el.querySelector('summary'),body:el.querySelector('p'),to:el.open};
  });
  const expand=document.querySelector('#open-faq');
  expand.hidden=false;
  function refresh(){
    const expanded=rows.every(row=>row.to);
    expand.textContent=expanded?'Collapse all':'Expand all';
  }
  expand.addEventListener('click',()=>{
    const open=!rows.every(row=>row.to);
    for(const row of rows)if(row.to!==open)change(row,open);
    refresh();
  });
  function change(row,to,instant=false){
    const {el,button,body}=row;
    if(!el.open&&!to&&!row.height){
      row.to=false;button.setAttribute('aria-expanded','false');return;
    }
    const from=el.getBoundingClientRect().height;
    const alpha=el.open?parseFloat(getComputedStyle(body).opacity):0;
    row.height?.cancel();row.fade?.cancel();
    row.to=to;
    el.classList.toggle('answer',to);
    body.inert=!to;
    button.setAttribute('aria-expanded',String(to));
    const finish=()=>{
      el.open=to;
      el.classList.remove('unfold');
      row.height=row.fade=null;
      window.dispatchEvent(new Event('summit:layout'));
    };
    if(reduce.matches||instant)return finish();
    el.open=true;
    const open=el.getBoundingClientRect().height;
    const closed=open-body.offsetHeight;
    const end=to?open:closed;
    if(Math.abs(from-end)<.5)return finish();
    el.classList.add('unfold');
    const duration=(to?465:365)*Math.sqrt(Math.min(1,Math.abs(from-end)/Math.max(1,open-closed)));
    const timing={duration,fill:'both',easing:'cubic-bezier(.22,.73,.18,1)'};
    row.height=el.animate([{height:from+'px'},{height:end+'px'}],timing);
    row.fade=body.animate([alpha,+to].map(a=>({
      opacity:a,transform:'translate3d(0,'+((a-1)*14)+'px,0)'
    })),{duration:to?duration:duration*.67,fill:'both',easing:'cubic-bezier(.2,.6,.2,1)'});
    const run=row.height;
    run.onfinish=()=>{
      if(row.height!==run)return;
      row.fade.cancel();run.cancel();finish();
    };
  }
  rows.forEach(r=>{
    change(r,r.to,true);
    r.button.addEventListener('click',e=>{
      e.preventDefault();
      if(!r.to&&rows.filter(item=>item.to).length<2){
        for(const other of rows)if(other!==r&&other.to)change(other,false);
      }
      change(r,!r.to);
      refresh();
    });
  });
  let vw=innerWidth;
  window.addEventListener('resize',()=>{
    if(innerWidth===vw)return;
    vw=innerWidth;
    rows.forEach(r=>{if(r.height)change(r,r.to,true)});
  });
})();
