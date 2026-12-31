/* The campus of the event map, standing up. After the last date the camera drops
   from the 7 to street level, looks up, and rises again until it sees exactly what
   the interactive map draws. five.js owns the canvas; this adds the ground to it. */
window.summitGround=(g,program)=>{
  const {sin,cos,min,max,PI}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  // The map leans its ground by .68 and draws heights at .8: the same as a camera at this pitch
  // looking at buildings a little taller.
  const TURN=.735,LEAN=Math.asin(.68),TALL=.8/cos(LEAN),TEX=[332,505,991,817];
  // A street east of the main building, looking west along it. K: campus units to one unit of the 7.
  const STREET=[166,1.5,-27],HIGH=[151,92,-27],WEST=PI/2,K=6,REACH=120;
  const turned=(yaw,pitch)=>{
    const a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);
    return [a,-b*d,b*c,0,c,d,-b,-a*d,a*c];
  };
  const LIB=`
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
// the study keeps light, not colour: undo what its last pass does
vec4 keep(vec3 c){c=min(c,vec3(.9));return vec4(sqrt(clamp(1.02*c/(1.-c)/12.,0.,1.)),0.);}
float vn(vec2 p);
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
const vec3 AIR=vec3(.020,.0022,.0085);
`;
  const VIEW=`uniform mat3 R;uniform vec3 pivot;uniform vec2 S,offset,Z;uniform float q;
out vec3 at;out float away;
vec4 see(vec3 P){vec3 v=R*(P-pivot);float w=1.-q*v.z;at=P;away=w/max(q,1e-5);return vec4(S*v.xy+offset*w,Z.x*v.z+Z.y,w);}
`;
  let box,floor,sky,cube,plane,empty,map,count=0,ready=false,busy=false;
  const names={};
  const find=(p,list)=>{const u={};for(const n of list)u[n]=g.getUniformLocation(p,n);return u};
  async function build(source){
    if(busy)return;
    busy=true;
    const {soil,scene}=source;
    box=await program(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 a;layout(location=3)in vec2 b;
${VIEW}uniform float air;flat out vec3 N;flat out float kind,seed;out vec2 face;flat out vec2 span;
void main(){
 vec3 size=vec3(a.z,b.x*${TALL.toFixed(4)},a.w);
 vec3 P=vec3(a.x,0.,a.y)+p*size;
 if(b.y>2.5){float grown=smoothstep(.55,1.,air);P=vec3(a.x,0.,a.y)+vec3(p.x*size.x,p.y*b.x+(b.y>3.5?4.6:0.),p.z*size.z)*grown;}
 N=n;kind=b.y;seed=fract(a.x*.137+a.y*.071);
 face=abs(n.y)>.5?(p.xz+.5)*size.xz:vec2((abs(n.x)>.5?p.z:p.x)+.5,p.y)*vec2(abs(n.x)>.5?size.z:size.x,size.y);
 span=abs(n.y)>.5?size.xz:vec2(abs(n.x)>.5?size.z:size.x,size.y);
 gl_Position=see(P);
}`,`${LIB}
in vec3 at;in float away;flat in vec3 N;flat in float kind,seed;in vec2 face;flat in vec2 span;uniform float air,lit;out vec4 o;
void main(){
 if(kind>2.5){vec3 lamp=kind>3.5?vec3(.86,.50,.30):vec3(.006,.003,.005);o=keep(lamp*lit);if(kind>3.5)o.a=.10*lit;return;}
 float hot=step(.5,kind),up=face.y/span.y;vec2 px=fwidth(face);vec3 c;
 vec2 rim=min(face,span-face);float edge=1.-smoothstep(.05,.13+max(px.x,px.y),min(rim.x,rim.y));
 if(N.y>.5){
   vec3 roof=mix(vec3(.62,.49,.57),vec3(.84,.60,.68),hot);if(kind>1.5)roof=vec3(.95,.55,.70);
   c=lin(roof*mix(.80,1.05,face.x/span.x));
   vec2 deck=smoothstep(vec2(1.),vec2(1.25)+px,rim);c=mix(c,lin(vec3(.30,.16,.25)),deck.x*deck.y*.62);
   c+=lin(vec3(1.,.88,.94))*edge*.55;
 }else{
   float east=step(.5,abs(N.x));
   vec3 hi=mix(mix(vec3(.27,.14,.24),vec3(.44,.17,.28),hot),mix(vec3(.51,.33,.44),vec3(.80,.40,.54),hot),east);
   vec3 lo=mix(vec3(.12,.06,.12),vec3(.20,.08,.15),hot);
   // from the air a painted block, from the street a wall
   float close=air*(1.-smoothstep(26.,75.,away));
   vec3 wall=lin(mix(lo,hi,.12+.88*up));
   float grain=.62*vn(face*vec2(.9,.55)+seed*40.)+.38*vn(face*vec2(9.,7.)+seed*9.);
   wall*=mix(1.,mix(.20,.50,grain),close);
   vec2 cell=vec2(1.25,1.75),g0=(face-vec2(.3,.6))/cell,id=floor(g0),f=fract(g0),e=px/cell+.004;
   float sharp=1.-smoothstep(.35,1.1,max(px.x/1.25,px.y/1.75)*2.6);
   float there=step(.0,id.y)*step(0.,id.x)*step((id.y+1.)*1.75+.6,span.y+.4)*step((id.x+1.)*1.25,span.x);
   #define BAR(v,a,b,w) (smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)))
   float pane=BAR(f.x,.18,.66,e.x)*BAR(f.y,.16,.62,e.y)*there,on=step(h2(id+seed*91.),mix(.30,.40,hot));
   vec3 glow=mix(vec3(1.,.42,.55),vec3(1.,.70,.46),h2(id*3.1+seed*17.));float power=.40+.45*h2(id+7.+seed*31.);
   vec3 plain=mix(lin(vec3(.07,.03,.07)),lin(glow)*power,on);
   // a room behind the glass: light from its ceiling, a curtain, a bar across
   vec2 w=(f-vec2(.18,.16))/vec2(.48,.46);
   float drape=smoothstep(.0,.05,abs(w.x-.5)-.27-.12*h2(id+3.3))*(.72+.28*sin(w.x*70.));
   vec3 room=lin(glow)*power*(.30+1.05*smoothstep(-.1,1.,w.y))*(1.-.45*drape)*(1.-.55*(1.-smoothstep(.14,.30,w.y+.12*vn(vec2(w.x*6.,id.x*5.+seed*50.)))));
   vec3 glass=mix(vec3(.0016,.0006,.0013)+AIR*.22*w.y,room,on);
   float bars=max(BAR(w.x,.475,.525,e.x*2.),BAR(w.y,.655,.69,e.y*2.));
   bars=max(bars,1.-BAR(w.x,.045,.955,e.x*2.)*BAR(w.y,.04,.96,e.y*2.));
   glass=mix(glass,wall*.45+lin(glow)*on*.02,bars);
   // stone round the opening, a sill under it, what the light does to the wall
   float trim=BAR(f.x,.135,.705,e.x)*BAR(f.y,.125,.655,e.y)*there,sill=BAR(f.x,.11,.73,e.x)*BAR(f.y,.095,.135,e.y)*there;
   vec2 spill=(f-vec2(.42,.36))/vec2(.42,.40);
   vec3 near=wall*(1.+.40*max(trim,sill*1.6));
   near*=1.-.45*BAR(f.x,.11,.73,e.x)*BAR(f.y,.045,.095,e.y)*there;
   near+=lin(glow)*on*there*.030*exp(-dot(spill,spill)*1.7);
   // a course at each floor and a coping along the top
   float course=BAR(g0.y-floor(g0.y+.5),-.055,.005,e.y)*step(.5,g0.y);
   near*=1.+.30*course-.28*BAR(g0.y-floor(g0.y+.5),-.115,-.055,e.y)*step(.5,g0.y);
   near=mix(near,glass,pane);
   c=mix(wall,plain,pane*sharp*.94);
   c=mix(c,c*.72+lin(glow)*.035,1.-sharp);
   c=mix(c,near,close);
   c+=lin(vec3(1.,.62,.76))*edge*mix(.10,.26,hot)*(1.-.88*close);
   // the lamps along the kerb
   c+=vec3(.052,.021,.012)*close*(1.-pane)*exp(-abs(face.y-4.)*.42)*(.45+.55*grain)*(.35+.65*pow(.5+.5*cos((at.x-4.)*.4488),2.));
   c*=mix(.45,1.,smoothstep(0.,3.2,face.y));
 }
 float f=air*(1.-exp(-away*.0048));
 o=keep(mix(c,AIR*(.75+.25*N.y),f)*lit);
}`);
    floor=await program(`layout(location=0)in vec2 p;${VIEW}void main(){gl_Position=see(vec3(mix(-900.,900.,p.x),0.,mix(-1000.,800.,p.y)));}`,`${LIB}
in vec3 at;in float away;uniform sampler2D soil;uniform float air,lit;out vec4 o;
void main(){
 vec2 m=vec2(at.x*${cos(TURN).toFixed(6)}-at.z*${sin(TURN).toFixed(6)},(at.x*${sin(TURN).toFixed(6)}+at.z*${cos(TURN).toFixed(6)})*.68);
 vec2 t=(m+vec2(${TEX[0]}.,${TEX[1]}.))/vec2(${TEX[2]}.,${TEX[3]}.);
 vec3 c=lin(texture(soil,clamp(t,.001,.999)).rgb);
 // the drawn roads are lines of light from above, wet tarmac from the kerb
 c*=mix(1.,mix(.035,1.,smoothstep(8.,130.,away)),air);
 // pools of lamplight on it
 float along=(fract((at.x-4.)/14.+.5)-.5)*14.,side=min(abs(at.z+30.6),abs(at.z+23.4)),d2=along*along+side*side;
 float street=air*(1.-smoothstep(9.,14.,abs(at.z+27.)))*step(-60.,at.x)*step(at.x,200.);
 c+=vec3(.12,.050,.028)*street*exp(-d2*.075)*(.55+.45*vn(at.xz*7.))*(1.-.6*smoothstep(80.,220.,away));
 float f=air*(1.-exp(-away*.0060));
 o=keep(mix(c,AIR,f)*lit);
}`);
    sky=await program(`void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,1.,1.);}`,`${LIB}
