export function initDissolve(session) {
const { requestAnimationFrame } = session;
/* Disintegrate the original transparent wordmark in place. Every fleck follows
   the same path in reverse, with its final brightness sampled from the concert hall it lands in. */
(()=>{
  const doc=document.documentElement,hero=document.querySelector('#hero');
  const logo=hero.querySelector('#summit > img'),mast=document.querySelector('.mast');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas');
  canvas.className='logo-grains';canvas.setAttribute('aria-hidden','true');
  hero.insertBefore(canvas,hero.querySelector('.hero-copy'));
  session.cleanup(()=>canvas.remove());
  const ctx=canvas.getContext('2d');
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const source=document.createElement('canvas'),g=source.getContext('2d',{willReadFrequently:true});
  const cells=document.createElement('canvas'),c=cells.getContext('2d',{willReadFrequently:true});
  const image=new Image();
  let w,h,ratio,origin,pixels,grain,frame,particles,seq=0,queued=0,prev=-1,ready=false;
  // Reading the logo's pixels takes a while: once, after the intro
  let held=true;
  (window.summitSettled?.()??Promise.resolve()).then(session.guard(()=>{held=false;measure()}));
  function measure(){
    if(held||!logo.naturalWidth||!ctx||reduce.matches)return;
    const box=hero.getBoundingClientRect(),r=logo.getBoundingClientRect();
    w=hero.clientWidth;h=hero.clientHeight;
    if(!w||!h||!r.width)return;
    ratio=Math.min(1.65,Math.max(1,devicePixelRatio),Math.sqrt(1900000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const sw=source.width=Math.max(1,Math.round(r.width*ratio));
    const sh=source.height=Math.max(1,Math.round(r.height*ratio));
    origin=[Math.round((r.left-box.left)*ratio),Math.round((r.top-box.top)*ratio)];
    g.drawImage(logo,0,0,sw,sh);
    pixels=g.getImageData(0,0,sw,sh);
    grain=new Float32Array(sw*sh);
    frame=ctx.createImageData(canvas.width,canvas.height);
    let seed=27138;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const solid=[];
    for(let i=0;i<grain.length;i++){
      const a=pixels.data[4*i+3];
      if(a<5)continue;
      const x=i%sw/sw,y=Math.floor(i/sw)/sh;
      grain[i]=.04+.28*(.61*rand()+.22*Math.abs(2*x-1)+.17*(.5+.5*Math.sin(x*17-y*4)));
      if(a>90)solid.push(i);
    }
    particles=[];
    const N=Math.min(40000,Math.max(13000,Math.round(w*h*.037)));
    for(let i=0;i<N&&solid.length;i++){
      const j=solid[Math.floor(rand()*solid.length)];
      particles.push({x:origin[0]+j%sw,y:origin[1]+Math.floor(j/sw),start:grain[j],
        light:pixels.data[4*j+1]/255,u:rand(),v:rand(),a:rand()*2-1,b:rand()*2-1,
        power:.32+rand()*.68,luma:.12});
    }
    ready=true;prev=-1;
    const url='/summit/assets/night/hall'+(w/h<.95?'-tall':'')+'.webp';
    if(image.getAttribute('src')!==url)image.src=url;
    else if(image.complete&&image.naturalWidth)sample();
    request();
  }
  function sample(){
    const iw=image.naturalWidth,ih=image.naturalHeight,W=cells.width=512,H=cells.height=Math.round(512*h/w);
    const zoom=Math.max(W/iw,H/ih);
    c.drawImage(image,(W-iw*zoom)/2,(H-ih*zoom)/2,iw*zoom,ih*zoom);
    const data=c.getImageData(0,0,W,H).data;
    let seed=90217;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const light=(u,v)=>{
      const j=4*(Math.floor(v*H)*W+Math.floor(u*W));
      return (data[j]*.31+data[j+1]*.57+data[j+2]*.12)/255;
    };
    for(const p of particles){
      // Most of the hall is dark, so let the grains gather where it is lit.
      let l=light(p.u,p.v);
      for(let n=0;n<4&&rand()>.12+l*2.2;n++){p.u=rand();p.v=rand();l=light(p.u,p.v)}
      p.luma=.015+1.85*l*l+.26*l;
    }
    prev=-1;request();
  }
  image.onload=session.guard(sample);
  function draw(p){
    const W=canvas.width,H=canvas.height,buf=frame.data;
    buf.fill(0);
    if(p<.34){
      const sw=source.width,src=pixels.data;
      for(let i=0;i<grain.length;i++){
        if(grain[i]<=p)continue;
        const x=origin[0]+i%sw,y=origin[1]+Math.floor(i/sw);
        if(x<0||x>=W||y<0||y>=H)continue;
        const j=4*(x+y*W),k=4*i;
        buf[j]=src[k];buf[j+1]=src[k+1];buf[j+2]=src[k+2];buf[j+3]=src[k+3];
      }
    }
    const spread=Math.min(H,W*1.3);
    for(const q of particles){
      if(p<q.start)continue;
      const a=ease((p-q.start)/(.76-q.start)),arc=spread*a*(1-a);
      const x=Math.floor(q.x+(q.u*W-q.x)*a+arc*(q.a*.83+q.b*.36));
      const y=Math.floor(q.y+(q.v*H-q.y)*a+arc*(q.b*1.14-q.a*.33));
      if(x<0||x>=W-1||y<0||y>=H-1)continue;
      const j=4*(x+y*W),tone=q.light*(1-ease(a*1.8));
      const strength=q.power*((1-a)*1.25+a*q.luma)*(1-ease((p-.78)/.38));
      buf[j]=255;buf[j+1]=43+210*tone;buf[j+2]=116+139*tone;buf[j+3]+=255*strength;
      if(q.power>.72){
        for(const k of [j+4,j+W*4]){buf[k]=255;buf[k+1]=buf[j+1];buf[k+2]=buf[j+2];buf[k+3]+=115*strength}
      }
    }
    ctx.putImageData(frame,0,0);
  }
  function render(){
    queued=0;
    const p=reduce.matches||!doc.classList.contains('depth')?0:Math.max(0,Math.min(2.3,scrollY/hero.clientHeight));
    if(p===prev)return;
    prev=p;
    const alpha=1-ease(p/.18),nav=Math.max(1-ease(p/.23),ease((p-1.12)/.4));
    hero.style.setProperty('--controls-alpha',alpha);
    mast.style.setProperty('--nav-alpha',nav);
    mast.classList.toggle('in-reveal',nav<.06);
    const active=ready&&p>.025&&p<1.16;
    canvas.hidden=!active;
    hero.classList.toggle('dissolving',p>.025&&ready);
    hero.classList.toggle('leaving',p>.002);
    if(active)draw(p);
  }
  function request(){if(!queued)queued=requestAnimationFrame(render)}
  session.listen(window, 'scroll',request,{passive:true});
  session.listen(window, 'resize',measure);
  session.listen(logo, 'load',measure);
  document.fonts.ready.then(session.guard(measure));
  session.listen(reduce, 'change',()=>{measure();request()});
  session.resize(measure).observe(hero);
  session.summitReady=true;
})();
}
