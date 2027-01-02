export function initField(session) {
const { createOptics, edcSamples, requestAnimationFrame, createSurface, setTimeout, clearTimeout } = session;
(() => {
  'use strict';
  const root=document.documentElement, stage=document.querySelector('#hero');
  const get=s=>document.querySelector(s);
  const tools=get('.hero-tools'),copy=get('.hero-copy'),skip=get('.skip-intro'),logo=get('.brand');
  const cta=get('.hero-cta'),title=get('#summit'),art=get('.summit-art');
  const hand=get('.reveal'),caption=get('.reveal-caption');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {max,min,abs,exp,sin}=Math;
  const sat=n=>min(1,max(0,n));
  const ease=n=>n*n*(3-2*n);
  const smooth=(a,b,v)=>ease(sat((v-a)/(b-a)));
  const optics=createOptics(get('#optics')),seal=get('.intro-seal');
  let w,h,dpr,visible=true,next=0,last=0,clock=1.2,scroll=0;
  let mx=0,my=0,x=0,y=0,cursorX=0,cursorY=0,focus=0,over=false;
  let target=0,progress=0,velocity=0;
  let lastPose=null;
  let opening=false,started=0,elapsed=5,away=0;
  const animations=[];
  session.cleanup(()=>animations.splice(0).forEach(animation=>animation.cancel()));
  let pauseUntil=0,still=false;
  function request(){
    if(visible&&!document.hidden&&!next)next=requestAnimationFrame(tick);
  }

  // A single frame can be in flight. If the background is expensive, the
  // next one always uses the latest position, never a queue of stale poses.
  let canvas=get('#field'),worker,local,busy=true,dirty=true,ready=false;
  const photo=new Image();
  photo.decoding='async';
  photo.alt='';
  let portraitKey='',ticket=0;
  function preparePortrait(){
    if(!w||!h||(!worker&&!local)||reduce.matches)return;
    const aspect=w/h,key=(aspect<.95?'t':'w')+Math.round(aspect*100);
    if(key===portraitKey)return;
    portraitKey=key;
    const job=++ticket,img=new Image();
    img.onload=async()=>{
      if(session.signal.aborted||job!==ticket)return;
      if(worker){
        try{
          const bitmap=await createImageBitmap(img);
          if(session.signal.aborted||job!==ticket||!worker){bitmap.close();return}
          worker.postMessage({speaker:bitmap,aspect},[bitmap]);
        }catch{useLocal()}
      }else local.speaker(img,aspect);
      dirty=true;request();
    };
    img.src='/summit/assets/night/hall'+(aspect<.95?'-tall':'')+'.webp';
  }
  function sample(){
    if(!photo.naturalWidth||!photo.complete)return;
    if(worker){
      const receiver=worker;
      createImageBitmap(photo).then(bitmap=>{
        if(receiver===worker)worker.postMessage({photo:bitmap},[bitmap]);
        else bitmap.close();
      }).catch(useLocal);
    }else if(local){
      local.sample(photo);
      dirty=true;request();
    }
  }
  function useLocal(){
    if(session.signal.aborted||local)return;
    if(worker){
      worker.terminate();worker=null;
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);canvas=replacement;
    }
    local=createSurface(canvas);portraitKey='';preparePortrait();
    busy=false;dirty=true;sample();request();
  }
  function startField(){
    if(!canvas.transferControlToOffscreen||!window.Worker||!window.createImageBitmap){
      useLocal();return;
    }
    try{
      worker=session.worker('/summit/surface.js',{type:'module'});
      worker.onerror=useLocal;
      worker.onmessage=({data})=>{
        if(data==='lost'){useLocal();return}
        if(data==='sampled')dirty=true;
        else busy=false;
        if(data==='painted')ready=true;
        if(dirty||!ready)request();
      };
      const screen=canvas.transferControlToOffscreen();
      worker.postMessage({canvas:screen},[screen]);
    }catch{useLocal()}
  }
  function renderField(mix){
    if(busy)return;
    const pose={w,h,dpr,gather:sat((scroll-.08)/.68),time:clock,x,y,mix,soft:1-smooth(1.58,2.40,elapsed)};
    dirty=false;
    if(worker){busy=true;worker.postMessage(pose)}
    else if(local){local.render(pose);ready=true}
  }

  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;
    dpr=window.devicePixelRatio||1;
    if(!w||!h)return;
    seal.style.setProperty('--diameter',max(77,min(122,min(w,h)*.139))+'px');
    optics.resize(w,h);preparePortrait();dirty=true;onScroll();request();
  }


  function play(el,frames,delay,duration,easing='linear'){
    const anim=el.animate(frames,{duration,delay,fill:'both',easing});
    anim.startTime=started;
    animations.push(anim);
  }
  // Sample a cubic Hermite path once. The browser interpolates these poses at
  // the display refresh rate without stopping at each change of direction.
  function path(keys,pose){
    const out=[];
    function slope(j,k){
      if(j===0||j===keys.length-1)return 0;
      const a=keys[j-1],b=keys[j],c=keys[j+1];
      if((c[k]-b[k])*(b[k]-a[k])<=0)return 0;
      return (c[k]-a[k])/(c[0]-a[0]);
    }
    for(let i=0;i<keys.length-1;i++){
      const a=keys[i],b=keys[i+1],span=b[0]-a[0];
      for(let j=0;j<6;j++){
        const t=j/6,u=1-t;
        const values=a.slice(1).map((v,k)=>v+(b[k+1]-v)*ease(t)+
          span*t*u*(u*slope(i,k+1)-t*slope(i+1,k+1)));
        out.push({offset:a[0]+span*t,...pose(...values)});
      }
    }
    out.push({offset:1,...pose(...keys[keys.length-1].slice(1))});
    return out;
  }
  function introduceType(){
    // Only slice the original transparent artwork for its entrance. The
    // settled logo is one intact, sharp image, including its strapline.
    const stops=[0,396,562,753,977,1181,1267,1442,1500,1664,2048];
    for(let i=1;i<stops.length;i++){
      const piece=document.createElement('span'),image=art.cloneNode(false);
      piece.setAttribute('aria-hidden','true');piece.className='glyph';
      const start=stops[i-1],width=stops[i]-start,ratio=2048/width;
      const u=(start+width*.5)/1024-1;
      piece.style.left=((start-191)/16.4)+'%';
      piece.style.width=(width/16.4)+'%';
      image.style.width=(100*ratio)+'%';
      image.style.left=(-start*100/width)+'%';
      piece.append(image);
      title.append(piece);
      const keys=path([
        [0,0,16,-u*24,3,-83,.36],
        [.22,.34,9,-u*14,10*u*u+4,-59,.58],
        [.52,.97,1.5,-u*1.5,3*u*u,-14,.97],
        [.73,1,0,u*.24,-.62,2,1.014],
        [1,1,0,0,0,0,1]
      ],(opacity,blur,dx,dy,rx,scale)=>({opacity,filter:'blur('+max(0,blur)+'px)',
        transform:'translate3d('+(dx*ratio)+'%,'+dy+'%,0) rotateX('+rx+'deg) rotateY('+(-u*rx*.58)+'deg) scale('+scale+')'}));
      play(piece,keys,1010+46*i,1410);
    }
    for(const [selector,delay,dy] of [['.hero-cta',2180,12],['.brand',2390,-6],['.header-ops',2620,-6],['.hero-tools',2690,9]]){
      play(get(selector),[
        {opacity:0,filter:'blur(8px)',translate:'0 '+dy+'px'},
        {opacity:1,filter:'blur(0px)',translate:'0 0'}
      ],delay,910,'cubic-bezier(.22,.68,.24,1)');
    }
    document.querySelectorAll('.summit-home .mast nav a').forEach((el,i)=>{
      play(el,[{opacity:0,translate:'0 -6px',filter:'blur(5px)'},{opacity:1,translate:'0 0',filter:'blur(0px)'}],2420+55*i,735,'cubic-bezier(.24,.72,.18,1)');
    });
  }
  // The intro's clock starts once the page's scripts have run, its artwork is decoded
  // and frames arrive on time. Otherwise its first moments are lost in one long frame.
  let waitingSince=0,lastWait=0,quick=0,decoded=false;
  Promise.allSettled([art.decode?.(),edcSamples]).then(()=>{decoded=true});
  function settled(now){
    if(!waitingSince)waitingSince=now;
    quick=lastWait&&now-lastWait<34?quick+1:0;
    lastWait=now;
    return session.summitReady&&decoded&&quick>2||now-waitingSince>1500;
  }
  function openScene(now){
    if(opening||reduce.matches||scrollY>2||!Element.prototype.animate)return;
    opening=true;started=now;elapsed=0;
    if(!target){progress=velocity=0}
    art.style.transform='';lastPose=null;
    root.classList.add('opening','locked');skip.hidden=false;

    play(skip,[{opacity:0},{opacity:.9,offset:.15},{opacity:.9,offset:.84},{opacity:0}],0,2600);
    play(get('.byline'),[
      {opacity:.12,filter:'blur(4px)',transform:'translateY(6px)'},
      {opacity:1,filter:'blur(0px)',transform:'translateY(0)',offset:.29},
      {opacity:1,filter:'blur(0px)',transform:'translateY(0)',offset:.62},
      {opacity:0,filter:'blur(6px)',transform:'translateY(12px) scale(1.14)'}
    ],0,1160);
    const camera=path([
      [0,0,.2,.15,-18],
      [.16,.56,.48,.41,-11],
      [.36,.94,.90,.85,-4],
      [.6,1,1.045,1.025,.78],
      [1,1,1,1,0]
    ],(opacity,sx,sy,angle)=>({opacity,transform:'scale('+sx+','+sy+') rotate('+angle+'deg)'}));
    play(get('.backdrop'),camera,810,2580,'cubic-bezier(.26,.39,.39,1)');
    introduceType();
    root.classList.remove('arriving');
    request();
  }
  function finish(){
    root.classList.remove('arriving');
    if(!opening)return;
    const focused=document.activeElement===skip;
    opening=false;elapsed=5;
    root.classList.remove('opening','locked');
    skip.hidden=true;
    title.querySelectorAll('.glyph').forEach(el=>el.remove());
    animations.splice(0).forEach(a=>a.cancel());
    if(focused)logo.focus({preventScroll:true});
    request();
  }
  function tick(now){
    next=0;
    if(!visible||document.hidden||away>=1.49)return;
    // Scroll motion comes from composited parallax. Reuse the last particle
    // frame while scrolling and continue its phase when the wheel settles.
    if(!root.classList.contains("gl")&&!opening&&ready&&progress===0&&!target&&(now<pauseUntil||away>.37)){
      last=0;
      if(away<=.37&&!still)still=setTimeout(()=>{still=false;request()},132);
      return;
    }
    if(root.classList.contains('arriving')){
      if(scrollY>2||reduce.matches)finish();
      else if(settled(now))openScene(now);
      else{
        if(dirty||!ready)renderField(0);
        request();return;
      }
    }
    if(opening){
      elapsed=(now-started)*.001;
      if(elapsed>2.50){
        skip.hidden=true;
        root.classList.remove('locked');
      }
      if(elapsed>=3.64)finish();
    }
    const motion=!reduce.matches;
    // Keep the pointer, reveal and title at display cadence. Once all
    // three are still only the slow ambient dust needs another sample.
    const drifting=!opening&&motion&&ready&&!dirty&&progress===target&&
      abs(x-mx)+abs(y-my)<.0008&&abs(focus-(over?.6:0))<.002;
    if(drifting&&last&&now-last<31){request();return}
    const previousTime=last||now-16;
    const dt=last?min(.085,max(.001,(now-last)/1000)):1/60;
    last=now;
    if(motion){
      clock+=dt;
      const damp=1-exp(-dt*5.8),quick=1-exp(-dt*11.5);
      cursorX+=(mx-cursorX)*quick;cursorY+=(my-cursorY)*quick;
      x+=(cursorX-x)*damp;y+=(cursorY-y)*damp;

      const speed=Math.hypot(mx-cursorX,my-cursorY);
      focus+=((over?min(1,.6+speed*2):0)-focus)*(1-exp(-dt*(over?6.8:3.85)));
      // Exact critically damped response. Reversing the reveal also preserves
      // its current velocity, even midway through the transition.
      const step=min(.65,max(.001,(now-previousTime)/1000));
      const k=8.5,delta=progress-target,c=velocity+k*delta,decay=exp(-k*step);
      progress=target+(delta+c*step)*decay;
      velocity=(velocity-k*c*step)*decay;
      if(abs(progress-target)<.0005&&abs(velocity)<.005){progress=target;velocity=0}
    }else{
      progress=target;x=y=cursorX=cursorY=focus=velocity=0;
    }
    const mix=sat(progress);
    if(dirty||!ready||(motion&&elapsed>.75))renderField(mix);

    if(!opening&&scroll<.55){
      const pose=motion?'rotateY('+(x*2.5).toFixed(3)+'deg) rotateX('+(-y*3).toFixed(3)+'deg) translate3d('+(x*5).toFixed(2)+'px,'+(y*4).toFixed(2)+'px,0)':'';
      if(pose!==lastPose){art.style.transform=pose;lastPose=pose}
    }
    if(opening&&elapsed<1.45){
      const rise=smooth(-.05,.32,elapsed),leaving=smooth(.65,1.74,elapsed);
      const size=.89+.11*rise+.035*smooth(.2,.94,elapsed)+.49*leaving;
      seal.style.opacity=(.08+.92*rise)*(1-smooth(.57,1.06,elapsed));
      seal.style.transform='translate3d('+w*x*.014+'px,'+h*y*.014+'px,0) scale('+size+')';
    }else if(seal.style.opacity!=='0')seal.style.opacity='0';
    if(scroll<.55)optics.draw(elapsed,clock,x,y,mix,0,focus*smooth(1.8,3.4,elapsed),cursorX,cursorY);
    if(motion)request();
  }

  function change(on){
    if(Boolean(target)===on)return;
    if(opening)finish();
    target=Number(on);
    stage.classList.toggle('show-campus',on);
    hand.setAttribute('aria-pressed',String(on));
    caption.textContent=on?'Back to summit':'Hold to reveal';
    stage.querySelector('.explore').inert=on;cta.inert=on;
    dirty=true;request();
  }
  let held=null,since=0,previous=false,fromControl=false,holdTimer;
  function down(e){
    if(e.button!==0||!e.isPrimary||e.target.closest('a, .skip-intro'))return;
    if(opening&&!hand.contains(e.target)){finish();return}
    fromControl=hand.contains(e.target);
    previous=Boolean(target);
    held=e.pointerId;since=e.timeStamp;
    if(fromControl)hand.setPointerCapture(held);
    if(previous)return;
    if(fromControl)change(true);
    else holdTimer=setTimeout(()=>change(true),170);
  }
  function up(e){
    if(held===null||held!==e.pointerId)return;
    clearTimeout(holdTimer);
    const tap=e.timeStamp-since<460;
    const keep=fromControl&&tap&&!previous&&e.type==='pointerup';
    if(keep)change(true);
    else change(false);
    held=null;
  }
  session.listen(stage, 'pointerdown',down);
  session.listen(stage, 'contextmenu',e=>{if(held!==null)e.preventDefault()});
  session.listen(window, 'pointerup',up);
  session.listen(window, 'pointercancel',up);
  session.listen(window, 'blur',()=>{if(held!==null){held=null;clearTimeout(holdTimer);change(false)}});
  session.listen(hand, 'click',e=>{if(e.detail===0)change(!target)});
  session.listen(skip, 'click',finish);
  session.listen(document, 'keydown',e=>{
    if(opening&&['Enter','Escape','Tab',' '].includes(e.key)){
      if(e.key!=='Tab')e.preventDefault();
      finish();return;
    }
    if(e.key==='Escape'&&target)change(false);
  });
  session.listen(logo, 'click',e=>{
    if(scrollY>2||reduce.matches||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
    if(opening){finish();return}
    if(target){change(false);return}
    requestAnimationFrame(now=>openScene(now));
  });
  session.listen(stage, 'pointermove',e=>{
    if(e.pointerType==='touch'||reduce.matches)return;
    over=true;mx=e.clientX/w*2-1;my=e.clientY/h*2-1;
  });
  session.listen(stage, 'pointerleave',()=>{over=false;mx=my=0});
  function onScroll(){
    if(scrollY>2&&(opening||root.classList.contains('arriving')))finish();
    const replay=scrollY<=2&&!reduce.matches;
    const description=replay?'EDC BIT Mesra, Entrepreneurship Development Cell, replay intro':'EDC BIT Mesra, Entrepreneurship Development Cell, home';
    if(logo.getAttribute('aria-label')!==description)logo.setAttribute('aria-label',description);
    const title=replay?'Replay intro':'Home';
    if(logo.title!==title)logo.title=title;
    if(!root.classList.contains('depth')){scroll=away=0;stage.inert=false}
    if(scrollY>h*.05){clearTimeout(holdTimer);if(target)change(false)}
    if(!root.classList.contains('depth')){
      away=0;
      cta.style.opacity=stage.style.opacity=tools.style.opacity=tools.style.transform=copy.style.filter='';
      copy.style.transform='translateY(-.35svh)';copy.style.opacity='1';
    }
  }
  const opticsLayer=()=>get('#optics');
  const backdrop=get('.backdrop');
  function exitScene({offset,compositor}){
    if(!h)return;
    const p=min(1.55,max(0,offset/h));
    if(p===away&&root.classList.contains('depth'))return;
    if(abs(p-away)>.0001)pauseUntil=performance.now()+105;
    scroll=away=p;dirty=true;
    if(!compositor){
      const on=root.classList.contains('depth');
      copy.style.transform='';
      copy.style.opacity='';
      cta.style.opacity=on?1-smooth(.09,.25,p):'';
      tools.style.opacity=on?1-smooth(0,.22,p):'';
      opticsLayer().style.opacity=on?1-smooth(0,.54,p):'';
      stage.style.opacity=on?1-smooth(.35,1,p):'';
      backdrop.style.transform=on?'translate3d('+(-p*15)+'vw,'+(-p*19)+'svh,0)':'';
    }
    const inert=p>.4;
    if(stage.inert!==inert)stage.inert=inert;
    if(p<1.5)request();
  }
  session.listen(window, 'summit:scroll',event=>exitScene(event.detail));
  session.listen(window, 'scroll',onScroll,{passive:true});
  session.intersection(([v])=>{visible=v.isIntersecting;last=0;if(visible)request()}).observe(stage);
  session.listen(reduce, 'change',()=>{
    finish();onScroll();dirty=true;request();
  });
  session.listen(document, 'visibilitychange',()=>{last=0;request()});
  session.resize(resize).observe(stage);
  resize();
  startField();preparePortrait();
  photo.onload=session.guard(sample);
  photo.src='/summit/assets/panorama.jpg';
})();
}