uniform mat3 R;uniform vec2 S,offset,view;uniform float q,air,lit;out vec4 o;
void main(){
 vec2 n=gl_FragCoord.xy/view*2.-1.;vec3 d=normalize(vec3((n-offset)/S*q,-1.)*R);
 float e=d.y;
 vec3 c=vec3(.0004,.0002,.0004)+AIR*exp(-max(e,0.)*13.)+vec3(.0028,.0003,.0012)*exp(-max(e,0.)*3.4);
 vec3 s=d*46.,id=floor(s),f=fract(s)-.5;float k=h2(id.xy+id.z*17.3);
 vec3 jit=vec3(h2(id.yz+3.),h2(id.zx+5.),h2(id.xy+9.))-.5;f-=jit*.5;
 c+=vec3(1.,.86,.90)*step(.925,k)*exp(-dot(f,f)*230.)*(.08+.8*pow(h2(id.xz+id.y*7.),3.))*smoothstep(.04,.4,e);
 c+=(h2(gl_FragCoord.xy)-.5)*.0009;
 o=keep(mix(vec3(.00026,.00018,.00037),c,air)*lit);
}`);
    const common=['R','pivot','S','offset','Z','q','air','lit'];
    names.box=find(box,common);names.floor=find(floor,[...common,'soil']);names.sky=find(sky,[...common,'view']);
    g.useProgram(floor);g.uniform1i(names.floor.soil,5);

    const wide=min(2400,g.getParameter(g.MAX_TEXTURE_SIZE)),flat=document.createElement('canvas');
    flat.width=wide;flat.height=Math.round(wide*TEX[3]/TEX[2]);
    const pen=flat.getContext('2d');
    pen.fillStyle='#060507';pen.fillRect(0,0,flat.width,flat.height);
    pen.drawImage(soil,0,0,flat.width,flat.height);
    map=g.createTexture();
    g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,map);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,flat);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
    const fine=g.getExtension('EXT_texture_filter_anisotropic');
    if(fine)g.texParameterf(g.TEXTURE_2D,fine.TEXTURE_MAX_ANISOTROPY_EXT,min(8,g.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

    const buffer=(data)=>{g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.STATIC_DRAW)};
    const verts=[];
    for(const axis of [0,1,2])for(const side of [-1,1]){
      if(axis===1&&side<0)continue;
      const u=(axis+1)%3,v=(axis+2)%3,corner=(a,b)=>{const p=[0,0,0];p[axis]=side*.5;p[u]=a*side;p[v]=b;p[1]+=.5;return p};
      const n=[0,0,0];n[axis]=side;
      for(const [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]])verts.push(...corner(a,b),...n);
    }
    cube=g.createVertexArray();g.bindVertexArray(cube);
    buffer(verts);
    g.vertexAttribPointer(0,3,g.FLOAT,false,24,0);g.enableVertexAttribArray(0);
    g.vertexAttribPointer(1,3,g.FLOAT,false,24,12);g.enableVertexAttribArray(1);
    const lamps=[];
    for(let x=-52;x<=186;x+=14)for(const y of [-30.6,-23.4])lamps.push([x,y,.11,.11,4.6,3],[x,y+(y<-27?.35:-.35),.24,.85,.13,4]);
    buffer([...scene.blocks.map(b=>[b.x,b.y,b.w,b.d,b.z,b.type||0]),...lamps].flat());
    g.vertexAttribPointer(2,4,g.FLOAT,false,24,0);g.enableVertexAttribArray(2);g.vertexAttribDivisor(2,1);
    g.vertexAttribPointer(3,2,g.FLOAT,false,24,16);g.enableVertexAttribArray(3);g.vertexAttribDivisor(3,1);
    count=scene.blocks.length+lamps.length;
    plane=g.createVertexArray();g.bindVertexArray(plane);
    buffer([0,0,0,1,1,0,1,1]);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.enableVertexAttribArray(0);
    empty=g.createVertexArray();g.bindVertexArray(null);
    ready=true;
  }

  // v: 0 at rest before the 7, 1 with the map open. last: where the camera stood before the 7,
  // from its middle, and its lens. goal: the map's own camera and its place on the screen.
  function camera(v,w,h,last,goal){
    const fall=ease(.0,.47,v),look=ease(.24,.52,v),rise=clamp((v-.57)/.31);
    const lens=mix(last.lens,last.small?1.0:1.22,ease(.02,.42,v));
    const slide=ease(.0,.42,v);
    // down the street a little while it waits, so that it never quite stops
    const eye=[mix(HIGH[0],STREET[0],fall)-5*ease(.42,.62,v),mix(HIGH[1],STREET[1],fall),STREET[2]];
    const pitch0=mix(last.pitch,last.small?-.60:-.55,look);
    let R=turned(WEST,pitch0),q=1/REACH;
    let pivot=[eye[0]-R[2]*REACH,eye[1]-R[5]*REACH,eye[2]-R[8]*REACH],size=lens*q;
    let off=[last.x*(1-slide),last.y*(1-slide)];
    if(rise>0){
      const [u,t,zoom]=goal.pose,z=t/.68,c=cos(TURN),s=sin(TURN);
      const there=[u*c+z*s,0,-u*s+z*c],e=ease(0,1,rise);
      // look down first, then draw back: the eye must not pass under the ground or through a wall
      R=turned(mix(WEST,TURN,ease(.08,.92,rise)),mix(pitch0,LEAN,ease(0,.80,rise)));
      q=mix(1/REACH,0,ease(.10,1,rise));
      const f=ease(.16,1,rise);
      pivot=pivot.map((n,i)=>mix(n,there[i],f));
      size=Math.exp(mix(Math.log(size),Math.log(2*goal.base*zoom/h),ease(.05,1,rise)));
      off=[(2*goal.x/w-1)*e,(1-2*goal.y/h)*e];
    }
    return {R,q,pivot,S:[size*h/w,size],off,rise,
      eye:q>1e-5?[pivot[0]+R[2]/q,pivot[1]+R[5]/q,pivot[2]+R[8]/q]:null};
  }
  // The 7, hung in the same air. Its own camera at rest and this one agree at v=0.
  function hang(cam,last){
    const m=last.yaw-WEST,c=cos(m),s=sin(m),spin=([x,y,z])=>[c*x-s*z,y,s*x+c*z],e=spin(last.eye);
    const mid=HIGH.map((n,i)=>n-K*e[i]),R=cam.R,d=mid.map((n,i)=>(n-cam.eye[i])/K);
    const by=(x,y,z)=>[R[0]*x+R[3]*y+R[6]*z,R[1]*x+R[4]*y+R[7]*z,R[2]*x+R[5]*y+R[8]*z];
    return {R:[...by(c,0,s),...by(0,1,0),...by(-s,0,c)],place:by(...d),scale:[cam.S[0]/cam.q,cam.S[1]/cam.q]};
  }
  function draw(cam,v,w,h){
    const near=cam.q>1e-4?min(1/cam.q-.7,900):900,far=-1500;
    const a=1-near*cam.q,b=1-far*cam.q,A=(a+b)/(far-near),B=b-A*far;
    const air=1-ease(.30,.95,cam.rise),lit=ease(0,.13,v);
    const put=(p,u)=>{
      g.useProgram(p);
      g.uniformMatrix3fv(u.R,false,cam.R);g.uniform3fv(u.pivot,cam.pivot);g.uniform2fv(u.S,cam.S);g.uniform2fv(u.offset,cam.off);
      g.uniform2f(u.Z,A,B);g.uniform1f(u.q,cam.q);g.uniform1f(u.air,air);g.uniform1f(u.lit,lit);
    };
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
    put(sky,names.sky);g.uniform2f(names.sky.view,w,h);g.bindVertexArray(empty);g.drawArrays(g.TRIANGLES,0,3);
    g.enable(g.DEPTH_TEST);
    g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,map);
    put(floor,names.floor);g.bindVertexArray(plane);g.drawArrays(g.TRIANGLE_STRIP,0,4);
    put(box,names.box);g.bindVertexArray(cube);g.drawArraysInstanced(g.TRIANGLES,0,30,count);
    g.bindVertexArray(null);
    // the 7 hangs in front of all of it, with a depth of its own
    g.clear(g.DEPTH_BUFFER_BIT);
  }
  return {build,camera,hang,draw,get ready(){return ready}};
};
