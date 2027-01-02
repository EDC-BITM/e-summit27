export function initAuditorium(session) {
const { clearTimeout, setTimeout, makeWorld } = session;
/* A reversible shot from the atlas into GP Birla Auditorium, back through the same
   doors, and out to the Earth. The house, campus and globe share one
   sticky canvas. All cues use measured layout and native scroll distance. */
function auditoriumScene(){
  'use strict';
  const {min,max,abs,sqrt,exp}=Math;
  const q=s=>document.querySelector(s);
  const rail=document.createElement('div'),screen=document.createElement('canvas');
  rail.className='hall-rail';rail.setAttribute('aria-hidden','true');
  rail.append(screen);q('#speakers').before(rail);
  session.cleanup(()=>rail.remove());
  const engine=sceneEngine(screen);
  const show=q('.cast'),track=q('.track'),gallery=q('.gallery');
  const cap=t=>max(0,min(1,t));
  const smooth=(a,b,v)=>{const n=cap((v-a)/(b-a));return n*n*(3-2*n)};
  let W,H,k=1,from,end,start,baseLine,topLine,measure,t=-1,prevY=-1,settling=false,layout;
  let depart,landAt,foot,journey,exit=0,prepared=false;
  let gridOpen=false,high=1,low=1,polish=0,seal=0,colour=0,turning=false;
  // A critically damped spring is independent of frame rate. Only request
  // frames while the pointer, the camera or the highlight is moving.
  let pointer=null;
  const yaw={v:0,x:0},pitch={v:0,x:0},light={v:0,x:0};
  function aim(x,y){
    pointer=x==null?null:{x,y};
    if(!journey||t<2+journey.end-.31)return false;
    settling=true;
    return true;
  }
  function spring(axis,target,dt){
    const delta=axis.x-target,omega=20,decay=exp(-omega*dt);
    const j=axis.v+omega*delta;
    axis.x=target+(delta+dt*j)*decay;
    axis.v=(axis.v-omega*dt*j)*decay;
    if(abs(axis.x-target)<.00065&&abs(axis.v)<.013){
      axis.x=target;axis.v=0;
    }else settling=true;
  }
  function relax(){
    yaw.x=yaw.v=pitch.x=pitch.v=light.x=light.v=0;
  }
  // While the camera holds on the gallery the browser keeps it still. Undoing each
  // scroll step from here instead arrives a frame late and makes the portraits shake.
  const act=q('#speakers');
  let held=false,box;
  function hold(on){
    if(on===held)return;
    held=on;
    act.style.height=on?box.room+'px':'';
    show.style.position=on?'fixed':'';
    for(const side of ['top','left','width'])show.style[side]=on?box[side]+'px':'';
  }
  function density(scale){k=scale}
  function fit(plan){
    layout=plan;
    const {w,h,top,end:eventsLanding,over}=plan;
    W=w;H=h;
    // The events stay where they are while the camera sets off: the map must not slide under it.
    measure=y=>plan.my-eventsLanding-min(over,max(0,y-eventsLanding));
    from=eventsLanding+over+.03*H;
    end=top(q('#speakers'))-max(0,88-min(.05*h,64));
    landAt=top(q('#venue'))-max(0,88-min(.05*h,64));
    foot=top(q('.venue-info'))-landAt;
    // Use measured positions: expanded answers, the sponsors and the
    // last line of Contact all have variable heights.
    const footer=q('#contact'),bottomY=top(footer)+footer.offsetHeight;
    const span=n=>(top(q(n))-landAt)/H;
    journey={clearing:span('.earth-turn'),
      end:(bottomY-H-landAt)/H,label:span('#contact .kicker'),contact:span('#contact')};
    const textEdge=max(.018,journey.label-journey.end)*H;
    const clearance=min(80,H*.19);
    journey.finalY=max((clearance+textEdge)*.5,textEdge*.559);
    journey.finalR=min(max(16,(textEdge-clearance)*.424),textEdge*.333,W*.28,164)*248/262;
    const place=show.getBoundingClientRect();
    box={room:act.getBoundingClientRect().height,top:top(show)-end,left:place.left,width:place.width};
    depart=max(end+.135*H,top(show)+show.offsetHeight-H*.87);
    high=min(1.65,max(devicePixelRatio,1),sqrt(1610000/(W*H)));
    low=min(high,sqrt((W<600?337000:595000)/(W*H)));
    if(!k||prevY<0||k>high||t===0)density(high);
    topLine=(track.offsetHeight?top(track):top(gallery))-end;
    baseLine=topLine+(track.offsetHeight||H*.39);
    gridOpen=!track.offsetHeight;
    const railY=from-top(q('.chapters'));
    rail.style.top=railY+'px';
    rail.style.height=(bottomY-from)+'px';engine.screen.style.height=h+'px';
    start=null;prevY=-1;
  }
  function draw(y,dt,initial){
    const raw=y>=landAt?2+min(journey.end,(y-landAt)/H):
      y<=end?cap((y-from)/(end-from)):1+cap((y-depart)/(landAt-depart));
    const snap=initial||t<0||abs(raw-t)>.31||y<from-16;
    const closing=smooth(journey.clearing+1,journey.clearing+1.78,raw);
    const slack=raw>=2?.091+.045*closing:.045;
    const rate=raw>=2?15-4*closing:12;
    // Keep wheel bursts from skipping the exterior blend in either direction.
    const exterior=min(t,raw)<.556&&max(t,raw)>.19;
    const limit=exterior?min(.025,dt*.55):Infinity;
    const next=raw+min(slack,max(-slack,(t-raw)*exp(-dt*rate)));
    const point=snap?raw:t+min(limit,max(-limit,next-t));
    const prev=t;
    t=abs(raw-point)<.0002?raw:point;
    exit=cap(t-1);settling=t!==raw;
    const distance=2+journey.end-t;
    const steering=distance<.31;
    if(steering){
      const approach=pointer?1:0;
      const x=pointer?(pointer.x-W*.5)/journey.finalR:0;
      const v=pointer?(pointer.y-journey.finalY)/journey.finalR:0;
      spring(yaw,approach*x/sqrt(1+x*x),dt);
      spring(pitch,approach*v/sqrt(1+v*v),dt);
      spring(light,approach,dt);
    }else if(light.x||light.v)relax();
    // The arrows are around the globe (see wrap in reflection.js). From here the rest plays by
    // itself, with no more scrolling: the finish turns into the logo, then the logo takes on its
    // real colours. Scrolling back up takes both away before the arrows unwind.
    const begin=journey.clearing-.34,wound=(t-2-begin)/max(1.15,journey.end-begin);
    const formed=wound>=.84,was=seal+colour;
    seal=min(cap(seal+(formed?dt/.8:-dt/.3)),smooth(.77,.84,wound));
    colour=min(cap(colour+(!formed?-dt/.3:seal===1?dt/2.3:0)),smooth(.79,.84,wound));
    turning=formed?colour<1:seal+colour>0;
    if(!initial&&t===prev&&(!t||y===prevY)&&!steering&&!turning&&seal+colour===was)return settling;
    prevY=y;
    if(initial||prev<2||t<2){
      hold(t>.689&&t<1.116&&(!gridOpen||y<end));
      if(!initial&&prev===1&&t===1)return settling;
      // Landing directly on Speakers or Venue can bypass both the campus
      // observer and the About flyover. Start building the shared atlas
      // before the camera turns back down the aisle.
      if(t>0&&!prepared){prepared=true;session.venueMap.auditorium();engine.warm()}
      session.venueMap.pause(t>.035);
      const title=smooth(.832,.982,t)*(1-smooth(.002,.071,exit));
      const lights=smooth(.757,.953,t)*(1-smooth(.005,.109,exit));
      if(gridOpen||initial){
        rail.classList.toggle('catalogue',gridOpen);
        rail.style.setProperty('--mask',gridOpen?smooth(.771,.916,t)*(1-smooth(0,.113,exit)):0);
      }
      layout.events.style.opacity=t>0?1-smooth(.008,.093,t):'';
      layout.events.style.pointerEvents=t>.079?'none':'';
      show.style.setProperty('--cue',lights);
      show.style.setProperty('--bill',title);
      show.style.pointerEvents=t<.913||exit>.058?'none':'';
      show.style.opacity=t<.692||exit>.11?'0':'';
      if(t===0){session.summitFlight={p:0};clearTimeout(polish);track.style.translate='';rail.style.opacity='0';start=null;return settling}
      rail.style.opacity='1';
    }
    // Only change drawing resolution when the measured frame budget is
    // repeatedly exceeded. Leave CSS size, text and pointer targets intact.
    const inMotion=t!==1&&t!==2&&t!==prev;
    if(inMotion&&layout.budget.busy)density(low);
    if(t===1||t===2||!inMotion&&!settling||t>=2+journey.end)density(high);
    const p=exit?cap(1-2.29*exit+1.097*exit*exit):t;
    const data=exit>.76?null:session.venueMap.auditorium();
    if(!start&&data)start=data.pose.slice();
    if(p>.748&&!gridOpen){
      const align=(H*(W<H*.88?.575:.602)-baseLine-stageUnit(W,H,p)*.17)*(1-smooth(.637,.926,p));
      track.style.translate=abs(align)<.05?'':'0 '+align.toFixed(2)+'px';
    }
    const job=exit>.76?{W,H,k,p,exit,foot,journey,travel:max(0,t-2)}:
      {W,H,k,p,exit,baseLine,start,base:data.base,mx:layout.mx,my:measure(min(y,from+H*.32)),foot};
    if(!exit&&start&&t<1){
      const c=Math.cos(.735),s=Math.sin(.735),{x,y:v}=data?.hall||{x:64,y:-360};
      job.ax=x*c-v*s;job.ay=(x*s+v*c)*.68-5.85*.8;
      const view=auditoriumFlight(t,job);
      const opening=1.99*smooth(.413,.531,t);
      // Cut only the moving doorway out of the campus canvas. Project the
      // glass edges with the same lens and pivot as the 3D hall.
      let clip='';
      if(opening>0&&t<.561){
        const {yaw,targetY,targetZ,depth,z,X,Y,slope,up}=view;
        const corner=(u,h)=>{
          const d=u*Math.sin(yaw)+(11.05-targetY)*Math.cos(yaw);
          const f=z/(1-depth*d);
          return (X+(u*Math.cos(yaw)-(11.05-targetY)*Math.sin(yaw))*f)+'px '+
            (Y+(d*slope-(h-targetZ)*up)*f)+'px';
        };
        const hole=[corner(-opening,3.43),corner(opening,3.43),corner(opening,.26),corner(-opening,.26)];
        clip='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+hole.join(',')+','+hole[0]+')';
      }
      session.summitFlight={p:t,view,x,y:v,opening,clip};
    }else session.summitFlight={p:1};
    if(steering&&light.x>0)job.aim={x:yaw.x,y:pitch.x,light:light.x};
    if(seal){job.seal=smooth(0,1,seal);job.colour=smooth(0,1,colour)}
    // nothing to paint while the 3D campus covers all of it
    job.interior=!exit&&t>=.38&&session.summitCovered;
    const covered=!exit&&t<.38&&session.summitCovered;
    if(!covered)engine.paint(job);
    clearTimeout(polish);
    if(k<high&&!settling&&!covered)polish=setTimeout(()=>{
      if(!settling&&t>0&&!document.hidden){density(high);engine.paint({...job,k:high})}
    },175);
    return settling||turning;
  }
  function reset(){
    clearTimeout(polish);
    engine.reset();pointer=null;relax();
    layout.events.style.opacity=layout.events.style.pointerEvents='';
    hold(false);
    show.style.opacity=show.style.pointerEvents='';
    track.style.translate='';
    show.style.removeProperty('--cue');show.style.removeProperty('--bill');
    session.venueMap.pause(false);t=prevY=-1;settling=turning=false;seal=colour=0;
  }
  // layout is measured with the gallery back in the page
  return {engine,fit,draw,reset,aim,free(){hold(false)},get opaque(){return t>.093&&!(gridOpen&&t>.77&&exit<.114)},get covers(){return t>.093&&t<.70||t>1.122&&t<1.827},get stageY(){return gridOpen?max(prevY,end):end},get settling(){return settling||turning}};
}

