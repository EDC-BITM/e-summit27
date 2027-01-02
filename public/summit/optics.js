export function initOptics(session) {
/* The foreground has its own focal plane. Large, out-of-focus points are
   drawn from small, precomputed textures rather than a full-screen blur. */
'use strict';
// One small read of the supplied mark feeds the opening particles. Store targets
// in logo space so the pointer, viewport and camera can move independently.
const edcSamples=(async()=>{
  const image=document.querySelector('.brand img'),n=112;
  let rgba;
  try{
    if(image.decode)await image.decode();
    else if(!image.complete)await new Promise(resolve=>session.listen(image, 'load',resolve,{once:true}));
    const sample=document.createElement('canvas');
    sample.width=sample.height=n;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,n,n);
    rgba=ctx.getImageData(0,0,n,n).data;
  }catch{/* File viewers can disable pixel reads. The real mark remains a DOM image. */}
  const dots=[];
  for(let i=0;i<6800;i++){
    const x=(i*.75487766624669+.5)%1,y=(i*.56984029099805+.5)%1;
    const k=4*(Math.floor(y*n)*n+Math.floor(x*n));
    if(rgba?rgba[k+3]<104:(x-.5)**2+(y-.5)**2>.216)continue;
    const light=rgba?(rgba[k]*.37+rgba[k+1]*.4+rgba[k+2]*.23)/255:.56;
    const red=rgba?rgba[k]-rgba[k+1]>99:i%2===0;
    dots.push(x-.5,y-.5,light,red?1:0);
  }
  return new Float32Array(dots);
})();

