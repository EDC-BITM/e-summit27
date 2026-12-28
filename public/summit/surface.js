/* Flowing dust and the campus. Render on a worker where available so that
   the foreground, scroll and pointer never have to wait for a full frame. */
'use strict';
function createSurface(canvas){
  const inWorker=typeof document==='undefined';
  const gl=inWorker && canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
  const ctx=gl?null:canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  if(gl)canvas.addEventListener('webglcontextlost',()=>self.postMessage('lost'));
  const layer=()=>typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
  const TAU = Math.PI * 2;
  const {sin, cos, abs, min, max, sqrt, floor} = Math;
  let seed = 728339;
  function rand(){
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed / 4294967296;
  }
  function normal(){return (rand()+rand()+rand()+rand()-2)*1.73}
  const lerp = (a,b,w)=>a+(b-a)*w;
  const sat = n => min(1,max(0,n));
  const ease = n=>n*n*(3-2*n);

  // A lattice on a flowing surface. Sample between the knots to give every
  // mote a stable position while the shape and perspective change.
  const U=276, V=42, stride=U+1, nodes=stride*(V+1);
  const X=new Float32Array(nodes),Y=new Float32Array(nodes),I=new Float32Array(nodes);
  const tu=new Float32Array(U+1),tv=new Float32Array(V+1);
  for(let i=0;i<=U;i++) tu[i]=i*TAU/U;
  for(let i=0;i<=V;i++) tv[i]=i/V*2-1;
  const capacity=155000;
  const make=()=>new Float32Array(capacity);
  const idx=new Uint32Array(capacity),du=make(),dv=make(),sx=make(),sy=make(),shade=make(),ink=make(),depth=make(),hot=make();
  const tx=make(),ty=make(),ti=make();
  let W,H,scale,frame,pixels,count,portrait,screenRatio;
  let yaw=0,pitch=0,rate=1,costMean=12,frames=0;
  for(let i=0;i<capacity;i++){
    const a=rand()*U, b=rand()*V;
    idx[i]=floor(a)+floor(b)*stride;
    du[i]=a%1;dv[i]=b%1;
    const diffuse=rand();
    const jitter=.00088+.006*diffuse**3+.045*diffuse**12+.2*diffuse**44;
    sx[i]=normal()*jitter;
    sy[i]=normal()*jitter;
    shade[i]=(.1+rand()**3*1.85)*(1-.36*diffuse)+.052;
    if(rand()>.986) shade[i]*=3.7;
    ink[i]=rand()**6;
    depth[i]=rand()*2-1;
    hot[i]=rand();
  }
  // Turn the panoramic campus photograph into a second, luminous surface.
  let sampled=false;
  const gpu=gl && pointRenderer(gl,{U,V,capacity,idx,du,dv,sx,sy,shade,ink,depth,hot,X,Y,I,tx,ty,ti});
  // Map each grain to a fixed spot on the first auditorium projection.
  let points=null,formation=0;
  function speaker(image,aspect){
    const c=layer(),w=c.width=512,h=c.height=Math.round(512/aspect);
    const g=c.getContext('2d',{willReadFrequently:true});
    const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
    const zoom=max(w/iw,h/ih)/.985;
    const shift=min((iw*zoom-w)*.49,iw*zoom*(aspect<.95?.37:.25));
    g.drawImage(image,(w-iw*zoom)/2-shift,(h-ih*zoom)/2,iw*zoom,ih*zoom);
    const rgba=g.getImageData(0,0,w,h).data;
    points=new Float32Array(capacity*3);
    for(let i=0;i<capacity;i++){
      const u=(.5+i*.75487766625+depth[i]*.001)%1,v=(.5+i*.56984029099+hot[i]*.002)%1;
      const j=(floor(v*h)*w+floor(u*w))*4;
      const l=(rgba[j]*.31+rgba[j+1]*.57+rgba[j+2]*.12)/255;
      points[i*3]=u;points[i*3+1]=v;
      points[i*3+2]=.015+1.85*l*l+.26*l;
    }
    if (gpu) gpu.speaker(points);
  }
  function sample(photo){
    const c=layer();
    c.width=photo.naturalWidth||photo.width;c.height=photo.naturalHeight||photo.height;
    const g=c.getContext('2d',{willReadFrequently:true});
    // Architectural silhouette traced in coordinates of the source plate.
    // The bitmap supplies light values only. No photo is painted on the hero.
    const outline=[[0,270],[45,270],[45,260],[39,260],[58,247],[63,232],[67,246],[83,260],[77,260],[77,271],[308,271],[308,254],[424,254],[424,238],[456,238],[457,116],[459,87],[485,87],[482,60],[498,59],[512,40],[516,22],[519,40],[535,59],[550,60],[546,87],[571,88],[573,238],[606,239],[606,256],[720,257],[720,274],[945,275],[945,265],[940,265],[957,254],[960,242],[965,255],[976,265],[973,265],[973,276],[1024,277],[1024,349],[962,366],[962,379],[682,438],[680,417],[630,412],[586,418],[586,451],[568,458],[541,463],[513,464],[481,462],[447,454],[447,430],[418,417],[345,421],[345,431],[59,369],[59,358],[0,344]];
    const w=c.width,h=c.height;
    g.save();g.scale(w/1024,h/576);g.beginPath();
    for(const p of outline)g.lineTo(...p);
    g.closePath();g.clip();g.drawImage(photo,0,0,1024,576);g.restore();
    const im=g.getImageData(0,0,w,h).data;
    // A cumulative distribution gives almost all points to masonry,
    // with extra weight on windows, cornices and the slender clock tower.
    const distribution=new Float32Array(w*h),shine=new Float32Array(w*h);
    let mass=0;
    for(let n=0;n<w*h;n++){
      const k=n*4;
      if(im[k+3]>96){
        const l=(im[k]*.51+im[k+1]*.37+im[k+2]*.12)/255;
        const e=min(1,(abs(im[k]-im[k-4])+abs(im[k]-im[k+4])+abs(im[k]-im[k-w*4])+abs(im[k]-im[k+w*4]))*.0071);
        const line=e||0;
        shine[n]=(.022+l*l*.278+line*.5)*(.94+.06*rand());
        mass+=.21+.32*l+line*1.69;
      }
      distribution[n]=mass;
    }
    for(let i=0;i<capacity;i++){
      const a=rand()*mass;
      let lo=0,hi=distribution.length-1;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(distribution[mid]>a)hi=mid;else lo=mid+1;
      }
      tx[i]=(lo%w+rand())/w-.5;
      ty[i]=(floor(lo/w)+rand())/h-.5;
      ti[i]=shine[lo]*(.67+.55*rand());
    }
    if(gpu)gpu.sample();
    sampled=true;
  }
  function resize(w,h,pixelRatio){
    portrait=w/h<.89;
    screenRatio=w/h;
    const dpr=min(max(gpu?1.16:1.095,pixelRatio||1),gpu?2:1.6,sqrt((gpu?2450000:1260000)/(w*h)));
    const nextW=Math.max(1,Math.round(w*dpr)),nextH=Math.max(1,Math.round(h*dpr));
    if(nextW===W&&nextH===H)return;
    W=canvas.width=nextW;H=canvas.height=nextH;
    if(!gpu){
      frame=ctx.createImageData(W,H);
      pixels=frame.data;
    }
    scale=min(H,W*1.3);
    count=gpu?floor(min(capacity,max(78000,w*h*.149))):floor(min(98000,max(38000,w*h*.079)));
  }
  function surface(t,soft){
    const py=pitch*.033, px=yaw*.038;
    const aTime=t*.22, bTime=t*.29;
    for(let i=0;i<=U;i++){
      const a=tu[i],ca=cos(a),sa=sin(a);
      const dx=cos(a*2+.51+aTime),dy=sin(3*a-1.2-bTime);
      const warp=.029*sin(3*a-.25+aTime)+.014*sin(5*a+t*.25);
      const z=.54*sin(2*a+.4-t*.15)+.28*cos(3*a+t*.09);
      const cx=(.423+warp)*ca+.012*dy;
      const cy=(.282+warp)*sa-.132*ca+.03*dx;
      const twist=2*a-.65+.33*sin(3*a+.4)+aTime;
      const off=.75*sin(3*a-.3+aTime)+sin(a*2-bTime);
      const narrow=.81+.27*cos(2*a+aTime-.4);
      const brightness=.88+.26*sin(2*a+1.23)+.13*dy;
      for(let j=0;j<=V;j++){
        const v=tv[j];
        const k=i+j*stride;
        const r=twist+v*2.85+sin(v*4+off)*.52;
        const ripple=.008*sin(v*10+5*a+t*.6)+.004*sin(v*16-4*a-t*.24);
        const s=cos(r), f=sin(r);
        const radial=(.102*s+.073*v+ripple)*narrow;
        const deep=(.88*f+z+.24*v);
        let xx=cx+(ca+.22*sa)*radial+sa*.041*f+px*deep;
        let yy=cy+(sa-.33*ca)*radial-.049*ca*f+.014*deep+py*deep;
        if(portrait){
          xx*=1.08;
          yy=yy*.91+.077*ca;
        }else if(screenRatio>1.95){
          yy*=1.08;
        }
        const p=1+(.039+.09*soft)*deep;
        let px0=xx*p*(1-soft*.19)+.5,py0=yy*p*(1-soft*.43)+.5;
        let light=brightness*(.88+.31*f+.17*z)*(.3+.7*sqrt(max(0,1-v*v)));
        X[k]=px0;Y[k]=py0;I[k]=light;
      }
    }
  }
  function paint(t,m,soft){
    const amount=floor(count*rate);
    const gain=1/rate**.66;
    surface(t,soft);
    const photoW=min(max(W*1.01,H*1.295),H*1.95);
    const photoH=photoW*.5625;
    const camX=W*.5,camY=H*.461+photoH*.087;
    const pulse=sin(m*Math.PI);
    const energy=.98+.08*sin(t*1.5);
    const fog=(1-m)*(1-formation);
    const strength=1.66*gain*energy*Math.pow(W*H/(count*9),.68)*(1+m*(portrait?.45:-.136));
    const blur=1+soft*2.5;
    const wobble=sin(t*.2)*.005;
    if(gpu){
      gpu.render(amount,W,H,yaw,pitch,scale,sampled?m:0,strength,fog,photoW,photoH,camX,camY,blur,wobble,pulse,soft,formation);
      return;
    }
    new Uint32Array(frame.data.buffer).fill(0xff070506);
    const mouseParallax=scale*.024;
    const limX = W-2,limY=H-2;
    // A subpixel additive splat keeps very fine points sharp without flicker.
    for(let i=0;i<amount;i++){
      const k=idx[i],n=k+stride,u=du[i],v=dv[i],d=depth[i];
      const lx=X[k]+(X[k+1]-X[k])*u;
      const ly=Y[k]+(Y[k+1]-Y[k])*u;
      const jx=lx+(X[n]+(X[n+1]-X[n])*u-lx)*v;
      const jy=ly+(Y[n]+(Y[n+1]-Y[n])*u-ly)*v;
      const local=I[k];
      let x=jx*W+(sx[i]*blur+wobble*d+yaw*.013*d)*scale;
      let y=jy*H+(sy[i]*blur+pitch*.013*d)*scale;
      let heat=shade[i]*local;
      if(m>0 && i%14!==0 && sampled){
        const step=ease(sat(m*1.31-hot[i]*.31));
        const camera=mouseParallax*(d*.038+ty[i]);
        x+=(tx[i]*photoW+camX+camera*yaw-x)*step;
        y+=(ty[i]*photoH+camY+camera*pitch-y)*step;
        x+=pulse*d*scale*.13;
        y+=pulse*(hot[i]-.5)*scale*.35;
        heat=lerp(heat,ti[i]*(1.04+.7*shade[i]),step);
      }
      if(formation>0){
        const a=ease(sat(formation*1.25-hot[i]*.25)),arc=scale*a*(1-a)*.56;
        x+=a*(points[3*i]*W-x)+arc*d;
        y+=a*(points[3*i+1]*H-y)+arc*(hot[i]-.5);
        heat=lerp(heat,points[3*i+2]*(1+.35*ink[i]),a);
      }
      if(x<0||x>=limX||y<0||y>=limY)continue;
      const xi=x|0,yi=y|0;
      const fracX=x-xi,fracY=y-yi;
      let mag=heat*strength;
      // Protect the centre and feather just the very top and bottom edges.
      const ex=(x/W-.5),ey=y/H-.5;
      const cover=ex*ex*5.7+ey*ey*26;
      if(cover<1)mag*=1-(1-cover)*.8*fog;
      if(abs(ey)>.37)mag*=max(.05,1-(abs(ey)-.37)*7);
      if(soft>0)mag*=1-soft*ease(sat((max(abs(ex),abs(ey))-.34)*6.25));
      const light=ink[i], highlight=hot[i]>.975 ? .62 : 0;
      const rr=mag*207,gg=mag*(26+light*68+highlight*150+m*65),bb=mag*(78+light*89+highlight*83+m*39);
      let ptr=(yi*W+xi)<<2;
      let q=(1-fracX)*(1-fracY);
      pixels[ptr]+=rr*q;pixels[ptr+1]+=gg*q;pixels[ptr+2]+=bb*q;
      ptr+=4;q=fracX*(1-fracY);
      pixels[ptr]+=rr*q;pixels[ptr+1]+=gg*q;pixels[ptr+2]+=bb*q;
      ptr+=(W-1)*4;q=(1-fracX)*fracY;
      pixels[ptr]+=rr*q;pixels[ptr+1]+=gg*q;pixels[ptr+2]+=bb*q;
      ptr+=4;q=fracX*fracY;
      pixels[ptr]+=rr*q;pixels[ptr+1]+=gg*q;pixels[ptr+2]+=bb*q;
    }
    ctx.putImageData(frame,0,0);
  }
  function render({w,h,dpr,time,x,y,mix,soft,gather=0}){
    formation=points?gather:0;
    resize(w,h,dpr);
    yaw=x;pitch=y;
    const start=performance.now();
    paint(time,mix,soft);
    // Adapt the point budget smoothly, never gate frames on a fixed timer.
    const cost=performance.now()-start;
    costMean+=(min(80,cost)-costMean)*.11;
    if(++frames>6){
      if(costMean>11)rate=max(.44,rate-.023);
      else if(costMean<9)rate=min(1,rate+.003);
    }
  }
  return {sample,speaker,render};
}