// The way from the open map to the auditorium's door, p from 0 to about .56. The painter of the
// building and the 3D campus both follow it, so that one can take over from the other mid-flight.
// X, Y: where the building's middle is on the screen. z: pixels to a unit there.
function auditoriumFlight(p,{W,H,start,base,mx,my,ax,ay}){
  const {min,max,exp,hypot}=Math,L=min(H,W*1.13);
  const cap=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t,zoom=(a,b,t)=>a*(b/a)**t;
  const smooth=(a,b,v)=>{const n=cap((v-a)/(b-a));return n*n*(3-2*n)};
  // gentle at both ends, and all of it at once: across, down and round
  const soft=(a,b,v)=>{const n=cap((v-a)/(b-a));return n*n*n*(n*(6*n-15)+10)};
  const travel=soft(0,.27,p),turn=soft(.075,.345,p),square=smooth(.345,.46,p);
  const yaw=.735*(1-turn)+.42*turn*(1-square),slope=.68*(1-turn)+.078*turn*(1-square),up=.8+.2*turn;
  const outside=hypot(start[0]-ax,start[1]-ay)*start[2]*base;
  const z0=base*start[2],z1=min(z0,min(W,H)*.56/max(1,hypot(start[0]-ax,start[1]-ay)));
  const init=zoom(z0,z1,smooth(0,.1,p)*smooth(L*.26,L*.8,outside));
  const front=min(W/30.3,H/16.1),framing=1.05;
  const z=zoom(init,front,soft(.015,.345,p))*zoom(1,framing,smooth(.3,.42,p))*
    zoom(1,max(W/3.55,H/3.25)*1.22/(front*framing),smooth(.385,.561,p));
  const X=mix(mx+(ax-start[0])*init,W*.5,travel)-1.65*z*turn*(1-square);
  const Y=mix(my+(ay-start[1])*init,H*(.516+.017*turn*(1-square)),travel);
  return {travel,turn,square,yaw,slope,up,z,X,Y,targetY:turn*10.8,targetZ:mix(5.85,1.96,smooth(.337,.45,p)),depth:turn*mix(.024,.056,square)};
}

function stageUnit(w,h,p){
  const a=Math.min(w/(w<h*.88?20:25),h/21);
  const b=Math.min(Math.max(w/19.7,Math.min(h*.066,w/10.6)),h*.085);
  const t=Math.max(0,Math.min(1,(p-.376)/.624));
  return a*(b/a)**(t*t*(3-2*t));
}