function opticsPainter(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx)return {resize(){},draw(){}};
  const {sin,cos,PI,min,max,exp,sqrt}=Math;
  const tau=PI*2;
  let seed=720229;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const smooth=(a,b,v)=>{const x=min(1,max(0,(v-a)/(b-a)));return x*x*(3-2*x)};
  const rgb=['255,223,227','255,48,122','240,245,255'];
  function sprite(color,stops){
    const el=typeof OffscreenCanvas==='function'?new OffscreenCanvas(128,128):document.createElement('canvas');
    el.width=el.height=128;
    const g=el.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
    for(const [r,a] of stops)grad.addColorStop(r,'rgba('+color+','+a+')');
    g.fillStyle=grad;
    g.fillRect(0,0,128,128);
    return el;
  }
  const glow=rgb.map(c=>sprite(c,[[0,1],[.06,.93],[.15,.55],[.33,.19],[.62,.046],[1,0]]));
  const lens=rgb.map(c=>sprite(c,[[0,.1],[.25,.14],[.43,.31],[.54,.72],[.61,.92],[.69,.44],[.8,.1],[1,0]]));
  const fog=rgb.map(c=>sprite(c,[[0,1],[.21,.68],[.43,.29],[.77,.04],[1,0]]));
  function stamp(img,x,y,r,alpha,squash=1){
    if(alpha<.002)return;
    ctx.globalAlpha=min(1,alpha);
    ctx.drawImage(img,x-r,y-r*squash,r*2,r*2*squash);
  }

  let w=0,h=0,span,unit,small;
  function resize(width,height,ratio){
    if(width===w && height===h)return;
    w=width;h=height;
    span=sqrt(w*w+h*h)*.5;
    unit=min(w,h);
    small=w<600;
    const dpr=min(ratio,1.65,sqrt(1480000/w/h));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.globalCompositeOperation='lighter';
  }

  // The globe holds sharp, then the particles leave along its curved surface.
  let mark=[];
  function signature(data){
    mark=[];
    let j=192997;
    const noise=()=>((j=(Math.imul(j,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<data.length;i+=4){
      const x=data[i],y=data[i+1],light=data[i+2],pink=data[i+3];
      const z=sqrt(max(0,.25-x*x-y*y)),a=Math.atan2(y,x)+(noise()-.5)*1.16;
      const r=noise(),u=noise();
      mark.push({x,y,z,pink,rx:cos(a),ry:sin(a),
        reach:.09+r*r*1.27,offset:noise()*.19-.13*x+.22*z,
        power:(.22+light*.91)*(.61+.39*u),size:.43+.56*u});
    }
  }
  function emblem(t,cx,cy){
    const size=max(77,min(122,unit*.139)),takeoff=smooth(.65,1.74,t);
    const open=smooth(-.05,.32,t),fade=1-smooth(.69,1.38,t);
    const zoom=.89+.11*open+.035*smooth(.2,.94,t)+.49*takeoff;
    stamp(fog[1],cx,cy,size*(1.84+takeoff*5),.34*fade);
    stamp(fog[2],cx,cy,size*.83,.2*fade);
    const dissolve=smooth(.53,.96,t);
    const shimmer=.46*(1-open)+.04+.97*dissolve;
    if(!mark.length)return;
    let tint=-1;
    for(let i=0;i<mark.length;i++){
      const p=mark[i],d=smooth(.52+p.offset,1.64+p.offset,t);
      const alpha=(1-smooth(.12,.96,d))*shimmer;
      if(alpha<.003)continue;
      if(p.pink!==tint){tint=p.pink;ctx.fillStyle=tint?'#ff1e6d':'#ffe0e6'}
      const spread=span*d*d*p.reach+size*((1-open)*.43+d*.54)*p.z;
      const turn=d*(.43+p.z*1.33)+.38*(1-open);
      const c=cos(turn),s=sin(turn),dx=p.rx*c-p.ry*s,dy=p.ry*c+p.rx*s;
      const x=cx+size*p.x*zoom+dx*spread;
      const y=cy+size*p.y*zoom+dy*spread;
      if(x<-30||x>w+30||y<-30||y>h+30)continue;
      const px=p.size*size*.0145;
      ctx.globalAlpha=min(1,alpha*p.power*(1-.63*d));
      ctx.fillRect(x,y,px,px);
      if(i%81===0)stamp(glow[tint?1:2],x,y,4+d*23,alpha*.67);
    }
  }
  const dust=Array.from({length:1400},(_,i)=>{
    const angle=rand()*tau;
    return {a:angle,l:rand(),z:rand(),x:rand(),y:rand(),q:rand(),
      tint:i%3===0?1:i%5===0?2:0,v:rand()*2-1};
  });
  // The camera passes a knot of dust, racks focus, then slows to a drift.
  function flight(t,cx,cy){
    const approach=smooth(.16,2.75,t);
    const drive=smooth(.56,2.36,t);
    const rush=sin(drive*PI);
    const fade=1-smooth(1.55,3.04,t);
    const r0=unit*(.118+.033*approach);
    stamp(fog[1],cx,cy,r0*(2.4+drive*6),fade*(.13+.11*rush),.7);
    stamp(glow[0],cx,cy,r0*(1.6+drive*7),.49*rush*fade,.21);
    stamp(fog[1],cx,cy,r0*(1.7+drive*8),.24*rush*fade,.09);
    for(let i=0,end=small?880:1400;i<end;i++){
      const p=dust[i],depth=1.095-p.z*.79;
      const z=depth-drive*.92;
      if(z<.023)continue;
      const mag=1/z;
      const spiral=(1-p.l)*.9+approach*.65-.6;
      const angle=p.a+spiral+.095*p.v*t;
      const speed=rush*(.18+.82*p.z);
      const r=(r0*(.34+p.l*p.l*1.5)+drive*span*(.025+.32*p.l))*mag;
      const ca=cos(angle),dx=ca*r,dy=(sin(angle)*.69+ca*-.18)*r;
      const x=cx+dx,y=cy+dy;
      if(x< -60||x>w+60||y< -60||y>h+60)continue;
      const alpha=fade*(.12+.8*p.q)*(.46+.54*speed)*smooth(.25,.67,r/r0);
      const width=min(3,(.33+p.q*.67)*(.68+mag*.21));
      if(speed>.054 && i%3===0){
        const trail=.01*speed*min(13,mag*2);
        ctx.globalAlpha=alpha*.55;
        ctx.lineWidth=width*.73;
        ctx.strokeStyle=p.tint===1?'#ff4886':'#ffedfb';
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dx*trail,y-dy*trail);ctx.stroke();
      }else{
        ctx.globalAlpha=alpha;
        ctx.fillStyle=p.tint===1?'#ff4c85':'#fff0fb';
        ctx.fillRect(x,y,width,width);
      }
      if(i%23===0)stamp(glow[p.tint],x,y,4+mag*1.8,alpha*.88);
    }
    // Wide soft rings that cross the edges of the frame on the way in.
    for(let i=0;i<19;i++){
      const p=dust[41+i],a=p.a+t*.032;
      const close=smooth(.36+i*.064,2.14+i*.062,t);
      const r=unit*(.25+p.l*.39+close*1.17);
      const x=cx+cos(a)*r,y=cy+sin(a)*r;
      const size=(.008+.15*close**2)*unit*(.2+p.q);
      const weight=(.05+p.q*.21)*sin(close*PI);
      stamp(i%3===0?lens[p.tint]:fog[p.tint],x,y,size,weight);
    }
  }
  function draw(t,clock,x,y,mix,scroll,focus,mouseX,mouseY){
    ctx.clearRect(0,0,w,h);
    const cx=w*(.5+x*.014),cy=h*(.488+y*.014);
    if(t<3.08)flight(t,cx,cy);
    if(t<2.08)emblem(t,cx,cy);
    const glide=smooth(.16,3.28,t);
    const ambient=(1-mix*.6)*(1-scroll*.72);
    for(let i=0,end=small?152:322;i<end;i++){
      const p=dust[i],z=p.z,layer=z*z;
      const q=(p.x+1.4+sin(p.a+clock*.14)*.034+x*.031*p.v)%1-.5;
      const s=(p.y+1.4+cos(p.a+clock*.15)*.029+y*.027*p.v)%1-.5;
      const travel=.58+.42*glide+layer*.67*glide+scroll*.5;
      const xx=w*(.5+q*travel),yy=h*(.5+s*travel);
      if(xx<-45||yy<-45||xx>w+45||yy>h+45)continue;
      const a=(.08+p.q*.46)*(.65+.33*sin(p.a+clock*(.46+z)))*ambient;
      if(z>.935){
        const size=unit*(.005+.05*((z-.935)/.065)**2);
        stamp(i%2?fog[p.tint]:lens[p.tint],xx,yy,size,a*.16);
      }else{
        const size=(.46+1.22*layer)*(small?.8:1);
        ctx.globalAlpha=a;
        ctx.fillStyle=p.tint===1?'#ff458a':'#ffdbed';
        ctx.fillRect(xx,yy,size,size);
        if(p.q>.8)stamp(glow[p.tint],xx,yy,3+layer*5,a*.44);
      }
    }
    // A dim, defocused lens flare responds to the pointer's velocity.
    if(focus>.01){
      const r=unit*(.113+.063*focus);
      const px=w*(.5+.5*mouseX),py=h*(.5+.5*mouseY);
      stamp(lens[0],px,py,r,focus*.029*ambient);
      stamp(fog[1],px,py,r*1.8,focus*.093*ambient);
      stamp(fog[2],w*.5-mouseX*w*.24,h*.5-mouseY*h*.24,r*.6,focus*.052*ambient);
    }
    ctx.globalAlpha=1;
  }
  return {resize,draw,signature};
}

// Keep the foreground particles and the image reveal on independent clocks.
// A busy painter never accumulates a queue of stale pointer positions.
function createOptics(canvas){
  let worker,local,url,linked=false,painting=false,latest,size,submitted;
  let targets;
  function release(){if(url)URL.revokeObjectURL(url);url=null}
  function fallback(){
    if(local)return;
    worker?.terminate();worker=null;release();
    if(linked){
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);canvas=replacement;
    }
    local=opticsPainter(canvas);
    if(targets)local.signature(targets);
    canvas.dataset.renderer='local';
    if(size)local.resize(...size);
    if(latest||submitted)local.draw(...(latest||submitted));
  }
  function flush(){
    if(!worker||!latest||painting||!size)return;
    painting=true;submitted=latest;latest=null;
    worker.postMessage({size,pose:submitted});
  }
  if(!canvas.transferControlToOffscreen||!window.Worker||!window.OffscreenCanvas)fallback();
  else try{
    const code=opticsPainter.toString()+'\n'+
      'let view;self.onmessage=({data:d})=>{if(d.canvas){view=opticsPainter(d.canvas);self.postMessage("ready");return}'+
      'if(d.targets){view.signature(d.targets);return}view.resize(...d.size);view.draw(...d.pose);self.postMessage("done")}';
    url=session.objectURL(new Blob([code],{type:'text/javascript'}));
    worker=session.worker(url);
    worker.onmessage=({data})=>{
      if(data==='ready'){canvas.dataset.renderer='worker';release();return}
      painting=false;flush();
    };
    worker.onerror=fallback;worker.onmessageerror=fallback;
    const target=canvas.transferControlToOffscreen();linked=true;
    worker.postMessage({canvas:target},[target]);
  }catch{fallback()}
  edcSamples.then(samples=>{
    targets=samples;
    if(local)local.signature(samples);
    else worker.postMessage({targets:samples});
  });
  return {
    resize(w,h){size=[w,h,window.devicePixelRatio||1];if(local)local.resize(...size)},
    draw(...pose){if(local)local.draw(...pose);else{latest=pose;flush()}}
  };
}
Object.assign(session, { createOptics, edcSamples });
}