/* Vertex data is static. Only the small, deforming surface lattice changes
   each frame. This keeps the full particle count on high-refresh displays. */
function pointRenderer(gl,data){
  const {U,V,capacity,idx,du,dv,sx,sy,shade,ink,depth,hot,X,Y,I,tx,ty,ti}=data;
  const vert=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 seed;
    layout(location=1) in vec4 tint;
    layout(location=2) in vec3 campus;
    layout(location=3) in vec3 portraitPoint;
    uniform float gather;
    uniform highp sampler2D surfaceMap;
    uniform vec4 camera;
    uniform vec4 optics;
    uniform vec4 photo;
    uniform vec4 motion;
    out vec3 emission;
    out vec2 center;
    out float diffusion;
    void main(){
      vec2 res=camera.xy;
      vec2 tilt=camera.zw;
      float unit=optics.x;
      float amount=optics.y;
      float exposure=optics.z;
      float front=motion.w;
      float d=tint.z;
      ivec2 k=ivec2(seed.xy);
      vec2 uv=fract(seed.xy);
      vec3 a=texelFetch(surfaceMap,k,0).xyz;
      vec3 b=texelFetch(surfaceMap,k+ivec2(1,0),0).xyz;
      vec3 c=texelFetch(surfaceMap,k+ivec2(0,1),0).xyz;
      vec3 e=texelFetch(surfaceMap,k+ivec2(1,1),0).xyz;
      vec3 p=mix(mix(a,b,uv.x),mix(c,e,uv.x),uv.y);
      vec2 pos=p.xy*res+unit*(seed.zw*motion.x+(vec2(motion.y,0.)+tilt*.013)*d);
      float intensity=tint.x*p.z;
      if(amount>0.0 && gl_VertexID%14!=0){
        float s=smoothstep(0.,1.,amount*1.31-tint.w*.31);
        vec2 dest=campus.xy*photo.xy+photo.zw+unit*.024*(d*.038+campus.y)*tilt;
        pos=mix(pos,dest,s)+motion.z*unit*vec2(d*.13,(tint.w-.5)*.35);
        intensity=mix(intensity,campus.z*(1.04+.7*tint.x),s);
      }
      float settle=smoothstep(0.,1.,gather*1.25-tint.w*.25);
      pos=mix(pos,portraitPoint.xy*res,settle)+unit*settle*(1.-settle)*.56*vec2(d,tint.w-.5);
      intensity=mix(intensity,portraitPoint.z*(1.+.35*tint.y),settle);
      vec2 v=abs(pos/res-.5);
      float cover=min(1.,dot(v*v,vec2(5.7,26.)));
      float power=intensity*exposure*(1.-(1.-cover)*.8*optics.w);
      power*=clamp(1.-(v.y-.37)*7.,.05,1.);
      power*=mix(1.,1.-smoothstep(.34,.5,max(v.x,v.y)),front);
      float sparkle=step(.975,tint.w)*.62;
      vec3 rgb=vec3(207.,26.,78.)+tint.y*vec3(0.,68.,89.)
              +sparkle*vec3(0.,150.,83.)+amount*vec3(0.,65.,39.);
      emission=rgb*power/255.;
      center=vec2(pos.x,res.y-pos.y);
      gl_Position=vec4(center/res*2.-1.,0.,1.);
      diffusion=front*(.18+abs(d)*.91);
      gl_PointSize=ceil(2.+4.*diffusion);
    }`;
  const frag=`#version 300 es
    precision highp float;
    in vec3 emission;
    in vec2 center;
    in float diffusion;
    out vec4 color;
    void main(){
      vec2 delta=abs(gl_FragCoord.xy-center);
      float width=1.+diffusion*1.8;
      vec2 coverage=max(vec2(0.),1.-delta/width);
      color=vec4(emission*(coverage.x*coverage.y/(width*width)),1.);
    }`;
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const names=['camera','optics','photo','motion'];
  const [camera,optics,photo,motion]=names.map(name=>gl.getUniformLocation(program,name));
  const nodes=new Float32Array(X.length*4);
  const seeds=new Float32Array(capacity*4),lights=new Float32Array(capacity*4);
  for(let i=0;i<capacity;i++){
    const j=i*4;
    seeds[j]=idx[i]%(U+1)+du[i];seeds[j+1]=Math.floor(idx[i]/(U+1))+dv[i];
    seeds[j+2]=sx[i];seeds[j+3]=sy[i];
    lights[j]=shade[i];lights[j+1]=ink[i];lights[j+2]=depth[i];lights[j+3]=hot[i];
  }
  function upload(slot,size,values){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,size,gl.FLOAT,false,0,0);
    return buffer;
  }
  upload(0,4,seeds);upload(1,4,lights);
  const destination=upload(3,3,capacity*12);
  const gatherUniform=gl.getUniformLocation(program,'gather');
  function speaker(points){
    gl.bindBuffer(gl.ARRAY_BUFFER,destination);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,points);
  }
  const campus=upload(2,3,capacity*12);
  function sample(){
    const coords=new Float32Array(capacity*3);
    for(let i=0;i<capacity;i++){
      coords[i*3]=tx[i];coords[i*3+1]=ty[i];coords[i*3+2]=ti[i];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,campus);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,coords);
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,U+1,V+1);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.clearColor(6/255,5/255,7/255,1);
  function render(amount,W,H,yaw,pitch,scale,m,strength,fog,photoW,photoH,camX,camY,blur,wobble,pulse,soft,gather){
    gl.uniform1f(gatherUniform,gather);
    for(let i=0;i<X.length;i++){nodes[i*4]=X[i];nodes[i*4+1]=Y[i];nodes[i*4+2]=I[i]}
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,U+1,V+1,gl.RGBA,gl.FLOAT,nodes);
    gl.viewport(0,0,W,H);
    gl.uniform4f(camera,W,H,yaw,pitch);
    gl.uniform4f(optics,scale,m,strength,fog);
    gl.uniform4f(photo,photoW,photoH,camX,camY);
    gl.uniform4f(motion,blur,wobble,pulse,soft);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS,0,amount);
  }
  return {sample,speaker,render};
}

if(typeof document==='undefined'){
  let field;
  self.onmessage=({data})=>{
    if(data.canvas){
      field=createSurface(data.canvas);
      self.postMessage('ready');
    }else if(data.speaker){
      field.speaker(data.speaker,data.aspect);
      data.speaker.close();
      self.postMessage('sampled');
    }else if(data.photo){
      field.sample(data.photo);
      data.photo.close();
      self.postMessage('sampled');
    }else{
      field.render(data);
      self.postMessage('painted');
    }
  };
}