// This painter has no dependency on the document, event timing, or scrolling.
// The fallback and the offscreen implementation consume identical camera poses.
function scenePainter(screen){
  const {PI,min,max,cos,sin,abs,exp,hypot,round}=Math;
  const cap=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,v)=>{const n=cap((v-a)/(b-a));return n*n*(3-2*n)};
  const zoom=(a,b,t)=>a*(b/a)**t;
  const blank=()=>typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas');
  const g=screen.getContext('2d'),world=makeWorld();
  let W,H,C,L,baseLine,base,start,exit,mx,my,seats,mark,atlasScale,cs,sn;
  const project=(x,y,h=0)=>[x*cs-y*sn,(x*sn+y*cs)*.68-h*.8];
  let atlas={project,paintAtlas,angle:.735};
  cs=cos(.735);sn=sin(.735);
  function paintAtlas(ctx,image,x,y){
    const m=ctx.getTransform().inverse();
    if(!Number.isFinite(m.a))return;
    const a=m.a*ctx.canvas.width,b=m.b*ctx.canvas.width;
    const c=m.c*ctx.canvas.height,d=m.d*ctx.canvas.height;
    const sx=m.e-x,sy=m.f-y;
    const u=max(0,Math.floor((sx+min(0,a)+min(0,c))*atlasScale)-2);
    const v=max(0,Math.floor((sy+min(0,b)+min(0,d))*atlasScale)-2);
    const w=min(image.width,Math.ceil((sx+max(0,a)+max(0,c))*atlasScale)+2)-u;
    const h=min(image.height,Math.ceil((sy+max(0,b)+max(0,d))*atlasScale)+2)-v;
    if(w>0&&h>0)ctx.drawImage(image,u,v,w,h,x+u/atlasScale,y+v/atlasScale,w/atlasScale,h/atlasScale);
  }
  function grad(x,y,u,v,...inks){
    const a=g.createLinearGradient(x,y,u,v);
    inks.forEach((s,i)=>a.addColorStop(i/(inks.length-1),s));return a;
  }
  const bulbs=new Map();
  function glow(x,y,r,hue,strength=1,ry=r){
    if(strength<=.001||r<.25||ry<.25)return;
    if(x+r<0||x-r>W||y+ry<0||y-ry>H)return;
    let stamp=bulbs.get(hue);
    if(!stamp){
      stamp=blank();stamp.width=stamp.height=132;
      const b=stamp.getContext('2d'),a=b.createRadialGradient(66,66,0,66,66,66);
      a.addColorStop(0,hue);a.addColorStop(.32,hue+'63');a.addColorStop(1,hue+'00');
      b.fillStyle=a;b.fillRect(0,0,132,132);bulbs.set(hue,stamp);
    }
    const alpha=g.globalAlpha;
    g.globalAlpha=alpha*min(1,strength);
    g.globalCompositeOperation='lighter';g.drawImage(stamp,x-r,y-ry,r*2,ry*2);
    g.globalCompositeOperation='source-over';g.globalAlpha=alpha;
  }
  function path(points,fill,ink,size=1){
    g.beginPath();
    for(const p of points)g.lineTo(p[0],p[1]);
    if(fill){g.closePath();g.fillStyle=fill;g.fill()}
    if(ink){g.strokeStyle=ink;g.lineWidth=size;g.stroke()}
  }
  const line=(a,b,ink,size)=>path([a,b],null,ink,size);
  function oval(x,y,rx,ry,color,edge,stroke=1){
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*PI);
    if(color){g.fillStyle=color;g.fill()}
    if(edge){g.lineWidth=stroke;g.strokeStyle=edge;g.stroke()}
  }
  function light(x,y,r,a=1){
    glow(x,y,r*6,'#fe175c',.54*a);glow(x,y,r*1.9,'#ff789e',a);
    oval(x,y,max(.7,r*.43),max(.7,r*.32),'#fff2f3');
  }
  // Coordinates are local to GP Birla. At the start of the shot the lens
  // shares the exact projection, origin and zoom of the interactive atlas.
  let gardens=null,stone=null;
  function plantSprites(){
    if(gardens)return;
    let seed=27117;
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    gardens=[0,1,2].map(n=>{
      const a=blank();a.width=256;a.height=336;
      const b=a.getContext('2d');
      b.fillStyle='#201418';b.fillRect(125,140,7,196);
      for(let i=0;i<35;i++){
        const u=rng()*2-1;
        b.beginPath();b.moveTo(127,240+rng()*75);b.lineTo(126+u*74,85+rng()*117);
        b.strokeStyle='#281722';b.lineWidth=1+rng()*4;b.stroke();
      }
      for(let i=0;i<1300;i++){
        const angle=rng()*PI*2,r=Math.sqrt(rng());
        const dx=cos(angle)*r,dy=sin(angle)*r;
        const bend=sin(8*angle+n)*7+9*rng();
        const l=cap(.31-.56*dx-.23*dy+.55*(rng()-.5));
        b.fillStyle=['#090e16','#10151c','#192020','#262b28','#374036','#495241','#715737','#bf8951'][Math.min(7,Math.floor(l*l*6+rng()*1.85))];
        b.beginPath();b.ellipse(130+dx*(94+bend),136+dy*(107+bend),4+rng()*11,3+rng()*9,angle,0,PI*2);b.fill();
      }
      return a;
    });
    // Fine fixed texture keeps the architectural surfaces still during a hold.
    stone=blank();stone.width=stone.height=192;
    const b=stone.getContext('2d');
    for(let i=0;i<9200;i++){
      b.fillStyle=rng()>.5?'#ffe6c712':'#0a030c1d';
      b.fillRect(rng()*192,rng()*192,rng()*1.7,.58+rng());
    }
  }
  function approach(p,data){
    const {plate,soil,scene,project,angle,hall,woods}=data;
    const hx=hall?.x??64,hy=hall?.y??-360;
    const [ax,ay]=project(hx,hy,5.85);
    const route=exit?null:auditoriumFlight(p,{W,H,start,base,mx,my,ax,ay});
    const travel=exit?1-smooth(.403,.557,exit):route.travel;
    const turn=exit?smooth(.194,.353,p):route.turn,square=exit?smooth(.345,.454,p):route.square;
    const yaw=angle*(1-turn)+.42*turn*(1-square);
    const slope=.68*(1-turn)+.078*turn*(1-square),up=.8+.2*turn;
    const c=cos(yaw),s=sin(yaw);
    const outside=hypot(start[0]-ax,start[1]-ay)*start[2]*base;
    const z0=base*start[2],z1=min(z0,min(W,H)*.56/max(1,hypot(start[0]-ax,start[1]-ay)));
    const init=exit?min(W*.895/664,H*.96/535):zoom(z0,z1,smooth(.0,.087,p)*smooth(L*.26,L*.8,outside));
    const lift=max(0,(exit-.511)/.255);
    const front=min(W/30.3,H/16.1),framing=1.05;
    const z=route?route.z:exp(-5.9*lift*lift)*zoom(init,front,smooth(exit?.035:.076,.324,p))*
      zoom(1,framing,smooth(.279,.4,p))*
      zoom(1,max(W/3.55,H/3.25)*1.22/(front*framing),smooth(.375,.561,p));
    const pan=min(z,init*(1.85-.85*smooth(.418,.556,exit)));
    // A slight lateral track frames the low service wing before lining
    // up with the doorway. Keep the whole sign visible in portrait too.
    const X=route?route.X:C+(ax-125)*pan*(1-travel)-1.65*z*turn*(1-square);
    const Y=route?route.Y:mix(H*.516+(ay+113)*pan,H*(.516+.017*turn*(1-square)),travel);
    const targetY=turn*10.8,targetZ=route?route.targetZ:mix(5.85,1.96,smooth(.337,.45,p));
    const A=X+targetY*s*z,B=Y-(targetY*c*slope-targetZ*up)*z;
    const P=(x,v,b=0)=>[A+(x*c-v*s)*z,B+((x*s+v*c)*slope-b*up)*z];
    // with its forest the map is already there, the same as the one it takes over from
    const forest=woods&&!exit,ink=exit?1-smooth(.673,.747,exit):forest?1:smooth(.0,.075,p),dim=forest?smooth(0,.13,p):1;
    g.globalAlpha=ink;
    if(exit<=.50){g.fillStyle='#070609';g.fillRect(0,0,W,H)}
    glow(X,Y,L*.57,'#cc124a',.21*dim);
    if(plate&&p<.35){
      g.save();
      const [u,v]=project(hx,hy);
      const a=yaw-angle,ca=cos(a),sa=sin(a);
      g.translate(A,B);g.transform(ca*z,sa*slope*z,-sa*z/.68,ca*slope*z/.68,0,0);
      const paint=image=>data.paintAtlas(g,image,-332-u,-505-v);
      const side=exit?smooth(.156,.213,p):smooth(.10,.17,p);
      if(side>0){g.globalAlpha=side*(1-smooth(.245,.34,p));paint(soil)}
      if(forest){
        g.globalAlpha=1-smooth(.17,.26,p);
        g.drawImage(woods.image,woods.x-u,woods.y-v,woods.image.width/woods.scale,woods.image.height/woods.scale);
      }
      g.globalAlpha=ink*(1-side)*(1-.51*smooth(.553,.688,exit))*(forest?smooth(.05,.15,p):1);
      if(side<1){
        // The atlas has its own shaded base. Let the city lights come
        // through it as it becomes a luminous point on the hemisphere.
        if(exit>.55){
          paint(plate);
          g.globalCompositeOperation='lighter';
          g.globalAlpha=ink*smooth(.55,.69,exit)*.62;
          paint(plate);
        }else paint(plate);
      }
      g.restore();
    }
    if(p<.27&&scene&&data.paths?.gp&&exit<.607){
      const way=data.paths.gp.pts;
      const pts=way.map(([x,y])=>{
        const u=x*cos(angle)+y*sin(angle)/.68,v=-x*sin(angle)+y*cos(angle)/.68;
        return P(u-hx,v-hy,.3);
      });
      g.globalAlpha=ink*dim*(1-smooth(.182,.25,p))*(1-smooth(.51,.607,exit));
      for(const [color,width] of [['#f9116455',10],['#ff2271',3.3],['#fff5fb',1]])path(pts,null,color,width);
      for(let i=1;i<pts.length;i++){
        const [x,y]=pts[i-1],[a,b]=pts[i],step=48/max(hypot(a-x,b-y),1);
        for(let j=(p*28%1)*step;j<1;j+=step){
          const px=mix(x,a,j),py=mix(y,b,j);
          if(px>0&&py>0&&px<W&&py<H)light(px,py,2.35);
        }
      }
    }
    function block(x,y,w,d,h){
      const a=x-w*.5,b=x+w*.5,l=y-d*.5,r=y+d*.5;
      const left=P(a,r,h),front=P(b,r,h),right=P(b,l,h),back=P(a,l,h);
      const lo=P(a,r),hi=P(b,r),side=P(b,l);
      const edge='#f088ae5e';
      path([front,right,side,hi],grad(...right,...hi,'#ac586f','#53243d','#1c0e1b'),edge,.85);
      path([left,front,hi,lo],grad(...left,...hi,'#733349','#241222','#3b1327','#170b14'),edge,.78);
      path([back,right,front,left],grad(...back,...front,'#91627e','#572c50','#682941'),edge,.85);
      if(z>3){
        for(let level=1.35;level<h-.1;level+=2.6){
          g.setLineDash([z*.91,z*1.36]);
          line(P(a,r,level),P(b,r,level),'#ff98bc70',z*.65);
          line(P(b,r,level),P(b,l,level),'#ffacc49c',z*.65);g.setLineDash([]);
        }
      }
    }
    if(scene&&p>.178&&p<.342){
      g.globalAlpha=smooth(.178,.24,p)*(1-smooth(.255,.342,p));
      for(const b of scene.blocks){
        const x=b.x-hx,y=b.y-hy;
        if((abs(x)<14&&abs(y)<11)||hypot(x,y)>L/z*1.62+45)continue;
        const [u,v]=P(x,y,b.z*.5),r=(b.d+b.z+b.w)*z;
        if(u+r<0||v+r<0||u-r>W||v-r>H)continue;
        block(x,y,b.w,b.d,b.z);
      }
    }
    g.globalAlpha=ink*dim*(1-smooth(.50,.61,exit));
    const gloom=g.createRadialGradient(X,Y,L*.065,X,Y,L*.795);
    gloom.addColorStop(0,'#05030900');gloom.addColorStop(.53,'#0b040962');gloom.addColorStop(1,'#070509f7');
    g.fillStyle=gloom;g.fillRect(0,0,W,H);
    if(p>.145){
      const appear=smooth(.145,.212,p),dusk=smooth(.218,.32,p);
      if(!gardens)plantSprites();
      // A short perspective lens takes over from the isometric map. The
      // projected door centre stays on the optical axis throughout the push.
      const depth=turn*mix(.024,.056,square);
      const Q=(x,y,h=0)=>{
        const f=z/max(.28,1-depth*(x*s+(y-targetY)*c));
        return [X+(x*c-(y-targetY)*s)*f,Y+((x*s+(y-targetY)*c)*slope-(h-targetZ)*up)*f];
      };
      // Once the view is wholly inside the doorway skip the exterior pass.
      if(p>.49){
        const d=1.99*smooth(.413,.531,p);
        const l=Q(-d,10.92,3.43),r=Q(d,10.92,.26);
        if(l[0]<-1&&l[1]<-1&&r[0]>W+1&&r[1]>H+1){g.globalAlpha=1;theatre(p);return}
      }
      const stroke=(a,b,ink,w)=>line(a,b,ink,max(.42,w*z));
      const slab=(a,b,lo,hi,paint,edge,w)=>path([Q(...a,lo),Q(...b,lo),Q(...b,hi),Q(...a,hi)],paint,edge,w);
      const plane=(a,b,y,lo,hi,paint)=>slab([a,y],[b,y],lo,hi,paint);
      const horizontal=(a,b,y,d,h,paint)=>path([Q(a,y,h),Q(b,y,h),Q(b,d,h),Q(a,d,h)],paint);
      const zenith=(a,b,...colors)=>grad(0,Q(0,10.8,a)[1],0,Q(0,10.8,b)[1],...colors);
      const plant=(x,y,h,w,n)=>{
        const [a,b]=Q(x,y),r=w*z;
        if(a+r<0||a-r>W||b-h*z>H)return;
        oval(a,b,r*.65,r*.136,'#05060ab0');
        g.drawImage(gardens[n%3],a-r/2,b-h*z,r,h*z);
      };
      if(dusk>0){
        g.globalAlpha=dusk;
        // Dusk sky, trees and the forecourt come into focus as the camera descends.
        const ground=Q(0,10.8,0)[1],lineY=min(ground,H*1.6);
        g.fillStyle=grad(0,0,0,lineY,'#08091a','#28223e','#754054','#e48771');
        g.fillRect(0,0,W,H);
        glow(W*.23,lineY-L*.26,W*.57,'#fb7364',.38,L*.46);
        for(let i=0;i<48;i++){
          const k=i*79%47;
          const span=L*(.13+.084*sin(i*34));
          g.drawImage(gardens[i%3],(k/46)*W-span*.57,lineY-span*1.86-L*.057,span*1.83,span*2.04);
        }
        const floorY=ground-.12*L;
        g.fillStyle=grad(0,floorY,0,ground+.28*L,'#0c0b15','#261c26','#17131d','#090811');
        g.fillRect(0,floorY,W,H);
        for(let k=-26;k<=26;k++){
          const a=k*L*.047;
          line([C+a*.58,ground-.06*L],[C+a*2,H],'#bf819017',.92);
        }
        for(let i=0;i<21;i++){
          const y=ground+L*((i/21)**2*.53-.035);
          line([0,y],[W,y+sin(yaw)*.02*W],'#b37e9124',.85);
        }
        for(let i=-6;i<=6;i++){
          glow(...Q(i*2.9,11.5,-.38),z*.95,'#ff9358',.073,z*3.25);
        }
        for(let i=0;i<12;i++)plant((i%2?1:-1)*(11.8+(i*17%7)*2),1+i*.53,6.1+(i%4)*1.35,5+i%3,i);
      }
      g.globalAlpha=appear;
      // Project the contact shadow on the paving along the actual footprint.
      const edge=[];
      for(let j=0;j<=16;j++)edge.push(Q(14.4*sin(j*.22),11.5*cos(j*.22),-.10));
      edge.push(Q(-12.52,5.4,-.10),Q(-12.52,12.96,-.10),Q(-3.1,12.04,-.10));
      path(edge,'#050309b3');
      stroke(Q(-12.06,12.5,-.13),Q(-3.15,11.55,-.13),'#0e0910a0',.26);
      // The concrete ring is made up of faceted bays. Glazing, pilasters,
      // double-depth cross bracing, metal cladding and the coping project independently.
      const rim=(i,r=1)=>[13.6*sin(i*.36)*r,10.8*cos(i*.36)*r];
      const bays=[];
      for(let i=0;i<=8;i++){
        const side=i*.36;
        if(cos(side-yaw)<-.08)continue;
        bays.push({i,lit:cos(side-yaw)});
      }
      bays.sort((a,b)=>a.lit-b.lit);
      const cove=zenith(11.22,7.16,'#32131e','#773745','#b65e64','#82404b');
      const windows=zenith(7.62,3.63,'#111423','#454560','#77617a','#27263a','#101020');
      const cream=zenith(10.5,3.51,'#7a5349','#e6c5a0','#b9977d','#ecd3a2');
      const [cutX,cutY]=rim(-.5),back=rim(12.5);
      const roofPitch=slope-depth*up*(11.34-targetZ)/(1+depth*targetY*c);
      if(p<.495){
        // The taller hall ends at the pilaster by the door. Behind the
        // projecting sign is a lower, open plant deck with two cross bays.
        slab(back,[cutX,cutY],0,11.32,zenith(11.34,1,'#502636','#541f30','#190f1d'));
        slab(back,[cutX,cutY],10.72,11.34,'#71414c');
        stroke(Q(...back,11.34),Q(cutX,cutY,11.34),'#d78e82',.035);
        const deck=-11.27;
        slab([deck,5.15],[deck,cutY],0,7.26,'#452138');
        plane(deck,cutX,cutY,0,4.69,zenith(5,0,'#934957','#793944','#35142b'));
        plane(deck,cutX,7.08,4.37,7.18,'#100f1a');
        horizontal(deck,cutX,5.15,cutY,7.23,zenith(8.2,6.5,'#b19b91','#311d28'));
        for(let n=0;n<2;n++){
          const u=deck+1.35+n*2.3,v=u+2.06;
          slab([v,7.1],[v,9.29],7.28,8.43,'#352e38');
          if(slope>depth*up*(8.43-targetZ)/(1+depth*targetY*c))
            horizontal(u,v,7.1,9.29,8.43,'#877976');
          plane(u,v,9.29,7.28,8.43,zenith(8.46,7.23,'#8c7572','#3d3b44'));
          for(let j=0;j<6;j++)plane(u+.11,u+.89,9.32,7.31+j*.155,7.4+j*.155,'#131520');
          const bay=Q(u+1.46,9.32,7.85);
          oval(...bay,.42*z,.43*z,'#2b212e','#67535b',.04*z);
        }
        for(let n=0;n<2;n++){
          const u=mix(deck,cutX,n/2),v=mix(deck,cutX,(n+1)/2),d=cutY+.04;
          for(let j=0;j<=1;j++){
            const a=j?u:v,b=j?v:u;
            path([Q(a,d,4.3),Q(a,d,4.9),Q(b,d,7.25),Q(b,d,6.54)],cream);
          }
          plane(u-.08,u+.21,d+.11,.25,7.33,cream);
          plane(u,v,d+.06,6.95,7.33,cream);
          stroke(Q(u,d+.08,7.33),Q(v,d+.08,7.33),'#ffc996',.036);
        }
        plane(deck,cutX,cutY+.09,3.69,4.71,zenith(4.7,3.7,'#b55b63','#6b3446'));
      }
      for(const {i,lit} of bays){
        const a=rim(i-.5),b=rim(i+.5);
        const left=Q(...a),right=Q(...b);
        if(max(left[0],right[0])< -z||min(left[0],right[0])>W+z)continue;
        const pos=(u,r=1)=>[mix(a[0],b[0],u)*r,mix(a[1],b[1],u)*r];
        const pt=(u,h,r)=>Q(...pos(u,r),h);
        slab(a,b,0,11.14,zenith(4.5,0,'#42202d','#9d5557','#cc7376','#6d3547'));
        slab(a,b,7.31,10.95,cove);
        for(let k=1;k<24;k++){
          const u=k/24;
          stroke(pt(u,7.46),pt(u,10.83),'#33122262',.026);
          stroke(pt(u+.01,7.46),pt(u+.01,10.83),'#fdaba74a',.018);
        }
        slab(a,b,3.63,7.33,windows);
        // The reflected tree line slides over the mullions as the view turns.
        const trees=[pt(0,3.76)];
        for(let k=0;k<=36;k++){
          const t=i*8+k*.19+1.6*yaw;
          trees.push(pt(k/36,4.42+.48*sin(t)+.17*sin(k*2.8+i)+.26*cos(t*.56)));
        }
        trees.push(pt(1,3.76));path(trees,'#080f19b9');
        for(let k=0;k<=4;k++)stroke(pt(k/4,3.7),pt(k/4,7.35),'#080910',.052);
        for(const h of [4.75,6.2])stroke(pt(.02,h),pt(.98,h),'#0a0912',.057);
        for(const h of [3.77,7.38])slab(pos(0,1.012),pos(1,1.012),h-.2,h+.22,cream);
        for(const index of [0,1]){
          const v=1-index;
          const cross=(r,lo,hi,fill)=>path([pt(index,lo,r),pt(index,lo+.64,r),pt(v,hi,r),pt(v,hi-.64,r)],fill);
          cross(1.009,3.48,7.21,'#0e0b14c9');
          cross(1.018,3.74,7.4,cream);
          stroke(pt(index,4.35,1.019),pt(v,7.38,1.019),'#fff0bf99',.027);
        }
        slab(pos(-.005,1.024),pos(.077,1.024),.06,11,cream);
        slab(pos(.077,1.024),pos(.094,1.002),.06,11,'#533438');
        slab(pos(0,1.009),pos(1,1.009),10.36,11.16,'#240d1f8c');
        path([pt(-.004,10.7,1.036),pt(.095,10.7,1.036),pt(.067,8.9,1.036),pt(.023,8.9,1.036)],'#b96d68');
        slab(a,b,.02,.39,'#502436');
        slab(pos(0,1.04),pos(1,1.04),0,10.78,'rgba(18,9,23,'+(.13+.69*(1-max(0,lit)))+')');
        slab(pos(-.01,1.034),pos(1.01,1.034),10.72,11.33,zenith(11.3,10.69,'#e9a699','#b1676a','#91505b'));
        stroke(pt(0,11.31,1.036),pt(1,11.31,1.036),'#fff2d2cb',.042);
        if(i!==0){
          glow(...pt(.24,3.1),z*1.37,'#ff9761',.21,z*1.83);
          glow(...pt(.035,4.06),z*.83,'#ffc378',.19,z*3.7);
        }
      }
      if(roofPitch>0){
        const roof=Array.from({length:14},(_,i)=>Q(...rim(i-.5,1.035),11.34));
        path(roof,grad(...Q(-6,-7,11),...Q(5,11,11),'#a06b73','#f0bfad','#865262','#56283e'),'#ffd4bf',.6);
        for(let n=0;n<=6;n++)line(roof[n],roof[13-n],'#652c3c59',.78);
        for(let n=1;n<=3;n++){
          const cut=roof.slice(0,7).map(([x,y],j)=>[mix(x,roof[13-j][0],n*.25),mix(y,roof[13-j][1],n*.25)]);
          path(cut,null,'#48142147',.72);
        }
      }
      if(p<.453){
        for(const bay of [.35,2.55,4.45]){
          const a=Q(...rim(bay,1.016),11.27),b=Q(...rim(bay,1.028),11.71);
          stroke(a,b,'#352736',.051);
          const r=.156*z;
          path([[b[0]-r,b[1]],[b[0]-r*1.3,b[1]-r],[b[0]+r*.78,b[1]-r],[b[0]+r,b[1]]],'#211a23');
          glow(...b,.51*z,'#ffc09b',.26);
        }
      }
      // Raised entrance, shadowed soffit and glass double doors.
      for(let i=4;i>=0;i--){
        const d=12+i*.28,h=.24-i*.066;
        horizontal(-3.72,3.72,10.43,d,h,zenith(.34,-.03,'#9e7c6e','#362638'));
        plane(-3.72,3.72,d,h-.067,h,'#251821');
        stroke(Q(-3.73,d,h),Q(3.73,d,h),'#ffd7ac92',.018);
      }
      plane(-2.5,2.5,10.84,.21,3.65,zenith(3.68,0,'#100c14','#36212a','#26111e'));
      for(const j of [-1,1]){
        const x=j*2.37;
        plane(x-.21,x+.21,11.06,.23,3.67,grad(...Q(x-.21,11,2),...Q(x+.21,11,2),'#704533','#ffe2ae','#bc8c64','#492533'));
        glow(...Q(x,11,2.97),.73*z,'#ffb971',.36,z*1.65);
      }
      horizontal(-2.87,2.87,10.33,12.12,3.48,zenith(4,2.5,'#8e5b44','#251620'));
      plane(-2.87,2.87,12.12,3.48,3.86,zenith(3.86,3.48,'#f3b3a4','#ae6b6c','#803e51'));
      stroke(Q(-2.87,12.12,3.48),Q(2.87,12.12,3.48),'#ffce97',.029);
      const reveal=smooth(.413,.531,p),opening=1.99*reveal;
      for(const j of [-1,1]){
        const u=j*opening,x=j*2;
        const glass=grad(...Q(u,10.9,3.4),...Q(x,10.9,.24),'#100d16','#3b2231','#1c1523','#542536','#17111d');
        plane(u,x,10.92,.25,3.46,glass);
        for(const k of [.08,.22,.76,.8,.87])stroke(Q(mix(u,x,k),10.93,3.45),Q(mix(u,x,k),10.93,.32),'#efd8ba22',.03);
        stroke(Q(u,10.94,.26),Q(u,10.94,3.45),'#f7c8a3',.048);
        if(abs(u)<1.78)stroke(Q(u+j*.17,10.97,1.2),Q(u+j*.17,10.97,2.25),'#d3a079',.054);
      }
      for(const x of [-2,-1,0,1,2]){
        const pt=Q(x,11.82,3.445);
        glow(...pt,z*.62,'#ffab62',.41,z*.51);
        oval(...pt,.059*z,.024*z,'#fff2c9');
        glow(...Q(x,11.87,.25),z*.24,'#ffb46f',.21,z*.27);
      }
      if(p<.508){
        // The illuminated sign wall sits to the left of the recessed entrance.
        const a=[-12.09,12.47],b=[-3.21,11.55];
        slab([a[0],a[1]-.25],a,-.13,3.89,'#733b44');
        path([Q(...a,3.93),Q(...b,3.93),Q(b[0],b[1]-.28,3.93),Q(a[0],a[1]-.28,3.93)],'#d18782');
        slab(a,b,-.13,3.89,zenith(3.89,0,'#4e2e31','#ad765c','#d7a06d','#89604c'));
        slab(a,b,0,.66,'#a05157');
        slab(a,b,3.55,3.93,'#c27376');
        stroke(Q(...a,3.94),Q(...b,3.94),'#ffd9b9',.05);
        const l=Q(...a,2.09),r=Q(...b,2.09),width=hypot(r[0]-l[0],r[1]-l[1]);
        g.save();g.translate((l[0]+r[0])/2,(l[1]+r[1])/2);
        g.rotate(Math.atan2(r[1]-l[1],r[0]-l[0]));
        glow(0,0,width*.63,'#ffc580',.22,width*.24);
        g.font='600 48px "Clash Display", sans-serif';g.textAlign='center';g.textBaseline='middle';
        const fontScale=width*.872/max(1,g.measureText('GP BIRLA AUDITORIUM').width);
        g.scale(fontScale,fontScale*1.25);
        g.fillStyle='#391624';g.fillText('GP BIRLA AUDITORIUM',2.8,3.5);
        g.fillStyle='#fff0c7';g.fillText('GP BIRLA AUDITORIUM',0,0);
        g.restore();
        for(let i=15;i>=0;i--){
          const x=3.9+i*.68,y=11.3-i*i*.025;
          plant(x,y,.73+(i*7%5)*.13,1.04+(i%2)*.22,i);
          if(i%4===0)plant(x+.36,y-.31,2.93+.32*sin(i),1.64,i);
        }
        for(const j of [-1,1]){
          plant(j*3.02,11.79,1.51,.91,1);
          plane(j*3.02-.23,j*3.02+.23,11.8,0,.51,'#733b3c');
        }
      }
      const falloff=g.createRadialGradient(C,H*.55,L*.27,C,H*.55,max(W,H)*.65);
      falloff.addColorStop(0,'#10071700');falloff.addColorStop(.69,'#09061440');falloff.addColorStop(1,'#02020bf0');
      g.fillStyle=falloff;g.fillRect(0,0,W,H);
      g.globalAlpha=appear*.43;
      for(let y=0;y<H;y+=192)for(let x=0;x<W;x+=192)g.drawImage(stone,x,y);
      g.globalAlpha=1;
      if(opening>.001){
        g.save();g.beginPath();
        for(const [x,h] of [[-opening,3.43],[opening,3.43],[opening,.26],[-opening,.26]])g.lineTo(...Q(x,10.92,h));
        g.closePath();g.clip();theatre(p);g.restore();
      }
    }
    if(p<.231&&!exit){
      const [u,w]=P(0,0,11.55),v=max(H*.25,w);
      const a=smooth(.019,.09,p)*(1-smooth(.166,.231,p));g.globalAlpha=a;
      for(let i=0;i<3;i++){
        const r=cap((p-.022)*4.9+i/3-.32);
        oval(u,v,(12+r*62),(8+r*38),null,'#ff6a9999',1.2);
      }
      light(u,v,8);const len=min(.111*H,84);
      line([u,v],[u,v-len],'#ffd8e4',1.3);
      const size=max(16,min(26,W*.02));
      g.font='700 '+size+'px "Clash Display", sans-serif';g.textAlign='center';g.textBaseline='bottom';
      const tw=g.measureText('GP BIRLA AUDITORIUM').width+26;
      g.fillStyle='#ff3879';g.beginPath();g.roundRect(u-tw/2,v-len-size-14,tw,size+14,4);g.fill();
      g.fillStyle='#100713';g.fillText('GP BIRLA AUDITORIUM',u,v-len-5);
    }
    g.globalAlpha=1;
  }

  // Upholstery is painted once at high resolution and instanced in rows.
  // A separate depth for each chair makes the aisle open out on approach.
  function upholstery(){
    const chair=blank();chair.width=176;chair.height=212;
    const b=chair.getContext('2d');
    function ramp(stops,x=0,y=0,x1=0,y1=208){
      const v=b.createLinearGradient(x,y,x1,y1);
      stops.forEach((s,i)=>v.addColorStop(i/(stops.length-1),s));return v;
    }
    function pad(x,y,w,h,r,fill,stroke,width){
      b.beginPath();b.roundRect(x,y,w,h,r);b.fillStyle=fill;b.fill();
      if(stroke){b.strokeStyle=stroke;b.lineWidth=width;b.stroke()}
    }
    pad(8,6,160,194,[33,33,7,7],ramp(['#d94449','#481531','#150914','#090610']),'#09050c',5);
    pad(12,16,152,185,[28,28,7,7],ramp(['#ac2434','#440f28','#190a16','#0a050a','#040308']),'#430f25',3);
    pad(19,22,138,166,[24,24,6,6],ramp(['#84161d','#2c0b19','#140811','#07040a']),'#9d32515c',1.8);
    pad(25,30,126,80,18,ramp(['#d8486422','#22061b00']),'#13061077',1);
    for(const x of [3,157]){
      pad(x,112,16,94,5,ramp(['#af5270','#140f18','#09050b'],0,113,0,146),'#060308',2.2);
    }
    b.beginPath();b.moveTo(9,54);b.quadraticCurveTo(8,5,43,5);b.lineTo(133,5);
    b.quadraticCurveTo(167,4,167,54);
    b.lineWidth=3;b.strokeStyle=ramp(['#ff477355','#ee8876','#ffccb0','#ec3566','#f8828b66'],0,0,176,0);b.stroke();
    return chair;
  }
  function beam(x,y,dx,dy,r,tint,strength){
    const length=hypot(dx-x,dy-y);
    if(strength<.001||length<1)return;
    g.save();g.translate(x,y);g.rotate(Math.atan2(y-dy,x-dx)+PI/2);
    g.globalAlpha*=strength;g.globalCompositeOperation='lighter';
    const fog=grad(0,0,0,length,tint+'d8',tint+'55',tint+'29',tint+'12',tint+'00');
    for(let j=1;j<=5;j++){
      const width=r*(.47+j*.164);
      path([[-1.8,0],[1.8,0],[width,length],[-width,length]],fog);
    }
    g.restore();
  }
  function theatre(p){
    if(!seats)seats=upholstery();
    const glide=smooth(.376,1,p),arrival=smooth(.637,.926,p),focus=smooth(.64,.949,p);
    const narrow=W<H*.88;

    const cam=mix(31,16.2,glide);
    const unit=stageUnit(W,H,p);
    const bottom=mix(H*(narrow?.575:.602),baseLine+unit*.17,arrival);
    const eye=mix(5.8,3.85,glide),horizon=bottom-(eye-1)*unit;
    const scale=z=>unit*cam/(cam-z);
    const P=(x,y,z=0)=>[C+scale(z)*x,horizon+scale(z)*(eye-y)];
    const U=s=>C+s*unit,V=s=>bottom-(s-1)*unit;
    const r=10.75,roof=11.3;
    g.globalAlpha=1;g.fillStyle='#060509';g.fillRect(0,0,W,H);
    // Raked side walls, acoustic panelling, ceiling coves and house lights.
    const far=cam-.29;
    const house=1-.045*focus;
    if(house>.001){
      g.globalAlpha=house;
      path([P(-r,0),P(r,0),P(r,0,far),P(-r,0,far)],grad(C,V(0),C,H,'#511929','#1e0c19','#0d080f','#170911'));
      path([P(-r,roof),P(r,roof),P(r,roof,far),P(-r,roof,far)],grad(C,0,C,V(roof),'#071023','#352532','#3d2929'));
      for(const j of [-1,1]){
        const wall=j*r;
        path([P(wall,0),P(wall,roof),P(wall,roof,far),P(wall,0,far)],grad(U(wall),0,C+j*W*.52,0,'#5e1a37','#230e1e','#100d19'));
        for(let m=0;m<=13;m++){
          const z=.1+m*2.2,z1=min(far,z+2.17);
          if(z>=far)break;
          const f=scale(z);
          if(f*r<W*.56){
            const side=wall*.986;
            const ink=grad(...P(side,7,z),...P(side,7,z1),'#805440','#4a302c','#301f28','#855b46');
            path([P(side,.15,z),P(side,roof,z),P(side,roof,z1),P(side,.15,z1)],ink,'#ffce8e4a',.72);
            for(let b=0;b<7;b++){
              const v=mix(z,z1,b/7);
              line(P(side,2.1,v),P(side,roof-.45,v),'#ffd4a242',.83);
            }
            if(m%3===1)for(const n of [0,.31,.62]){
              line(P(side,8.6-n*1.2,z+n),P(side,3.94,z1-.71+n),'#70242a',max(.92,f*.165));
            }
            line(P(side,2,z),P(side,roof-.45,z),'#da9c70c4',max(1,f*.026));
            glow(...P(side,7,z),f*.45,'#ffb077',.21,f*5);
            line(P(side,5.2,z),P(side,5.2,z1),'#ffa78199',max(1,f*.027));
          }
          if(m%2===0&&P(0,roof,z)[1]>-5){
            const d=roof-.26;
            path([P(0,roof,z),P(wall,roof,z),P(wall,d,z),P(0,d,z)],'#100b18');
            line(P(0,d,z),P(wall,d,z),'#ffca8d9e',max(1,f*.022));
            for(const k of [1.1,3.3,5.5,7.7,9.9]){
              const [x,y]=P(k*j,d-.04,z);
              if(x<0||x>W)continue;
              oval(x,y,.102*f,.037*f,'#fff1da');glow(x,y,f*.54,'#ffbb74',.42);
            }
          }
        }
        for(const m of [2.5,6.45,9.93]){
          line(P(m*j,roof-.4),P(m*j,roof-.4,far),'#f5ba6e61',1);
        }
        for(const m of [1.22,1.32]){
          line(P(m*j,0,1.2),P(m*j,0,far),m===1.22?'#ffb170':'#4e112c',m===1.22?1.12:3.1);
        }
      }
      g.globalAlpha=1;
    }
    const arch=1-.22*focus;
    const top=V(10.9),floor=V(0);
    g.fillStyle=grad(0,top,0,floor,'#140d19','#07050d','#230b1c','#5f1028');
    g.fillRect(U(-r),top,2*r*unit,bottom+.4*unit-top);
    glow(C,V(4.3),unit*10,'#ab3450',.26,unit*6.8);
    // The stage screen and arrays of backlit ribs.
    g.globalAlpha=arch;
    for(const s of [-1,1]){
      for(let j=0;j<26;j++){
        const x=U((6.27+j*.166)*s);
        const h=V(9.4-j*.033);
        line([x,h],[x,bottom],j%6===1?'#dc708aae':'#89506470',unit*(j%6===1?.047:.072));
        if(j%6===1)glow(x,V(6),unit*.45,'#f84f62',.15,unit*5.3);
      }
      for(let r=0;r<3;r++){
        const x=U((6.1+.87*r)*s),ty=V(8.65+.47*r);
        path([[x,bottom],[x,ty],[C,ty]],null,'#ff719b9d',max(1,unit*.026));
      }
      const stacks=U(s*8.56);
      for(let b=0;b<6;b++){
        const x=stacks+b*b*.002*unit*s,y=V(8.7)+unit*.29*b;
        g.fillStyle='#060409';g.fillRect(x-unit*.31,y,unit*.62,unit*.265);
      }
    }
    g.fillStyle=grad(0,V(8.46),0,V(1.38),'#100c18','#250e1f','#50152e');
    g.fillRect(U(-5.94),V(8.46),unit*11.88,unit*7.08);
    const center=V(4.98);
    glow(C,center,6*unit,'#fd3152',.22,3.4*unit);
    for(let i=0;i<23;i++){
      const q=i/22;
      g.beginPath();g.moveTo(U(-5.93),V(3.5+1.66*q));
      g.bezierCurveTo(U(-3),V(.6+q*3),U(2.9),V(1.1-q),U(5.93),V(6+1.9*q));
      g.strokeStyle=i%5?'#ff66873f':'#ffacc682';g.lineWidth=.65;g.stroke();
    }
    if(arch>.002&&mark&&mark.width){
      const banner=min(unit*11.6,W*1.056);
      g.globalAlpha=(1-smooth(.626,.771,p))*(exit?.48:1);
      g.drawImage(mark,C-banner/2,center-banner*.155,banner,banner*646/2048);
      g.globalAlpha=arch;
    }
    g.globalAlpha=1;
    // Footlights are reflected in the curved apron of the stage.
    const deck=min(W*.81,unit*9.9),curve=mix(.63,.34,arrival)*unit;
    g.fillStyle=grad(0,bottom-curve,0,bottom+unit*1.18,'#220c1b','#110a14','#060508');
    g.fillRect(C-deck,bottom-curve,deck*2,curve+1.4*unit);
    oval(C,bottom-curve,deck,curve,grad(0,bottom-2*curve,0,bottom,'#87364e','#442132','#1a0f1d'));
    for(let i=0;i<3;i++){
      g.beginPath();
      g.ellipse(C,bottom-curve+unit*(.02+i*.125),deck,curve,0,0,PI);
      g.lineWidth=i?.84:1.45;g.strokeStyle=i?'#fd4e8179':'#ffd7d6';g.stroke();
    }
    glow(C,bottom,deck,'#ff4659',.22,.25*unit);
    if(arch>0){
      g.globalAlpha=arch;
      const y=V(9.18);
      for(let n=0;n<=2;n++)line([U(-9),y+n*.18*unit],[U(9),y+n*.18*unit],'#9e758998',1.25);
      for(let i=-32;i<32;i++)line([U(i*.28),y+(i%2===0?0:.36)*unit],[U((i+1)*.28),y+(i%2===0?.36:0)*unit],'#ae839966',.74);
    }
    g.globalAlpha=1;
    // Soft fixed spots wash the screen. Their axes stay fixed to the rig.
    const rack=V(8.66);
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const x=U(s*(1.36+2.91*j)),y=rack+unit*.12;
      const dx=U(s*(1.07+2.75*j));
      beam(x,y,dx,bottom+unit*.85,2.26*unit,'#ffe0c8',(.095-.012*j)*(1-.33*focus));
      g.fillStyle='#100b11';g.fillRect(x-unit*.145,y-unit*.35,unit*.29,unit*.4);
      oval(x,y+.046*unit,unit*.103,unit*.045,'#ffebd6');
      glow(x,y,.58*unit,'#ffa086',.39);
      glow(dx,bottom-curve,2.14*unit,'#f38979',.29,.24*unit);
    }
    // Lit dust has a deterministic trajectory, so reverse scrubbing retraces it.
    g.fillStyle='#ffdfda';
    for(let i=0;i<215;i++){
      const x=(i*.6180339%1-.5)*unit*23+C+sin(i+glide)*14;
      const y=bottom-(i*.39534%1)*unit*10+glide*33*(i%5-2);
      if(x<0||x>W||y<0||y>bottom)continue;
      g.globalAlpha=.163+.135*sin(i*3.2+p*6);
      const r=.46+(i%4)*.38;g.fillRect(x,y,r,r);
    }
    if(house>.001){
      for(let i=0;i<18;i++){
        const z=3.27+i*1.255;
        if(z>cam-.45)break;
        const f=scale(z),y=horizon+f*(eye-.033*i);
        if(y-f*1.4>H)continue;
        for(const s of [-1,1]){
          const x=C+s*1.27*f;
          g.globalAlpha=house;
          line([x,y],[x+s*f*.31,y],'#d79085',max(1,f*.021));
          glow(x,y-.11*f,f*.372,'#ff6e66',.47);
          for(let j=0;j<9;j++){
            const v=1.42+j*1.006;
            const d=z-.009*v*v;
            const sc=scale(d),bx=C+s*(v+.5)*sc,by=horizon+sc*(eye-.033*i);
            if(abs(bx-C)>W/2+sc)break;
            g.globalAlpha=house;
            g.drawImage(seats,bx-sc*.53,by-sc*1.228,sc*1.06,sc*1.28);
          }
        }
      }
    }
    g.globalAlpha=1;
    const shade=g.createRadialGradient(C,H*.53,L*.185,C,H*.53,max(W*.69,H*.67));
    shade.addColorStop(0,'#04030700');shade.addColorStop(.58,'#08031026');shade.addColorStop(1,'#050307d8');
    g.fillStyle=shade;g.fillRect(0,0,W,H);
    // Keep the house visible throughout the gallery, with a little extra
    // shade in the aisle for the name and controls.
    if(focus>0){
      g.globalAlpha=focus;
      g.fillStyle=grad(0,0,0,H,'#06040aad','#09050b78','#08050b4f','#09040a5e','#08050c76');
      g.fillRect(0,0,W,H);
      g.save();g.translate(C,bottom+H*.145);g.scale(min(W*.61,625),H*.209);
      const shade=g.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'#07050cdf');shade.addColorStop(.58,'#08050cb0');shade.addColorStop(1,'#08050c00');
      g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
      g.globalAlpha=1;
    }
  }

  let previousFrame;
  return {
    logo(image){mark=image},
    emblem(image){world.emblem(image)},
    colour(image){world.colour(image)},
    atlas(map){
      atlasScale=map.atlasScale;cs=cos(map.angle);sn=sin(map.angle);
      atlas={...map,project,paintAtlas};
    },
    prepare(){world.prepare();if(!seats)seats=upholstery();plantSprites()},
    paint(job){
      ({W,H,exit,baseLine,base,start,mx,my}=job);C=W*.5;L=min(H,W*1.13);
      const {k,p}=job,ctx=g,canvas=ctx.canvas;
      const w=round(W*k),h=round(H*k);
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      ctx.setTransform(k,0,0,k,0,0);ctx.globalAlpha=1;
      const prev=previousFrame;
      previousFrame=job;
      if(!exit&&p<.08)g.clearRect(0,0,W,H);
      // The globe pass always fills its full viewport before compositing.
      // When only the seal moves, redraw a bounded patch of the night sky.
      if(exit>.50){
        const steady=job.travel>0&&prev?.travel===job.travel&&prev.k===k&&
          prev.W===W&&prev.H===H&&prev.journey.end===job.journey.end&&
          prev.journey.finalY===job.journey.finalY&&prev.journey.finalR===job.journey.finalR;
        world.draw(g,job,steady);
      }
      if(job.interior||p>=.561)theatre(p);
      else if(exit<.747)approach(p,atlas);
    }
  };
}

