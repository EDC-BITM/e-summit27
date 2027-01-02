export function initGround(session) {
/* The campus of the event map, standing up. After the last date the camera drops
   from the 7 to street level, looks up, and rises again until it sees exactly what
   the interactive map draws. five.js owns the canvas; this adds the ground to it. */
session.summitGround=(g,program)=>{
  const {sin,cos,min,max,PI}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  // The map leans its ground by .68 and draws heights at .8: the same as a camera at this pitch
  // looking at buildings a little taller.
  const TURN=.735,LEAN=Math.asin(.68),TALL=.8/cos(LEAN),TEX=[332,505,991,817];
  // A street east of the main building, looking west along it. K: campus units to one unit of the 7.
  const NIGHT=[.020,.0022,.0085],STREET=[166,1.5,-27],HIGH=[151,92,-27],WEST=PI/2,K=6,REACH=120;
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
uniform vec3 AIR;uniform float dusk;uniform vec2 view;
// the light closes in round the door, as it does in the painting
float close_in(){vec2 d=(gl_FragCoord.xy/view-vec2(.5,.45))*vec2(1.,view.y/view.x);return 1.-dusk*.72*smoothstep(.18,.62,length(d));}
`;
  const VIEW=`uniform mat3 R;uniform vec3 pivot;uniform vec2 S,offset,Z;uniform float q,tall;
out vec3 at;out float away;
vec4 see(vec3 P){vec3 v=R*(P-pivot);float w=1.-q*v.z;at=P;away=w/max(q,1e-5);return vec4(S*v.xy+offset*w,Z.x*v.z+Z.y,w);}
`;
  let box,floor,sky,tree,hall,rotunda,corners=0,way=[],cube,plane,empty,wood,map,outer,area,trees=0,count=0,ready=false,busy=false;
  const names={},FLOOR='#0c080e';
  const find=(p,list)=>{const u={};for(const n of list)u[n]=g.getUniformLocation(p,n);return u};
  // Trees: close together outside the walls, scattered inside them, never on water, roads or roofs.
  function plant({riverLine,edge,project,scene},tall){
    let seed=77123;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const c=cos(TURN),s=sin(TURN),out=[];
    // the river as it is drawn, curves and all
    const pts=riverLine.map(p=>project(...p)),bank=[];
    let from=pts[0];
    for(let i=1;i<pts.length-1;i++){
      const a=pts[i],to=[(a[0]+pts[i+1][0])/2,(a[1]+pts[i+1][1])/2];
      for(let j=0;j<8;j++){const t=j/8,u=1-t;bank.push([u*u*from[0]+2*u*t*a[0]+t*t*to[0],u*u*from[1]+2*u*t*a[1]+t*t*to[1]])}
      from=to;
    }
    const CELL=40,grid=new Map();
    for(const p of bank){
      const X=Math.floor(p[0]/CELL),Y=Math.floor(p[1]/CELL);
      for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=(X+i)+'/'+(Y+j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(p)}
    }
    const wet=(u,v)=>(grid.get(Math.floor(u/CELL)+'/'+Math.floor(v/CELL))||[]).some(p=>(p[0]-u)**2+(p[1]-v)**2<30*30);
    const inside=(x,y)=>{
      let is=false;
      for(let i=0,j=edge.length-1;i<edge.length;j=i++){
        const [a,b]=edge[i],[d,e]=edge[j];
        if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)is=!is;
      }
      return is;
    };
    const near=(x,y,[a,b],[d,e])=>{
      const X=d-a,Y=e-b,t=clamp(((x-a)*X+(y-b)*Y)/(X*X+Y*Y));
      return Math.hypot(a+X*t-x,b+Y*t-y);
    };
    // lawns, courts, the sports ground
    const open=[[0,-100,36,138],[-42,-522,100,106],[133,-65,36,66],[-158,-275,16,41],[-158,-570,66,66],[0,0,90,40],[33,67,20,38],[-1.5,45,21,13]];
    const built=(x,y,m)=>open.some(([a,b,w,d])=>Math.abs(x-a)<w/2+m&&Math.abs(y-b)<d/2+m)||
      scene.blocks.some(b=>Math.abs(x-b.x)<b.w/2+m&&Math.abs(y-b.y)<b.d/2+m)||
      scene.roads.some(p=>p.some((q,i)=>i&&near(x,y,p[i-1],q)<m+3.4));
    const step=tall?14:11.5;
    for(let v=area[1];v<area[1]+area[3];v+=step*.70)for(let u=area[0];u<area[0]+area[2];u+=step){
      const a=u+(rand()-.5)*step*1.1,b=v+(rand()-.5)*step*.8,z=b/.68,x=a*c+z*s,y=-a*s+z*c,size=rand(),k=rand();
      if(wet(a,b))continue;
      if(inside(x,y)){
        // the way the camera comes in to the auditorium
        if(near(x,y,[62,-352],[102,-276])<17)continue;
        if(k<.52)continue;
        const m=2.6+size*2.2;
        if(built(x,y,m+1))continue;
        out.push(x,y,m,rand());
      }else{
        const m=5.4+size*size*4.6;
        if(scene.roads.some(p=>p.some((q,i)=>i&&near(x,y,p[i-1],q)<m+4)))continue;
        out.push(x,y,m,rand());
      }
    }
    return out;
  }
  async function build(source){
    if(busy)return;
    busy=true;
    const {soil,scene}=source;
    box=await program(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 a;layout(location=3)in vec2 b;
${VIEW}uniform float air;flat out vec3 N;flat out float kind,seed;out vec2 face;flat out vec2 span;
void main(){
 vec3 size=vec3(a.z,b.x*tall,a.w);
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
 o=keep(mix(c*(1.-.45*dusk),AIR*(.75+.25*N.y),f)*lit*close_in());
}`);
    floor=await program(`layout(location=0)in vec2 p;${VIEW}void main(){gl_Position=see(vec3(mix(-2200.,2200.,p.x),0.,mix(-2400.,3400.,p.y)));}`,`${LIB}
in vec3 at;in float away;uniform sampler2D soil,outer;uniform vec4 area;uniform vec2 way[14];uniform float air,lit,guide;out vec4 o;
void main(){
 vec2 m=vec2(at.x*${cos(TURN).toFixed(6)}-at.z*${sin(TURN).toFixed(6)},(at.x*${sin(TURN).toFixed(6)}+at.z*${cos(TURN).toFixed(6)})*.68);
 vec2 t=(m+vec2(${TEX[0]}.,${TEX[1]}.))/vec2(${TEX[2]}.,${TEX[3]}.);
 // the drawn campus, and the forest floor and rivers that carry on around it
 vec4 in4=texture(soil,t),out4=texture(outer,(m-area.xy)/area.zw);
 vec2 rim=min(t,1.-t);
 vec3 c=lin(mix(out4.rgb,in4.rgb,smoothstep(.0,.012,min(rim.x,rim.y))));
 // the drawn roads are lines of light from above, wet tarmac from the kerb
 c*=mix(1.,mix(.035,1.,smoothstep(8.,130.,away)),air);
 // pools of lamplight on it
 float along=(fract((at.x-4.)/14.+.5)-.5)*14.,side=min(abs(at.z+30.6),abs(at.z+23.4)),d2=along*along+side*side;
 float street=air*(1.-smoothstep(9.,14.,abs(at.z+27.)))*step(-60.,at.x)*step(at.x,200.);
 c+=vec3(.12,.050,.028)*street*exp(-d2*.075)*(.55+.45*vn(at.xz*7.))*(1.-.6*smoothstep(80.,220.,away));
 // dark paving round the building, its own light on it
 vec2 yard=(at.xz-vec2(64.,-352.))/vec2(1.,.8);
 c=mix(c,vec3(.0042,.0030,.0050)*(.8+.4*vn(at.xz*3.))+vec3(.030,.014,.008)*exp(-dot(yard-vec2(0.,3.),yard-vec2(0.,3.))*.004),dusk*.93*(1.-smoothstep(45.,120.,length(yard))));
 // the way to the auditorium, lit up
 if(guide>.001){
  float near=1e4;
  for(int i=1;i<14;i++){vec2 a=way[i-1],b=way[i]-a,p=at.xz-a;near=min(near,length(p-b*clamp(dot(p,b)/max(dot(b,b),1e-4),0.,1.)));}
  float w=fwidth(near)*.7;
  c+=guide*(lin(vec3(1.,.16,.45))*(1.6*(1.-smoothstep(.9-w,.9+w,near))+.35*exp(-near*.42))+vec3(.9,.7,.75)*(1.-smoothstep(.22-w,.22+w,near)));
 }
 float f=air*(1.-exp(-away*.0060));
 o=keep(mix(c,AIR,f)*lit*close_in());
}`);
    sky=await program(`void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,1.,1.);}`,`${LIB}
uniform mat3 R;uniform vec2 S,offset;uniform float q,air,lit;out vec4 o;
void main(){
 vec2 n=gl_FragCoord.xy/view*2.-1.;vec3 d=normalize(vec3((n-offset)/S*q,-1.)*R);
 float e=d.y;
 vec3 c=vec3(.0004,.0002,.0004)+AIR*exp(-max(e,0.)*13.)+vec3(.0028,.0003,.0012)*exp(-max(e,0.)*3.4);
 vec3 s=d*46.,id=floor(s),f=fract(s)-.5;float k=h2(id.xy+id.z*17.3);
 vec3 jit=vec3(h2(id.yz+3.),h2(id.zx+5.),h2(id.xy+9.))-.5;f-=jit*.5;
 c+=vec3(1.,.86,.90)*step(.925,k)*exp(-dot(f,f)*230.)*(.08+.8*pow(h2(id.xz+id.y*7.),3.))*smoothstep(.04,.4,e);
 // the last of the light, over the trees round the auditorium
 vec3 late=mix(vec3(.042,.014,.024),vec3(.014,.0085,.026),smoothstep(0.,.16,e));late=mix(late,vec3(.0024,.0023,.0085),smoothstep(.08,.42,e));
 c=mix(c,late+c*.35,dusk);
 c+=(h2(gl_FragCoord.xy)-.5)*.0009;
 o=keep(mix(vec3(.00026,.00018,.00037),c,air)*lit*close_in());
}`);
    const common=['R','pivot','S','offset','Z','q','air','lit','tall','AIR','dusk','view'];
    tree=await program(`layout(location=0)in vec2 p;layout(location=1)in vec4 a;
${VIEW}out vec2 u;flat out float seed;
void main(){
 vec3 P=vec3(a.x,a.z*1.12,a.y);
 vec3 v=R*(P-pivot);v.xy+=p*a.z*vec2(1.,1.18);
 float w=1.-q*v.z;at=P;away=w/max(q,1e-5);u=p;seed=a.w;
 // none so near the lens that it fills it
 // none so near the lens that it fills it: those shrink out of the way
 float room=q>1e-5?smoothstep(5.,26.,away):1.;v.xy-=p*a.z*vec2(1.,1.18)*(1.-room);
 gl_Position=room<=0.?vec4(2.,2.,2.,1.):vec4(S*v.xy+offset*w,Z.x*v.z+Z.y,w);
}`,`${LIB}
in vec2 u;in vec3 at;in float away;flat in float seed;uniform float air,lit;uniform sampler2D leaves;out vec4 o;
void main(){
 // eight crowns, drawn once: how each is lit, its fine leaves, and where it ends
 float n8=floor(seed*7.999);
 vec4 t=texture(leaves,vec2((n8+clamp(u.x*.5+.5,.01,.99))*.125,u.y*.5+.5));
 if(t.a<.5)discard;
 float k=t.r*1.25,l=t.g,low=smoothstep(-.95,.55,u.y);
 vec3 dark=lin(mix(vec3(.070,.040,.075),vec3(.095,.045,.080),seed)),bright=lin(mix(vec3(.33,.17,.29),vec3(.50,.22,.34),fract(seed*73.)));
 vec3 col=mix(dark,bright,k*low*low)*mix(.45,1.,low);
 col+=lin(vec3(.95,.45,.62))*pow(k,3.)*low*.10;
 col=mix(col,dark*.5,t.b);
 float f=air*(1.-exp(-away*.0052));
 // by the door the leaves are green again, with lamplight in them
 col=mix(col,vec3(dot(col,vec3(.5,.4,.1)))*mix(vec3(.62,.80,.62),vec3(1.5,1.02,.55),k*step(.6,l))*.75,dusk*.88);
 o=keep(mix(col,AIR,f)*lit*close_in());
}`);
    // The auditorium itself, in the measures of the one that is painted at the door.
    hall=await program(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 f;
${VIEW}out vec3 N;out vec2 face;flat out float kind;
void main(){N=n;face=f.xy;kind=f.z;gl_Position=see(vec3(p.x,p.y*tall,p.z));}`,`${LIB}
in vec3 at;in float away;in vec3 N;in vec2 face;flat in float kind;uniform mat3 R;uniform float air,lit;uniform float opening;uniform sampler2D sign;out vec4 o;
#define C(r,g,b) lin(vec3(r,g,b)/255.)
#define IN(v,a,b,w) (smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)))
void main(){
 float u=face.x,h=face.y;vec2 e=fwidth(face)*.6+1e-4;vec3 c;
 float side=dot(normalize(N.xz+1e-5),normalize(vec2(R[0][2],R[2][2])));
 vec3 cream=mix(C(150.,112.,92.),C(232.,204.,164.),.5+.5*sin(h*1.9));
 if(kind<.5){
  // a bay: base, glazing behind a cross brace, ribbed cladding, coping
  c=mix(C(80.,38.,54.),C(186.,104.,106.),smoothstep(0.,3.4,h));
  vec3 clad=mix(C(182.,94.,100.),C(110.,52.,66.),smoothstep(7.6,10.9,h));
  clad*=1.-.30*IN(fract(u*24.),.0,.22,e.x*24.)*(1.-smoothstep(.2,.8,e.x*24.));
  c=mix(c,clad,smoothstep(7.3-e.y,7.3+e.y,h));
  vec3 pane=mix(C(20.,22.,38.),C(112.,90.,116.),smoothstep(3.7,6.2,h)*(1.-.6*smoothstep(6.2,7.3,h)));
  float m=IN(fract(u*4.+.5),.45,.55,e.x*4.)+IN(h,4.70,4.80,e.y)+IN(h,6.15,6.25,e.y);
  c=mix(c,mix(pane,C(10.,9.,18.),min(1.,m)),IN(h,3.63,7.33,e.y));
  // Cast the projecting frame's shadow onto the recessed glass.
  float diagonal=min(abs(h-mix(3.94,6.96,u)),abs(h-mix(6.96,3.94,u)));
  c*=1.-.52*(1.-smoothstep(.3,.56,diagonal))*IN(h,3.6,7.5,e.y);
  c*=.58+.42*smoothstep(0.,.15,min(u,1.-u));
  c*=.65+.35*smoothstep(0.,.38,abs(h-7.16));
  c+=C(255.,169.,92.)*.29*exp(-h*.75-abs(u-.09)*9.);
  c=mix(c,C(196.,122.,118.),smoothstep(10.72-e.y,10.72+e.y,h));
  c+=C(255.,151.,97.)*.16*exp(-pow((u-.24)*3.,2.)-pow(h-3.1,2.)*.5);
  c*=1.-(.17+.66*(1.-max(0.,side)));
 }else if(kind<1.5){
  float k=clamp(.5+face.x*.030+face.y*.022,0.,1.);
  c=mix(mix(C(160.,107.,115.),C(240.,191.,173.),smoothstep(0.,.42,k)),C(112.,58.,78.),smoothstep(.42,1.,k));
  c*=1.-.22*(1.-smoothstep(.03,.03+e.x*2.,abs(fract(face.x*.22)-.5)));
 }else if(kind<2.5){
  c=mix(C(62.,24.,40.),C(168.,84.,98.),smoothstep(0.,7.,h));
  c*=1.-.45*(1.-max(0.,side));
 }else if(kind<3.5){
  c=mix(C(96.,58.,50.),C(222.,168.,114.),smoothstep(0.,2.4,h))*mix(1.,.72,smoothstep(2.6,3.9,h));
  c=mix(c,C(188.,110.,112.),1.-IN(h,.66,3.55,e.y));
  c=mix(c,C(255.,240.,199.),texture(sign,vec2(u,1.-clamp((h-1.3)/1.6,0.,1.))).r);
 }else if(kind<4.5){
  c=mix(C(24.,14.,22.),C(120.,62.,60.),exp(-pow(abs(abs(u)-1.2)*1.3,2.))*.7);
  float edge=abs(u)-opening;
  float reflection=abs(fract((edge+.12*h)*1.7)-.5);
  c+=C(159.,126.,154.)*.13*(1.-smoothstep(.02,.14,reflection))*IN(h,.26,3.43,e.y);
  c+=C(255.,151.,79.)*.52*exp(-abs(h-3.4)*3.5)*(.65+.35*cos(u*6.283));
  float handle=IN(edge,.14,.20,e.x)*IN(h,1.2,2.25,e.y);
  float trim=IN(edge,-.03,.03,e.x)*IN(h,.26,3.43,e.y);
  c=mix(c,C(226.,174.,130.),max(handle,trim)*IN(abs(u),0.,2.04,e.x));
  c+=C(255.,185.,113.)*.55*IN(abs(u),2.16,2.58,e.x);
 }else if(kind<5.5){
  c=mix(C(120.,54.,69.),C(27.,22.,36.),smoothstep(4.1,4.36,h));
 }else if(kind<6.5){
  // Raised concrete, with a narrow highlight along the upper arris.
  c=cream*(.68+.32*max(0.,side));
  c+=C(255.,222.,178.)*.23*smoothstep(.84,1.,u);
 }else if(kind<7.5){
  c=C(101.,67.,65.);
 }else if(kind<8.5){
  c=mix(C(84.,39.,54.),C(213.,131.,113.),smoothstep(10.98,11.34,h));
 }else if(kind<9.5){
  c=mix(C(64.,43.,51.),C(135.,102.,92.),step(.5,N.y));
 }else if(kind<10.5){
  c=C(255.,206.,140.)*1.5;
 }else{
  vec2 fan=vec2((u-.71)*2.,h-7.85);
  float vents=IN(u,.06,.43,e.x)*IN(h,7.38,8.26,e.y)*smoothstep(.28,.6,fract(h*6.));
  c=mix(C(119.,99.,98.),C(36.,32.,43.),max(vents,1.-smoothstep(.37,.43,length(fan))));
 }
 float f=air*(1.-exp(-away*.0040));
 o=keep(mix(c,AIR,f)*lit*close_in());
}`);
    names.tree=find(tree,[...common,'leaves']);
    // Draw the eight crowns.
    const crown=await program(`out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}`,`${LIB}
in vec2 uv;out vec4 o;
void main(){
 float seed=(floor(uv.x*8.)+.37)*.125;vec2 u=vec2(fract(uv.x*8.),uv.y)*2.-1.;
 vec2 c=(u-vec2(0.,.14))/vec2(.90,.82);
 float n=vn(u*2.6+seed*71.),m=vn(u*6.5+seed*37.),l=vn(u*15.+seed*13.);
 float d=length(c)+(n-.5)*.52+(m-.5)*.20;
 float trunk=step(abs(u.x),.05)*step(u.y,-.4)*step(-.98,u.y);
 // lumps of leaves, each catching the light on its upper left
 vec3 N=normalize(vec3(c+(vec2(m,vn(u*6.5+seed*37.+9.))-.5)*1.5,sqrt(max(0.,1.-min(1.,d*d)))+.15));
 float k=max(0.,dot(N,normalize(vec3(-.52,.70,.42))))*(.50+.75*l);
 float leaf=1.-smoothstep(.90,.96,d);
 o=vec4(k*.8,l,(1.-leaf)*trunk,max(leaf,trunk)*step(max(abs(u.x),abs(u.y)),.985));
}`);
    const foliage=g.createTexture(),press=g.createFramebuffer();
    g.activeTexture(g.TEXTURE8);g.bindTexture(g.TEXTURE_2D,foliage);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,2048,256,0,g.RGBA,g.UNSIGNED_BYTE,null);
    g.bindFramebuffer(g.FRAMEBUFFER,press);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,foliage,0);
    g.viewport(0,0,2048,256);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(crown);g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3);
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(press);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
    g.useProgram(tree);g.uniform1i(names.tree.leaves,8);
    names.box=find(box,common);names.floor=find(floor,[...common,'soil','outer','area','way','guide']);names.sky=find(sky,common);names.hall=find(hall,[...common,'sign','opening']);
    g.useProgram(floor);g.uniform1i(names.floor.soil,5);g.uniform1i(names.floor.outer,6);

    const wide=min(2400,g.getParameter(g.MAX_TEXTURE_SIZE)),flat=document.createElement('canvas');
    flat.width=wide;flat.height=Math.round(wide*TEX[3]/TEX[2]);
    const pen=flat.getContext('2d');
    pen.fillStyle=FLOOR;pen.fillRect(0,0,flat.width,flat.height);
    pen.drawImage(soil,0,0,flat.width,flat.height);
    map=g.createTexture();
    g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,map);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,flat);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
    // What lies beyond the drawn campus, in the map's own projection.
    const tall=innerHeight>innerWidth*.9;
    area=tall?[-640,-900,1560,3100]:[-820,-700,2320,1240];
    const wild=document.createElement('canvas'),fit=min(1.5,g.getParameter(g.MAX_TEXTURE_SIZE)/max(area[2],area[3]));
    wild.width=Math.round(area[2]*fit);wild.height=Math.round(area[3]*fit);
    const w2=wild.getContext('2d');
    w2.fillStyle=FLOOR;w2.fillRect(0,0,wild.width,wild.height);
    w2.scale(fit,fit);w2.translate(-area[0],-area[1]);w2.lineCap=w2.lineJoin='round';
    source.paintRiver(w2);
    outer=g.createTexture();
    g.activeTexture(g.TEXTURE6);g.bindTexture(g.TEXTURE_2D,outer);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,wild);g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
    for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
    g.activeTexture(g.TEXTURE5);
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
    const blocks=scene.blocks.filter(b=>!b.birla);
    buffer([...blocks.map(b=>[b.x,b.y,b.w,b.d,b.z,b.type||0]),...lamps].flat());
    g.vertexAttribPointer(2,4,g.FLOAT,false,24,0);g.enableVertexAttribArray(2);g.vertexAttribDivisor(2,1);
    g.vertexAttribPointer(3,2,g.FLOAT,false,24,16);g.enableVertexAttribArray(3);g.vertexAttribDivisor(3,1);
    count=blocks.length+lamps.length;
    plane=g.createVertexArray();g.bindVertexArray(plane);
    buffer([0,0,0,1,1,0,1,1]);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.enableVertexAttribArray(0);
    const site=scene.blocks.find(b=>b.birla)||{x:64,y:-360};
    {
      const mesh=[],rim=(i,r=1)=>[13.6*sin(i*.36)*r,10.8*cos(i*.36)*r];
      const put=(x,h,y,n,a,b,kind)=>mesh.push(site.x+x,h,site.y+y,...n,a,b,kind);
      const wall=([a,b],[c,d],lo,hi,kind,u=0,v=1)=>{
        const l=Math.hypot(c-a,d-b)||1,n=[(b-d)/l,0,(c-a)/l].map((k,_,all)=>k*(all[0]*(a+c)+all[2]*(b+d)<0?-1:1));
        for(const [x,y,h,s] of [[a,b,lo,u],[c,d,lo,v],[c,d,hi,v],[a,b,lo,u],[c,d,hi,v],[a,b,hi,u]])put(x,h,y,n,s,h,kind);
      };
      const lid=(points,h,kind)=>{for(let i=1;i<points.length-1;i++)for(const [x,y] of [points[0],points[i],points[i+1]])put(x,h,y,[0,1,0],x,y,kind)};
      // Extrude a sloping beam along a bay. Heights refer to its centreline.
      function beam(a,b,lo,hi,width,depth,kind=6){
        const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
        const nx=-dy/l,ny=dx/l;
        const quad=(p,q,r,s,material)=>{
          for(const v of [p,q,r,p,r,s])put(...v,[nx,0,ny],(v[1]-(v[0]===p[0]&&v[2]===p[2]?lo:hi))/width+.5,v[1],material);
        };
        const section=([x,y],h)=>{
          const p=[x,h-width/2,y],q=[x,h+width/2,y];
          return [p,q,[x-nx*depth,q[1],y-ny*depth],[x-nx*depth,p[1],y-ny*depth]];
        };
        const [p,q,r,s]=section(a,lo),[t,u,v,w]=section(b,hi);
        quad(p,t,u,q,kind);quad(q,u,v,r,kind);quad(s,w,t,p,7);
        quad(p,q,r,s,7);quad(t,u,v,w,7);
      }
      function brace(a,b,lo,hi){
        beam(a,b,lo,hi,.59,.19);
        beam(a,b,hi,lo,.59,.19);
      }
      function block(x,y,w,d,lo,hi,kind){
        const corners=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
        for(let i=0;i<4;i++)wall(corners[i],corners[(i+1)%4],lo,hi,kind);
        lid(corners,hi,kind===11?9:kind);
      }
      for(let i=0;i<=12;i++){
        wall(rim(i-.5,1.01),rim(i+.5,1.01),0,11.32,0);
        const a=rim(i-.5,1.032),b=rim(i+.5,1.032);
        brace(a,b,4.04,7.1);
        for(const h of [3.78,7.39])beam(a,b,h,h,.42,.28);
        const [x,y]=rim(i-.5,1.026);
        block(x-.18,y-.18,.36,.36,0,11.05,6);
        wall(rim(i-.5,1.035),rim(i+.5,1.035),10.96,11.34,8);
      }
      wall(rim(12.5),rim(-.5),0,11.32,2);
      lid(Array.from({length:14},(_,i)=>rim(i-.5,1.035)),11.34,1);
      const [cutX,cutY]=rim(-.5),deck=-11.27;
      wall([deck,5.15],[deck,cutY],0,7.26,2);wall([deck,cutY],[cutX,cutY],0,7.26,2);wall([deck,cutY+.08],[cutX,cutY+.08],0,7.33,5);
      lid([[deck,5.15],[cutX,5.15],[cutX,cutY],[deck,cutY]],7.23,1);
      const mid=(deck+cutX)/2;
      for(const x of [deck,mid]){
        brace([x,cutY+.31],[x+mid-deck,cutY+.31],4.61,6.96);
        block(x-.14,cutY,.28,.37,4.25,7.34,6);
      }
      beam([deck,cutY+.35],[cutX,cutY+.35],7.17,7.17,.33,.34);
      for(let i=0;i<2;i++)block(deck+1.35+i*2.3,7.1,2.06,2.19,7.24,8.43,11);
      // Broad stone steps and recessed downlights under the entrance canopy.
      for(let i=0;i<4;i++){
        const h=.24-i*.06,d=12+i*.32;
        block(-3.72, i?d-.32:10.85,7.44,i?.32:1.15,h-.06,h,9);
        wall([-3.72,d+.005],[3.72,d+.005],h-.018,h,10);
      }
      block(-2.87,10.33,5.74,1.79,3.48,3.85,7);
      for(let i=-2;i<=2;i++)block(i-.07,11.79,.14,.14,3.425,3.48,10);
      wall([-12.09,12.22],[-12.09,12.47],0,3.89,2);wall([-12.09,12.47],[-3.21,11.55],0,3.89,3);
      wall([-2.6,11.05],[2.6,11.05],0,3.6,4,-2.6,2.6);
      wall([-2.87,12.13],[2.87,12.13],3.48,3.86,6);lid([[-2.87,10.33],[2.87,10.33],[2.87,12.12],[-2.87,12.12]],3.86,1);
      rotunda=g.createVertexArray();g.bindVertexArray(rotunda);buffer(mesh);corners=mesh.length/9;
      for(let i=0;i<3;i++){g.vertexAttribPointer(i,3,g.FLOAT,false,36,i*12);g.enableVertexAttribArray(i)}
      const board=document.createElement('canvas');board.width=1024;board.height=184;
      const ink=board.getContext('2d');ink.fillStyle='#000';ink.fillRect(0,0,1024,184);
      ink.fillStyle='#fff';ink.font='600 82px "Clash Display", sans-serif';ink.textAlign='center';ink.textBaseline='middle';
      ink.setTransform(1024*.872/ink.measureText('GP BIRLA AUDITORIUM').width,0,0,1.25,512,92);ink.fillText('GP BIRLA AUDITORIUM',0,0);
      const name=g.createTexture();g.activeTexture(g.TEXTURE7);g.bindTexture(g.TEXTURE_2D,name);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,board);g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
      for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
      g.useProgram(hall);g.uniform1i(names.hall.sign,7);
      const c=cos(TURN),s=sin(TURN);
      way=(source.paths?.gp?.pts||[]).slice(0,14).map(([u,v])=>[u*c+v/.68*s,-u*s+v/.68*c]);
      while(way.length&&way.length<14)way.push(way.at(-1));
    }
    const grove=plant(source,tall);
    for(let i=0;i<16;i++)grove.push(site.x+3.9+i*.68,site.y+11.6-i*i*.025,.42+(i*7%5)*.07,(i*.37)%1);
    trees=grove.length/4;
    // nearest first, as the map and the flight see them: what they hide is never shaded
    const near=[];for(let i=trees-1;i>=0;i--)near.push(...grove.slice(i*4,i*4+4));
    wood=g.createVertexArray();g.bindVertexArray(wood);
    buffer([-1,-1,1,-1,-1,1,1,1]);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.enableVertexAttribArray(0);
    buffer(near);g.vertexAttribPointer(1,4,g.FLOAT,false,0,0);g.enableVertexAttribArray(1);g.vertexAttribDivisor(1,1);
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
  // The open map seen flat, u by v of its units around a point: for a picture of it.
  const flat=(x,y,u,v)=>{
    const z=y/.68,c=cos(TURN),s=sin(TURN);
    return {R:turned(TURN,LEAN),q:0,pivot:[x*c+z*s,0,-x*s+z*c],S:[2/u,2/v],off:[0,0],rise:1,eye:null};
  };
  // On the way to the auditorium: the painter's own camera. It measures distance along the ground.
  function follow({p,view:c,x,y,opening},w,h){
    const lean=min(.999,c.slope),flat=Math.sqrt(1-lean*lean),tall=c.up/flat,R=turned(c.yaw,Math.asin(lean));
    const late=ease(.17,.345,p),still=R.slice();
    R[2]=sin(c.yaw);R[5]=0;R[8]=cos(c.yaw);
    return {R,opening,sky:still,q:c.depth,pivot:[x,c.targetZ*tall,y+c.targetY],S:[2*c.z/w,2*c.z/h],off:[2*c.X/w-1,1-2*c.Y/h],rise:1,eye:null,
      tall,air:ease(.05,.7,c.turn),dusk:late,haze:NIGHT.map((n,i)=>mix(n,[.0090,.0050,.0095][i],late)),
      guide:ease(0,.05,p)*(1-ease(.2,.31,p))};
  }
  // The 7, hung in the same air. Its own camera at rest and this one agree at v=0.
  function hang(cam,last){
    const m=last.yaw-WEST,c=cos(m),s=sin(m),spin=([x,y,z])=>[c*x-s*z,y,s*x+c*z],e=spin(last.eye);
    const mid=HIGH.map((n,i)=>n-K*e[i]),R=cam.R,d=mid.map((n,i)=>(n-cam.eye[i])/K);
    const by=(x,y,z)=>[R[0]*x+R[3]*y+R[6]*z,R[1]*x+R[4]*y+R[7]*z,R[2]*x+R[5]*y+R[8]*z];
    return {R:[...by(c,0,s),...by(0,1,0),...by(-s,0,c)],place:by(...d),scale:[cam.S[0]/cam.q,cam.S[1]/cam.q]};
  }
  function draw(cam,v,w,h){
    const near=cam.q>1e-4?min(1/cam.q-.7,2800):2800,far=-2200;
    const a=1-near*cam.q,b=1-far*cam.q,A=(a+b)/(far-near),B=b-A*far;
    const air=cam.air??1-ease(.30,.95,cam.rise),tall=cam.tall||TALL,haze=cam.haze||NIGHT,lit=ease(0,.13,v);
    const put=(p,u)=>{
      g.useProgram(p);
      g.uniformMatrix3fv(u.R,false,cam.R);g.uniform3fv(u.pivot,cam.pivot);g.uniform2fv(u.S,cam.S);g.uniform2fv(u.offset,cam.off);
      g.uniform2f(u.Z,A,B);g.uniform1f(u.q,cam.q);g.uniform1f(u.air,air);g.uniform1f(u.lit,lit);g.uniform1f(u.tall,tall);g.uniform3fv(u.AIR,haze);g.uniform1f(u.dusk,cam.dusk||0);g.uniform2f(u.view,w,h);
    };
    g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
    put(sky,names.sky);if(cam.sky)g.uniformMatrix3fv(names.sky.R,false,cam.sky);g.bindVertexArray(empty);g.drawArrays(g.TRIANGLES,0,3);
    g.enable(g.DEPTH_TEST);
    g.activeTexture(g.TEXTURE5);g.bindTexture(g.TEXTURE_2D,map);
    g.activeTexture(g.TEXTURE6);g.bindTexture(g.TEXTURE_2D,outer);
    put(box,names.box);g.bindVertexArray(cube);g.drawArraysInstanced(g.TRIANGLES,0,30,count);
    put(hall,names.hall);g.uniform1f(names.hall.opening,cam.opening||0);g.bindVertexArray(rotunda);g.drawArrays(g.TRIANGLES,0,corners);
    put(tree,names.tree);g.bindVertexArray(wood);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,trees);
    put(floor,names.floor);g.uniform4fv(names.floor.area,area);g.uniform1f(names.floor.guide,way.length?cam.guide||0:0);if(way.length)g.uniform2fv(names.floor.way,way.flat());g.bindVertexArray(plane);g.drawArrays(g.TRIANGLE_STRIP,0,4);
    g.bindVertexArray(null);
    // the 7 hangs in front of all of it, with a depth of its own; its stars go behind the roofs
    cam.skyline?.();
    g.clear(g.DEPTH_BUFFER_BIT);
  }
  return {build,camera,hang,draw,flat,follow,get ready(){return ready}};
};
}
