export function initFive(session) {
const { setTimeout, fetch } = session;
/* The three dates as amber crystal numerals: the "Crystal 5", "6" and "7" studies,
   standing one behind another in one space. The crystals of the night scene settle
   into the first; the camera then goes through the gap in the 5 to the 6, and
   through the 6 to the 7. chapters.js drives it. */
session.summitFive=(()=>{
  const FIVE='M99 65H412V166H174L159 284C275 214 442 273 442 445C442 571 357 636 248 636C132 636 65 560 56 439H146C156 505 191 541 248 541C311 541 339 501 339 446C339 350 232 322 147 382L60 382Z';
  const OUTLINES=[FIVE,
    'M424 203 C410 111 350 65 263 65 C124 65 51 178 51 369 C51 546 117 636 249 636 C368 636 445 559 445 440 C445 330 375 260 274 260 C221 260 181 278 151 313 C157 210 194 157 259 157 C297 157 318 175 329 211 Z M161 445 C161 387 196 349 248 349 C304 349 341 388 341 445 C341 504 305 544 250 544 C196 544 161 504 161 445 Z',
    'M53 65 L447 65 L447 151 C347 268 270 457 250 636 L136 636 C155 452 238 270 324 166 L53 166 Z'];
  const LIGHT=1.15,YAW=.4,PITCH=.07,PI2=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  let c,g,scene,post,F,tex,state='idle',mix=0,free=0,spun=0,tipped=0,clock=0,quality=1,rested=0,dragging=null,shape='',alpha=-1,slow=[];
  // one for each date: its mesh, the map of its outline, and how far it has faded in since it arrived
  const numerals=OUTLINES.map((outline,i)=>({outline,file:'/summit/assets/five/'+(5+i)+'.bin',items:[],map:null,ready:false,seen:0}));
  // k: how far through the three days. riding: 1 once all three are there and the camera may travel. rise: scrolled up by, in pixels
  let up=0,k=0,riding=0,rise=0;
  // the campus below, and how far the camera has gone on from the 7 to the map: null while it has not
  let ground=null,fall=null,goal=null,held='';
  const u={};
  let anchors,flightMap,flights;
  // the crystals of the 7, one by one, and the picture of what stands in front of its sky
  const stones=new Map(),su={};
  let stars,roofs,behind;
  // which landing sites have crystals of the numeral to bring
  const owned=new Uint8Array(2048);
  // Bind each whole crystal (including its secondary material passes) to
  // the closest landing site in the front view. Keep front and side layers distinct.
  function track(spots,positions){
    flights=positions;
    if(anchors===spots||!spots.length)return;
    anchors=spots;owned.fill(0);
    const sites=spots.map(([x,y,z])=>[x*5.71,y*5.71,z*5.71+4.4]);
    const bins=new Map(),key=(x,y)=>Math.floor(x*3)+128*Math.floor(y*3);
    sites.forEach(([x,y,z],i)=>{
      const cell=key(x-.166*z,y-.025*z);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const k=cell+a+128*b;
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(i);
      }
    });
    const all=sites.map((_,i)=>i);
    for(const item of numerals[0].items){
      if(item.id===25)continue;
      const src=item.sources,ids=new Uint16Array(src.length/4);
      for(let j=0;j<ids.length;){
        const k=j*4,x=src[k]/6000,y=src[k+1]/6000,z=src[k+2]/6000;
        let best=Infinity,owner=0;
        for(const i of bins.get(key(x-.166*z,y-.025*z))||all){
          const p=sites[i],dz=z-p[2];
          const d=(x-p[0]-.166*dz)**2+(y-p[1]-.025*dz)**2+.002*dz*dz;
          if(d<best){best=d;owner=i}
        }
        owned[owner]=1;
        do{ids[j++]=owner}while(j<ids.length&&src[j*4]===src[k]&&src[j*4+1]===src[k+1]&&src[j*4+2]===src[k+2]);
      }
      g.bindVertexArray(item.vao);
      item.owners ||= g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER,item.owners);
      g.bufferData(g.ARRAY_BUFFER,ids,g.STATIC_DRAW);
      g.vertexAttribPointer(2,1,g.UNSIGNED_SHORT,false,0,0);g.enableVertexAttribArray(2);
    }
    g.bindVertexArray(null);
  }
  // The 7 comes apart over the campus, from the top down. Each crystal has its own star: a fixed
  // direction from the eye, so that the sky stays put while the camera moves. burst: 0 whole, 1 all stars.
  const SCATTER=`
uniform float burst,north;
float dice(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)*37.);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float loosened(vec3 p){return clamp((burst-.34*clamp(.5-dot(p,vec3(-.06,.115,.035)),0.,1.)-.13*dice(p+3.))/.53,0.,1.);}
vec3 starOf(vec3 p,vec3 eye){
 float turn=north+p.x*.16+(dice(p+7.)-.5)*2.5,high=.06+1.22*dice(p+11.);
 return eye+64.*vec3(sin(turn)*cos(high),sin(high),-cos(turn)*cos(high));
}
vec3 drift(vec3 p,vec3 eye,float t){
 float go=t*t*(1.8-.8*t),a=dice(p+17.)*6.283+t*3.4;
 return mix(p,starOf(p,eye),go)+vec3(cos(a),sin(a*1.3),sin(a))*1.5*t*(1.-t);
}`;
  const SCENE=`
uniform float coreMesh;uniform highp sampler2D skyline;
flat in vec4 gem;uniform float clock,shown;in vec3 pos,obj,seen;out vec4 color;uniform vec3 tint;uniform float glow,side;
uniform mat3 R;uniform sampler2D rimMap;uniform highp sampler3D mineral;
vec3 V=vec3(0,0,1);
uniform float power;
float coreDistance(vec3 p){
 vec2 uv=clamp((p.xy*vec2(100.,-100.)+vec2(250.,350.))/vec2(480.,680.),.001,.999);
 float contour=(textureLod(rimMap,uv,0.).r-.502)*1.616;
 return max(contour+.042,abs(p.z)-4.32);
}
vec3 traceCore(vec3 origin,vec3 dir,vec3 absorption){
 float t=.004,closest=1.,nearT=t;
 for(int i=0;i<12;i++){
  float d=coreDistance(origin+t*dir);
  if(d<closest){closest=d;nearT=t;}
  if(d<.003||t>1.2)break;
  t+=max(.006,d*.89);
 }
 vec3 p=origin+nearT*dir;
 float d=(textureLod(rimMap,clamp((p.xy*vec2(100.,-100.)+vec2(250.,350.))/vec2(480.,680.),.001,.999),0.).r-.502)*1.616;
 float rim=exp(-abs(d+.045)*12.);
 float face=smoothstep(3.82,4.32,abs(p.z));
 vec2 off=(p.xy-vec2(.83,2.5))*vec2(1.42,2.42);
 float focus=exp(-dot(off,off));
 float clouds=textureLod(mineral,p*.145,0.).r;
 float energy=.065+.12*pow(abs(p.z)/4.32,5.)+face*(.68+rim*5.6+focus*6.8);
 float scatter=exp(-max(closest,0.)*14.);
 vec3 source=mix(vec3(1.,.255,.038),vec3(1.,.5,.2),focus*.76+clouds*.2);
 return power*source*energy*(.18+1.55*clouds)*scatter*exp(-absorption*nearT);
}
float smith(float t,float a2){return 2.*t/(t+sqrt(a2+(1.-a2)*t*t));}
vec3 lamp(vec3 N,vec3 L,vec3 rgb,float rough,vec3 base){
 vec3 H=normalize(V+L);
 float nl=max(.0001,dot(N,L)),nv=max(.001,N.z),nh=max(.0,dot(N,H)),vh=max(0.,H.z);
 float a2=pow(rough,4.),d=nh*nh*(a2-1.)+1.;
 float D=a2/(3.14159*d*d),F=.046+.954*pow(1.-vh,5.);
 float spec=D*F*smith(nv,a2)*smith(nl,a2)/(4.*nv*nl);
 return rgb*nl*(spec+base*(1.-F)*.12);
}
void main(){
 if(burst>0.){
  if(texelFetch(skyline,ivec2(gl_FragCoord.xy),0).r<1.)discard;
  // the glass inside goes with the crystals that covered it
  if(coreMesh>.5&&loosened(floor(obj*3.)/3.)>.02)discard;
 }
 V=normalize(-seen);
 vec3 n=normalize(cross(dFdx(seen),dFdy(seen)));
 vec4 vein=texture(mineral,obj*vec3(.12,.16,.07)),grain=texture(mineral,obj*.78);
 vec3 N=normalize(n+R*((grain.rgb-.5)*.057+(vein.rgb-.5)*.023));
 float rough=clamp(.19+.18*grain.a+.125*(vein.r-.5),.15,.44);
 float rim=texture(rimMap,(obj.xy*vec2(100.,-100.)+vec2(250.,350.))/vec2(480.,680.)).g;
 float end=smoothstep(4.21,4.53,abs(obj.z));
 float edge=pow(rim,4.1)*end*smoothstep(-.15,.45,sign(obj.z)*R[2].z);
 float face=mix(.026+.34*(1.-abs(R[2].z))+.085*pow(abs(obj.z)/4.9,5.),1.,end);
 float hot=exp(-dot((obj.xy-vec2(.83,2.49))*vec2(1.48,2.25),(obj.xy-vec2(.83,2.49))*vec2(1.48,2.25)))*end;
 vec3 base=mix(tint,vec3(1,.48,.104),.21)*(.65+vein.x*.65);
 vec3 ray=refract(-V,N,1./1.545);
 vec3 inner=texture(mineral,(obj+transpose(R)*ray*.12)*.18).rgb;
 vec3 transmission=exp(-vec3(.18,1.25,3.7)*(.34+inner.r*1.32));
 float caustic=pow(max(0.,dot(ray,normalize(vec3(.26,-.31,-1.)))),12.);
 vec3 lit=lamp(N,normalize(vec3(-.52,.75,.58)),vec3(4.9,4.15,3.2),rough+.09,base)
 +lamp(N,normalize(vec3(.75,.34,.21)),vec3(3.,1.56,.6),rough,base)
 +lamp(N,normalize(vec3(-.47,-.85,.25)),vec3(1.6,.65,.26),rough,base);
 float fresnel=.046+.954*pow(1.-clamp(dot(N,V),0.,1.),5.);
 vec3 density=vec3(1.1,2.95,6.1)*(.26+inner.r*.78+.53*(1.-tint.r));
 vec3 refracted=traceCore(obj,transpose(R)*ray,density);
 vec3 light=lit*(face*.59+hot*.85)+base*(.008+.017*face);
 light+=refracted*(1.-fresnel)*(.18+1.45*caustic+.24*grain.b)*(.16+.88*tint.r);
 light+=power*vec3(1.,.255,.046)*(edge*(1.55+grain.b)+hot*.56+.036*glow*end);
 vec3 refl=reflect(-V,N);
 light+=vec3(1.,.46,.12)*pow(max(0.,refl.y),22.)*(.27+face);

 // Independent amber emitters, with light attenuated inside each crystal.
 float seed=gem.w;
 vec3 delta=obj-gem.xyz;
 float core=exp(-dot(delta,delta)*52.);
 float pulse=.83+.17*sin(clock*(.78+seed*.67)+seed*394.);
 float ignition=pow(seed,12.)*pulse;
 float intensity=power*ignition*(.2+face*1.4+edge*.56);
 vec3 amber=mix(vec3(1.,.19,.022),vec3(1.,.56,.155),smoothstep(.86,1.,seed));
 vec3 emission=amber*intensity*(.84+5.6*core)*(1.-fresnel*.74);
 // Three reflected area lights, including a slowly traveling softbox.
 vec3 axis=normalize(vec3(.84*sin(clock*.48+.5),.56,.69));
 vec3 across=normalize(cross(axis,vec3(0,1,0)));
 vec3 up=cross(axis,across);
 vec3 rr=normalize(refl+pos*.046);
 vec2 q=vec2(dot(rr,across),dot(rr,up));
 float box=exp(-dot(q*q,vec2(245.,9.)))*smoothstep(.5,.85,dot(rr,axis));
 float key=pow(max(0.,dot(rr,normalize(vec3(-.66,.61,.38)))),110.);
 float kick=pow(max(0.,dot(rr,normalize(vec3(.95,-.24,-.3)))),165.);
 float reflection=(box*7.+key*13.+kick*10.)*(.29+face*.7)*(.54+fresnel*4.)*(1.3-rough);
 vec3 gleam=reflection*vec3(1.,.81,.52);
 light+=emission+gleam;
 float bright=shown*clamp((emission.r+reflection-.45)*.29,0.,1.);
 light*=shown;
 color=vec4(sqrt(clamp(light/12.,0.,1.)),bright);
}`;
  const POST=`
in vec2 uv;out vec4 col;uniform sampler2D img;uniform highp sampler2D depth;uniform vec2 px,middle;uniform float backdrop,below;
// distance from the eye, over the depth of the study
float far(float d){return .3/(90.-d*89.7)*90./24.;}
vec4 soft(float level){
 vec2 r=px*exp2(level)*.47;
 return .25*(textureLod(img,uv+r,level)+textureLod(img,uv-r,level)+textureLod(img,uv+vec2(r.x,-r.y),level)+textureLod(img,uv+vec2(-r.x,r.y),level));}
vec3 sampleLight(float level){vec3 v=level==0.?textureLod(img,uv,0.).rgb:soft(level).rgb;return 12.*v*v;}
void main(){
 float z=texture(depth,uv).r;float occ=0.,here=far(z);
 vec3 v=sampleLight(0.);
 if(z<1.){
 for(int i=0;i<12;i++){float t=float(i)*2.4;vec2 d=vec2(cos(t),sin(t))*px;
 float h=here-far(texture(depth,uv+d*(2.+float(i)*.89)).r);
 occ+=smoothstep(.001,.009,h)*(1.-smoothstep(.018,.15,h));}
 v*=exp(-occ*.20);
 }else v=mix(vec3(.00055,.00016,.00023)+vec3(.006,.0015,.001)*max(0.,1.-length(uv-middle)*1.65),v,below);
 vec3 bloom=mix(1.,.55,below)*(.135*sampleLight(2.4)+.094*sampleLight(4.1)+.085*sampleLight(5.6)+.105*sampleLight(6.6));
 bloom*=1.+.85*(1.-backdrop);
 v+=bloom*vec3(1.,.60,.68);
 float aura=soft(2.1).a*.71+soft(3.6).a*1.1+soft(5.).a*.72;
 aura*=1.+.65*(1.-backdrop);
 v+=aura*vec3(1.,.375,.069);
 vec3 mapped=v/(1.02+v);
 float alpha=z<1.?1.:max(backdrop,clamp(aura+2.*bloom.r,0.,1.));
 col=vec4(pow(mapped,vec3(.4545))*alpha,alpha);}`;

  // Through the days: hold on the 5, go in, come out, hold on the 6, go in, come out, hold on the 7.
  const STOPS=[0,.165,.27,.36,.46,.625,.73,.82,.925,1],HALF=4.7,HOLE=[[-.05,-.98],[.01,-.96]];
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)},mix2=(a,b,t)=>a+(b-a)*t;
  // a smooth path through the stops that never turns back
  function along(ys,x){
    const n=STOPS.length,i=clamp(STOPS.findIndex(v=>v>x)-1,0,n-2)|0,rate=j=>(ys[j+1]-ys[j])/(STOPS[j+1]-STOPS[j]);
    const slope=j=>{if(j===0||j===n-1)return 0;const a=rate(j-1),b=rate(j);return a*b<=0?0:2*a*b/(a+b)};
    if(x>=STOPS[n-1])return ys[n-1];if(x<=0)return ys[0];
    const h=STOPS[i+1]-STOPS[i],t=(x-STOPS[i])/h,q=t*t,c3=q*t;
    return ys[i]*(2*c3-3*q+1)+h*slope(i)*(c3-2*q+t)+ys[i+1]*(3*q-2*c3)+h*slope(i+1)*(c3-q);
  }
  // The camera, and where each numeral is from it. There is room for the one in front to turn side on.
  function pose(w,h){
    const small=w<1000||w/h<.95;
    const px=small?Math.min(w*.96/9.7,h*.40/6.13):Math.min(h*.62/6.13,w*.54/9.7);
    const size=2*px/h,lens=small?1.35:1.7,back=lens/size,gap=2*HALF+back+5,t=riding?k:Math.min(k,0);
    // 0 where it holds, looking a little from the side; 1 where it is lined up with the way through
    const line=Math.max(ease((t-.165)/.09)*(1-ease((t-.367)/.09)),ease((t-.625)/.09)*(1-ease((t-.827)/.09)));
    const turned=(yaw,pitch)=>{
      const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
      return [a,-b*d,b*c,0,c,d,-b,-a*d,a*c];
    };
    const still=turned(YAW,PITCH),R=turned(YAW*(1-line),PITCH*(1-line)),far=back+HALF,rest=still[8]*far;
    const z=along([rest,rest-.5,HALF+1,-HALF-.4,rest-gap,rest-.5-gap,HALF+1-gap,-HALF-.4-gap,rest-2*gap,rest-.3-2*gap],t);
    const hole=HOLE[t<.5?0:1],eye=[mix2(still[2]*far,hole[0],line),mix2(still[5]*far,hole[1],line),z];
    const x=(small?0:.40)*(1-line),y=(small?.36:.02)*(1-line)+2*rise/h,sx=lens*h/w,sy=lens;
    const from=(X,Y,Z)=>[R[0]*X+R[3]*Y+R[6]*Z,R[1]*X+R[4]*Y+R[7]*Z,R[2]*X+R[5]*Y+R[8]*Z];
    const own=turned(YAW*(1-line)+spun*free,PITCH*(1-line)+tipped*free);
    if(fall!==null&&ground?.ready&&riding===1){
      const last={eye:[eye[0],eye[1],eye[2]+2*gap],yaw:YAW,pitch:PITCH,lens,small,x,y},cam=goal.flight?ground.follow(goal.flight,w,h):ground.camera(fall,w,h,last,goal);
      // the stars stay lit until the camera has turned down and the sky is out of the picture
      const over=1-ease((cam.rise-.6)/.15),hung=over>0?ground.hang(cam,last):null;
      // the way to the 7 from the street, which the stars are spread around
      const spot=hung&&fall>.4?ground.hang(ground.camera(.57,w,h,last,goal),last):null;
      const back3=n=>spot.R[n*3]*spot.place[0]+spot.R[n*3+1]*spot.place[1]+spot.R[n*3+2]*spot.place[2];
      return {
        cam,x:cam.off[0],y:cam.off[1],sx:hung?hung.scale[0]:1,sy:hung?hung.scale[1]:1,unit:px/h,at:()=>[0,0,0],
        numerals:numerals.map((_,i)=>i===2&&hung?{R:hung.R,place:hung.place,shown:over,burst:clamp((fall-.425)/.2),north:spot?Math.atan2(back3(0),-back3(2)):0}:{shown:0})
      };
    }
    return {
      x,y,sx,sy,unit:px/h,
      numerals:numerals.map((_,i)=>({
        R:i===up?own:R,place:from(-eye[0],-eye[1],-i*gap-eye[2]),
        // the next one comes out of the dark as the camera sets off towards it, and is gone once it is behind
        shown:z<-i*gap-HALF-.3?0:i?ease((t-(i===1?.218:.678))/.035):1
      })),
      // where a point of the first one is on the screen, and its size there against the front of it
      at(X,Y,Z){
        const p=this.numerals[0].place,v=[own[0]*X+own[3]*Y+own[6]*Z+p[0],own[1]*X+own[4]*Y+own[7]*Z+p[1],own[2]*X+own[5]*Y+own[8]*Z+p[2]];
        return [v[0]*sx/-v[2]+x,v[1]*sy/-v[2]+y,back/-v[2]];
      }
    };
  }

  const outlineMap=path=>{
    let surface=document.createElement('canvas');surface.width=960;surface.height=1360
let pen=surface.getContext('2d',{willReadFrequently:true});pen.scale(2,2)
let outline=new Path2D(path)
pen.lineJoin='round';pen.strokeStyle='white'
for(let k=60;k>=2;k-=2){pen.globalAlpha=.04+.18*Math.exp(-k*k/250);pen.lineWidth=k;pen.stroke(outline)}
// Pack the actual outline and its distance bands into the core lookup.
let mask=pen.getImageData(0,0,960,1360)
pen.clearRect(0,0,480,680);pen.globalAlpha=1;pen.fillStyle='white';pen.fill(outline,'evenodd')
let fill=pen.getImageData(0,0,960,1360).data
pen.clearRect(0,0,480,680)
for(let k=80;k>0;k--){pen.strokeStyle='rgb('+Math.round(k*255/80)+',0,0)';pen.lineWidth=2*k;pen.stroke(outline)}
let distField=pen.getImageData(0,0,960,1360).data
for(let i=0;i<fill.length;i+=4){
 let d=distField[i+3]?distField[i]:255
 mask.data[i]=128+(fill[i+3]>127?-1:1)*d*.495
 mask.data[i+1]=mask.data[i+3];mask.data[i+3]=255
}
pen.putImageData(mask,0,0)
    const map=g.createTexture();
    g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,map);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,surface);g.generateMipmap(g.TEXTURE_2D);
    return map;
  };
  const mineralMap=()=>{
    const grain=new Uint8Array(64**3*4);let seed=9871;
    for(let i=0;i<grain.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;grain[i]=seed>>>24}
    g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_3D,g.createTexture());g.texImage3D(g.TEXTURE_3D,0,g.RGBA8,64,64,64,0,g.RGBA,g.UNSIGNED_BYTE,grain);g.generateMipmap(g.TEXTURE_3D);
  };
  const rest=ms=>new Promise(r=>setTimeout(r,ms));

  async function program(vs,fs){
    const p=g.createProgram(),quick=g.getExtension('KHR_parallel_shader_compile'),parts=[];
    for(const [s,t] of [[vs,g.VERTEX_SHADER],[fs,g.FRAGMENT_SHADER]]){
      const h=g.createShader(t);g.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(h);g.attachShader(p,h);parts.push(h);
    }
    g.linkProgram(p);
    while(quick&&!g.isContextLost()&&!g.getProgramParameter(p,quick.COMPLETION_STATUS_KHR))await rest(30);
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p)||parts.map(h=>g.getShaderInfoLog(h)).join(' '));
    return p;
  }

  // The mesh comes as differences from one vertex to the next, low bytes first and high bytes after: a third of the download.
  async function bring(n){
    const file=await fetch(n.file);
    if(!file.ok)throw Error(n.file+': '+file.status);
    const data=new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    let at=0;
    const shorts=(count,wide)=>{
      const out=new Int16Array(count*wide),total=count*wide;
      for(let j=0;j<wide;j++)for(let i=0,v=0,k=at+j*count;i<count;i++,k++){v=v+(data[k]|data[k+total]<<8)<<16>>16;out[i*wide+j]=v}
      at+=total*2;return out;
    };
    const buffer=(kind,part)=>{g.bindBuffer(kind,g.createBuffer());g.bufferData(kind,part,g.STATIC_DRAW)};
    while(at<data.length){
      const [nv,ni,id]=new Uint32Array(data.slice(at,at+12).buffer);at+=12;
      const points=shorts(nv,3),sources=shorts(nv,4),order=new Uint32Array(ni);
      for(let i=0,v=0;i<ni;i++){v=v+(data[at+i]|data[at+ni+i]<<8|data[at+2*ni+i]<<16|data[at+3*ni+i]<<24)|0;order[i]=v}
      at+=ni*4;
      const vao=g.createVertexArray();
      g.bindVertexArray(vao);
      buffer(g.ARRAY_BUFFER,points);g.vertexAttribPointer(0,3,g.SHORT,false,0,0);g.enableVertexAttribArray(0);
      buffer(g.ARRAY_BUFFER,sources);g.vertexAttribPointer(1,4,g.SHORT,false,0,0);g.enableVertexAttribArray(1);
      buffer(g.ELEMENT_ARRAY_BUFFER,order);
      g.bindVertexArray(null);
      // only the first is flown together from the crowd, crystal by crystal
      n.items.push({vao,ni,id,sources:n===numerals[0]?sources:null});
      if(n===numerals[2]&&id!==25)for(let i=0;i<sources.length;i+=4)stones.set(sources[i]+','+sources[i+1]+','+sources[i+2],[sources[i]/6000,sources[i+1]/6000,sources[i+2]/6000,sources[i+3]/32767]);
      await rest(8);
    }
    if(n===numerals[2]){
      const list=[...stones.values()];
      stones.clear();n.stars=list.length;n.sky=g.createVertexArray();
      g.bindVertexArray(n.sky);buffer(g.ARRAY_BUFFER,new Float32Array(list.flat()));
      g.vertexAttribPointer(0,4,g.FLOAT,false,0,0);g.enableVertexAttribArray(0);g.bindVertexArray(null);
    }
    n.map=outlineMap(n.outline);
    n.ready=true;
  }

  async function load(){
    if(state!=='idle')return;
    state='loading';
    c=document.querySelector('[data-five]');
    // a big download and a big mesh: leave out the devices that would suffer for it
    if(!c||navigator.connection?.saveData||navigator.deviceMemory<3||!window.DecompressionStream){state='off';return}
    try{
      g=c.getContext('webgl2',{alpha:true,antialias:false});
      session.trackGL(g);
      if(!g){state='off';return}
      session.listen(c, 'webglcontextlost',e=>{e.preventDefault();state='off';show(0)});
      mineralMap();
      flightMap=g.createTexture();
      g.activeTexture(g.TEXTURE4);g.bindTexture(g.TEXTURE_2D,flightMap);
      g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,64,32);
      for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);
      scene=await program(`layout(location=0)in vec3 xyz;layout(location=1)in vec4 source;layout(location=2)in float owner;
flat out vec4 gem;out vec3 pos,obj,seen;
uniform mat3 R;uniform vec3 place;uniform vec2 scale,offset;
uniform highp sampler2D trajectories;
uniform float assembly,coreMesh;
${SCATTER}
void main(){
 gem=vec4(source.xyz/6000.,source.w/32767.);
 obj=xyz/6000.;pos=R*obj;
 if(assembly<1.&&coreMesh>.5)pos.z*=smoothstep(.78,1.,assembly);
 if(burst>0.&&coreMesh<.5){
   float t=loosened(gem.xyz);
   if(t>0.){
     // it tumbles away and shrinks to a point of light
     vec3 axis=normalize(vec3(dice(gem.xyz+23.),dice(gem.xyz+29.),dice(gem.xyz+31.))-.5),v=(obj-gem.xyz)*(1.-smoothstep(.35,.9,t));
     float a=t*(4.+7.*dice(gem.xyz+37.)),c=cos(a),s=sin(a);
     v=v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);
     pos=R*(drift(gem.xyz,-place*R,t)+v);
   }
 }
 seen=pos+place;
 float w=-seen.z;
 vec2 at=seen.xy*scale+offset*w;
 if(assembly<1.){
   if(coreMesh>.5){
     if(assembly<.78)at=vec2(3.*w);
   }else{
     int i=int(owner);
     vec4 flight=texelFetch(trajectories,ivec2(i%64,i/64),0);
     float t=flight.w>.5?flight.z:assembly;
     vec3 middle=R*gem.xyz+place;
     vec2 start=flight.w>.5?flight.xy:middle.xy*scale/-middle.z+offset;
     at=mix(start,at/w,t)*w;
   }
 }
 gl_Position=vec4(at,(w*90.3-54.)/89.7,w);
}`,SCENE.replace('uniform mat3 R;',SCATTER+'\nuniform mat3 R;'));
      stars=await program(`layout(location=0)in vec4 gem;
uniform mat3 R;uniform vec3 place;uniform vec2 scale,offset;uniform float clock,shown,dot1;out vec4 light;
${SCATTER}
void main(){
 float t=loosened(gem.xyz),k=dice(gem.xyz+41.),big=pow(k,9.);
 vec3 seen=R*drift(gem.xyz,-place*R,t)+place;
 float w=-seen.z;
 gl_Position=t<=0.||w<.6?vec4(2.,2.,2.,1.):vec4(seen.xy*scale+offset*w,0.,w);
 // a spark as it leaves, a star once it is there
 float spark=smoothstep(.06,.3,t)*(1.-smoothstep(.45,1.,t)),calm=smoothstep(.4,1.,t);
 gl_PointSize=dot1*(2.2+1.6*spark+calm*(3.6*big+.5*k));
 float twinkle=.78+.22*sin(clock*(.9+2.2*k)+k*600.);
 vec3 hue=mix(vec3(1.,.50,.13),mix(vec3(1.,.80,.66),vec3(1.,.62,.28),step(.72,gem.w)),calm);
 light=vec4(hue*shown*twinkle*(.95*spark+calm*(.13+.34*k*k+.55*big)),calm*big);
}`,`in vec4 light;out vec4 color;uniform highp sampler2D skyline;
void main(){
 if(texelFetch(skyline,ivec2(gl_FragCoord.xy),0).r<1.)discard;
 vec2 p=gl_PointCoord*2.-1.;
 float a=exp(-dot(p,p)*3.2)*(1.-smoothstep(.75,1.,length(p)));
 color=vec4(light.rgb*a,light.a*a*.12);
}`);
      for(const n of ['place','shown','burst','north','R','scale','offset','clock','dot1','skyline'])su[n]=g.getUniformLocation(stars,n);
      g.useProgram(stars);g.uniform1i(su.skyline,10);
      post=await program(`out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}`,POST);
      for(const n of ['burst','north','skyline','place','shown','trajectories','assembly','coreMesh','R','scale','offset','power','clock','tint','glow','rimMap','mineral'])u[n]=g.getUniformLocation(scene,n);
      for(const n of ['below','backdrop','img','depth','px','middle'])u[n]=g.getUniformLocation(post,n);
      g.useProgram(scene);g.uniform1i(u.skyline,10);g.uniform1i(u.trajectories,4);g.uniform1i(u.rimMap,2);g.uniform1i(u.mineral,3);g.uniform1f(u.power,LIGHT);
      g.useProgram(post);g.uniform1i(u.img,0);g.uniform1i(u.depth,1);
      await bring(numerals[0]);
      F=g.createFramebuffer();tex=[g.createTexture(),g.createTexture()];behind=g.createFramebuffer();roofs=g.createTexture();
      size();draw();g.flush();
      grab();
      state='ready';
      for(const n of numerals.slice(1))await bring(n).catch(error=>!session.signal.aborted&&console.warn('Crystal numeral unavailable',error));
      // the event map's own ground and buildings, once it has drawn them
      for(let i=0;i<120&&state==='ready';i++){
        const source=session.venueMap?.auditorium();
        if(source?.soil&&source.scene){
          const made=session.summitGround(g,program);
          await made.build(source);ground=made;await keepsake().catch(()=>{});break;
        }
        await rest(500);
      }
    }catch(error){if(session.signal.aborted)return;console.warn('Crystal numeral unavailable',error);state='off';show(0)}
  }

  // One picture of the whole campus and its forest, for the flight to the auditorium that follows the map.
  async function keepsake(){
    const box=document.querySelector('.map-view'),frame=document.querySelector('.events-frame');
    const base=session.venueMap.auditorium().base,a=box.getBoundingClientRect(),b=frame.getBoundingClientRect();
    const cx=a.left+a.width/2,cy=a.top-b.top+a.height/2,pad=130;
    const left=cx/base+pad,right=(innerWidth-cx)/base+pad,above=cy/base+pad,below=(innerHeight*1.6-cy)/base+pad;
    const wide=left+right,high=above+below,px=Math.min(base*c.width/innerWidth,g.getParameter(g.MAX_TEXTURE_SIZE)/Math.max(wide,high),Math.sqrt(6e6/(wide*high)));
    const w=Math.round(wide*px),h=Math.round(high*px),x=125-left,y=-113-above;
    const made=[g.RGBA8,g.DEPTH_COMPONENT24,g.RGBA8].map((kind,i)=>{
      const t=g.createTexture(),deep=i===1;
      g.activeTexture(g.TEXTURE0+(deep?1:0));g.bindTexture(g.TEXTURE_2D,t);
      g.texImage2D(g.TEXTURE_2D,0,kind,w,h,0,deep?g.DEPTH_COMPONENT:g.RGBA,deep?g.UNSIGNED_INT:g.UNSIGNED_BYTE,null);
      for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,deep?g.NEAREST:i===0&&k===g.TEXTURE_MIN_FILTER?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
      for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
      return t;
    });
    const [near,last]=[0,1].map(()=>g.createFramebuffer());
    g.bindFramebuffer(g.FRAMEBUFFER,near);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,made[0],0);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,made[1],0);
    g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.enable(g.DEPTH_TEST);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    ground.draw(ground.flat(x+wide/2,y+high/2,wide,high),1,w,h);
    g.bindFramebuffer(g.FRAMEBUFFER,last);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,made[2],0);
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,made[0]);g.generateMipmap(g.TEXTURE_2D);
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(post);
    g.uniform1f(u.below,1);g.uniform1f(u.backdrop,1);g.uniform2f(u.px,1/w,1/h);g.uniform2f(u.middle,.5,.5);
    g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3);
    const bits=new Uint8ClampedArray(w*h*4);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,bits);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    made.forEach(t=>g.deleteTexture(t));g.deleteFramebuffer(near);g.deleteFramebuffer(last);
    tex.forEach((t,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t)});
    held='';
    const image=await createImageBitmap(new ImageData(bits,w,h),{imageOrientation:'flipY'});
    session.venueMap.woods={image,x,y,scale:px};
    window.dispatchEvent(new Event('summit:woods'));
  }

  function size(){
    const w=c.clientWidth||innerWidth,h=c.clientHeight||innerHeight,key=w+'x'+h+'@'+quality+'/'+devicePixelRatio;
    if(key===shape)return;
    shape=key;
    const d=Math.min(Math.max(1.2,devicePixelRatio),2,Math.sqrt(1550000/(w*h)))*quality;
    c.width=Math.round(w*d);c.height=Math.round(h*d);
    g.bindFramebuffer(g.FRAMEBUFFER,F);
    tex.forEach((t,i)=>{
      g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);
      for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,i?g.NEAREST:k===g.TEXTURE_MIN_FILTER?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
      for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
      g.texImage2D(g.TEXTURE_2D,0,i?g.DEPTH_COMPONENT24:g.RGBA8,c.width,c.height,0,i?g.DEPTH_COMPONENT:g.RGBA,i?g.UNSIGNED_INT:g.UNSIGNED_BYTE,null);
      g.framebufferTexture2D(g.FRAMEBUFFER,i?g.DEPTH_ATTACHMENT:g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);
    });
    g.bindFramebuffer(g.FRAMEBUFFER,behind);
    g.activeTexture(g.TEXTURE10);g.bindTexture(g.TEXTURE_2D,roofs);
    for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);
    g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,c.width,c.height,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,roofs,0);
    g.bindFramebuffer(g.FRAMEBUFFER,F);
  }

  const TINT=[[1,.34,.055],[.91,.2,.03],[1,.57,.23],[.57,.124,.018],[1,.44,.13],[.39,.084,.023],[1,.39,.085]],GLOW=[.1,.13,.06,.04,.53,.025,2.5];
  function draw(){
    const s=pose(c.clientWidth||innerWidth,c.clientHeight||innerHeight);
    // behind the event map nothing moves until the map does: keep the last picture
    const view=s.cam?.rise===1?[...s.cam.S,...s.cam.off,...s.cam.pivot,s.cam.R[0],s.cam.R[4],s.cam.q,s.cam.guide,s.cam.dusk,c.width,c.height].join():'';
    if(view&&view===held)return;
    held=view;
    g.viewport(0,0,c.width,c.height);
    g.bindFramebuffer(g.FRAMEBUFFER,F);g.enable(g.DEPTH_TEST);g.enable(g.CULL_FACE);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    if(s.cam&&s.numerals[2].burst)s.cam.skyline=()=>{
      g.bindFramebuffer(g.DRAW_FRAMEBUFFER,behind);
      g.blitFramebuffer(0,0,c.width,c.height,0,0,c.width,c.height,g.DEPTH_BUFFER_BIT,g.NEAREST);
      g.bindFramebuffer(g.FRAMEBUFFER,F);
    };
    if(s.cam){ground.draw(s.cam,fall,c.width,c.height);g.enable(g.CULL_FACE)}
    g.useProgram(scene);
    g.uniform1f(u.assembly,mix);
    g.uniform1f(u.power,LIGHT*(1+.55*clamp((1-mix)/.35)));
    if(flights&&mix<1){
      g.activeTexture(g.TEXTURE4);g.bindTexture(g.TEXTURE_2D,flightMap);
      g.texSubImage2D(g.TEXTURE_2D,0,0,0,64,32,g.RGBA,g.FLOAT,flights);
    }
    g.uniform2f(u.scale,s.sx,s.sy);g.uniform2f(u.offset,s.x,s.y);g.uniform1f(u.clock,clock);
    s.numerals.forEach(({R,place,shown,burst=0,north=0},i)=>{
      const n=numerals[i];
      shown*=i?n.seen:1;
      if(!n.ready||!shown)return;
      g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,n.map);
      g.uniformMatrix3fv(u.R,false,R);g.uniform3fv(u.place,place);g.uniform1f(u.shown,shown);g.uniform1f(u.burst,burst);g.uniform1f(u.north,north);
      for(const {vao,ni,id} of n.items){
        const m=id%8;g.uniform1f(u.coreMesh,id===25?1:0);
        g.bindVertexArray(vao);g.uniform3fv(u.tint,TINT[m]);g.uniform1f(u.glow,GLOW[m]+(id>=8&&id<24?.29:0));
        if(burst<1)g.drawElements(g.TRIANGLES,ni,g.UNSIGNED_INT,0);
      }
      if(!burst)return;
      g.useProgram(stars);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.depthMask(false);
      g.uniformMatrix3fv(su.R,false,R);g.uniform3fv(su.place,place);g.uniform2f(su.scale,s.sx,s.sy);g.uniform2f(su.offset,s.x,s.y);
      g.uniform1f(su.shown,shown);g.uniform1f(su.burst,burst);g.uniform1f(su.north,north);g.uniform1f(su.clock,clock);g.uniform1f(su.dot1,Math.max(1,c.height/900));
      g.bindVertexArray(n.sky);g.drawArrays(g.POINTS,0,n.stars);
      g.depthMask(true);g.disable(g.BLEND);g.useProgram(scene);
    });
    g.bindVertexArray(null);g.bindFramebuffer(g.FRAMEBUFFER,null);
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex[0]);g.generateMipmap(g.TEXTURE_2D);
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(post);g.uniform1f(u.below,s.cam?ease(fall/.15):0);g.uniform1f(u.backdrop,clamp((mix-.65)/.35));g.uniform2f(u.px,1/c.width,1/c.height);g.uniform2f(u.middle,.5+s.x/2,.5+s.y/2);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  function show(k){
    if(k===alpha)return;
    alpha=k;c.style.opacity=k;c.style.visibility=k>0?'visible':'hidden';
  }

  // Drag to turn it. Up and down stays with the page on touch screens.
  function grab(){
    const pad=document.querySelector('.days__pin');
    if(!pad)return;
    session.listen(pad, 'pointerdown',e=>{
      if(alpha<.9||free<.9||e.button||e.target.closest('a,li'))return;
      dragging=[e.pointerId,e.clientX,e.clientY];pad.setPointerCapture(e.pointerId);
      if(e.pointerType==='mouse')e.preventDefault();
    });
    session.listen(pad, 'pointermove',e=>{
      if(!dragging||dragging[0]!==e.pointerId)return;
      spun+=(e.clientX-dragging[1])*.008;
      tipped=clamp(tipped+(e.clientY-dragging[2])*.006,-.7,.7);
      dragging=[e.pointerId,e.clientX,e.clientY];rested=0;
    });
    const drop=()=>{dragging=null};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])session.listen(pad, type,drop);
  }

  function govern(dt){
    if(dt>200)return;
    slow.push(dt);
    if(slow.length<40)return;
    const mid=slow.sort((a,b)=>a-b)[20];slow=[];
    if(mid>36&&quality>.6)quality=Math.max(.6,quality*.88);
  }

  return {
    outline:FIVE,load,pose,track,
    get ready(){return state==="ready"},
    // how much of it is in view; 1 means nothing behind it can be seen
    owned,
    get cover(){return alpha===1&&mix===1?1:0},
    // 0 to 1 as the journey through all three takes over
    get riding(){return state==='ready'?riding:0},
    // the camera can go on from the 7 down to the campus
    get grounded(){return state==='ready'&&riding===1&&!!ground},
    // want: how far the scroll has brought the first one in. day: how far through the three days.
    // exit: how much of it is left to see. off: how far the page has carried it off, in pixels.
    // down: how far on to the event map, and where the map is on the screen
    frame(dt,want,day,exit,off=0,down=null,map=null){
      if(state!=='ready'){mix=0;return}
      // a late download fades in rather than popping
      numerals.forEach(n=>{if(n.ready)n.seen=Math.min(1,n.seen+dt/500)});
      riding=Math.min(...numerals.map(n=>n.seen));
      const next=day<.3||!riding?0:day<.77?1:2;
      if(next!==up){up=next;spun=tipped=0;dragging=null}
      const clip=map?.flight?.clip||'';
      if(c.style.clipPath||clip)c.style.clipPath=clip;
      k=day;rise=off;fall=map?down:null;goal=map;mix=want*numerals[0].seen;
      // it can be turned by hand while the camera holds
      const holds=(a,b)=>ease((k-a)/.03)*(1-ease((k-b)/.035));
      free=(fall||0)>.004?0:Math.max(holds(-.004,.125),riding?holds(.455,.585):0,riding?ease((k-.92)/.03):0);
      if(mix>0&&exit>0){
        const s=dt/1000;
        clock+=s;rested+=s;
        if(!dragging&&rested>1.6){
          // it stands still, and settles back to the front after a drag
          spun*=Math.exp(-s*1.4);tipped*=Math.exp(-s*1.4);
        }
        spun-=PI2*Math.round(spun/PI2);
        size();draw();
        // two scenes are drawn while it fades in, so only judge the speed once it stands alone
        if(mix===1)govern(dt);else slow.length=0;
      }else slow.length=0;
      show(want>0?exit*numerals[0].seen:0);
    }
  };
})();
}