// One drawing surface from the map through the final globe. Keep a
// single pending pose so rapid reversals never replay stale scroll input.
function sceneEngine(screen){
  const mark=document.querySelector('.summit-art'),official=document.querySelector('.contact-seal');
  // the same artwork without the pink, on the same 524 px square
  const real=new Image();
  let latest,waiting;
  let thread,local,locked=false,started=false,linked=false,sourceURL;
  let landReady=false,preparing=false;
  function release(){if(sourceURL){URL.revokeObjectURL(sourceURL);sourceURL=null}}
  function replace(el){const node=el.cloneNode(false);el.replaceWith(node);return node}
  function drain(){
    if(!thread||locked)return;
    if(!waiting)return;
    const job=waiting;waiting=null;
    locked=true;thread.postMessage({job});
  }
  function paint(job){
    latest=job;
    if(!started)warm();
    if(local)local.paint(job);
    else {waiting=job;drain()}
  }
  function emblem(){
    if(!official.naturalWidth)return;
    if(local){local.emblem(official);if(latest?.travel)paint(latest);return}
    // Rasterise the unmodified SVG once at native resolution. This avoids
    // SVG ImageBitmap restrictions in browsers with OffscreenCanvas.
    const sample=document.createElement('canvas');
    sample.width=sample.height=524;
    sample.getContext('2d').drawImage(official,0,0,524,524);
    createImageBitmap(sample).then(pic=>{
      if(!thread){pic.close();return}
      thread.postMessage({emblem:pic},[pic]);
      if(latest?.travel)paint(latest);
    }).catch(fallback);
  }
  function realColours(){
    if(!real.naturalWidth)return;
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=524;
    sheet.getContext('2d').drawImage(real,-25,-46,570,642);
    if(local){local.colour(sheet);if(latest?.travel)paint(latest);return}
    createImageBitmap(sheet).then(pic=>{
      if(!thread){pic.close();return}
      thread.postMessage({colour:pic},[pic]);
      if(latest?.travel)paint(latest);
    }).catch(fallback);
  }
  function syncMap(){
    if(!started||preparing||landReady)return;
    const data=session.venueMap.auditorium();
    if(!data.plate||!data.scene)return;
    const {plate,soil,angle,atlasScale,hall}=data;
    const atlas={angle,atlasScale,hall,scene:{blocks:data.scene.blocks},paths:{gp:data.paths.gp},woods:session.venueMap.woods};
    if(local){
      local.atlas({...atlas,plate,soil});landReady=true;
      if(latest)local.paint(latest);
      return;
    }
    // ImageBitmaps are immutable. Structured clone shares their backing
    // storage on supported engines, leaving the interactive map usable.
    if(window.ImageBitmap&&plate instanceof ImageBitmap&&soil instanceof ImageBitmap){
      try{
        thread.postMessage({atlas:{...atlas,plate,soil}});
        landReady=true;
        if(latest)paint(latest);
        return;
      }catch{}
    }
    preparing=true;
    Promise.all([createImageBitmap(plate),createImageBitmap(soil)]).then(([a,b])=>{
      preparing=false;
      if(!thread){a.close();b.close();syncMap();return}
      thread.postMessage({atlas:{...atlas,plate:a,soil:b}},[a,b]);landReady=true;
      if(latest)paint(latest);
    }).catch(()=>{preparing=false;fallback()});
  }
  function logo(){
    if(!mark.naturalWidth)return;
    if(local){local.logo(mark);if(latest)paint(latest);return}
    createImageBitmap(mark).then(pic=>{
      if(!thread){pic.close();return}
      thread.postMessage({logo:pic},[pic]);
      if(latest)paint(latest);
    }).catch(fallback);
  }
  function fallback(){
    if(local)return;
    thread?.terminate();thread=null;release();
    if(linked)screen=replace(screen);
    screen.dataset.renderer='local';
    local=scenePainter(screen);
    if(official.complete)emblem();
    realColours();
    if(mark.complete)logo();
    landReady=false;syncMap();
    if(latest)local.paint(latest);
    const idle=session.idle;
    idle(()=>local.prepare(),{timeout:2400});
  }
  function warm(){
    if(started)return;
    started=true;
    if(!official.complete)session.listen(official, 'load',emblem,{once:true});
    real.onload=session.guard(realColours);
    real.src='/summit/assets/edc-colour.webp';
    session.listen(window, 'summit:atlas',syncMap,{once:true});
    session.listen(window, 'summit:woods',()=>{landReady=false;syncMap()});
    if(!mark.complete)session.listen(mark, 'load',logo,{once:true});
    if(!screen.transferControlToOffscreen||!window.Worker||!window.createImageBitmap||!window.OffscreenCanvas){
      fallback();return;
    }
    try{
      const code=[stageUnit,makeWorld,auditoriumFlight,scenePainter].map(f=>f.toString()).join('\n')+`
        let scene;
        self.onmessage=({data})=>{
          if(data.screen){
            scene=scenePainter(data.screen);
            self.postMessage('ready');
          }else if(data.atlas)scene.atlas(data.atlas);
          else if(data.logo)scene.logo(data.logo);
          else if(data.emblem)scene.emblem(data.emblem);
          else if(data.colour)scene.colour(data.colour);
          else if(data.prepare)scene.prepare();
          else if(data.job){
            scene.paint(data.job);
            self.postMessage('painted');
          }
        };`;
      sourceURL=session.objectURL(new Blob([code],{type:'text/javascript'}));
      thread=session.worker(sourceURL);
      thread.onerror=fallback;thread.onmessageerror=fallback;
      thread.onmessage=e=>{
        if(e.data==='ready'){release();screen.dataset.renderer='worker'}
        if(e.data==='painted'){locked=false;drain()}
      };
      const a=screen.transferControlToOffscreen();linked=true;
      thread.postMessage({screen:a},[a]);
      if(official.complete)emblem();
      if(mark.complete)logo();
      syncMap();
      // Leave the initial paint ahead of optional texture preparation.
      setTimeout(()=>thread?.postMessage({prepare:true}),110);
    }catch{fallback()}
  }
  const ahead=session.intersection((entries,observer)=>{
    if(!entries.some(e=>e.isIntersecting)||!document.documentElement.classList.contains('depth'))return;
    observer.disconnect();warm();
  },{rootMargin:'650px'});
  for(const id of ['events','speakers','venue'])ahead.observe(document.getElementById(id));
  return {paint,warm,get screen(){return screen},
    reset(){waiting=null;latest=null}};
}
Object.assign(session, { auditoriumScene });
}
