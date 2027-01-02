export function initCampusMap(session) {
const { clearTimeout, setTimeout, cancelAnimationFrame, requestAnimationFrame } = session;
/* BIT Mesra inner campus. Hand-modelled in local drawing coordinates, with
   the main building as origin, about 3.1 m to the unit. Road topology and
   landmarks follow the institute campus layout (linked under the view). From
   the main building south, footprints are those of that plan and of OSM.
   These are schematic highlights, not live walking directions. */
function campusGuide(wrap,reduce,choose){
  'use strict';
  const q=s=>wrap.querySelector(s);
  const canvas=q('canvas'),notice=q('.map-readout');
  let g=canvas.getContext('2d');
  const mode=q('.material'),fit=q('.fit-map'),plus=q('.zoom-in'),minus=q('.zoom-out');
  const {sin,cos,PI,min,max,abs,hypot,round,exp}=Math;
  const clamp=(n,a,b)=>min(b,max(a,n)),mix=(a,b,u)=>a+(b-a)*u;
  const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
  const angle=.735,cs=cos(angle),sn=sin(angle);
  function project(x,y,h=0){return [x*cs-y*sn,(x*sn+y*cs)*.68-h*.8]}
  const gate=[-116,-553],ring=[100,-260],cross=[100,-170],avenue=[0,-170],upper=[0,-100];
  const north=[gate,[-79,-465],[100,-465],[100,-387]];
  const center=[...north,[100,-345],ring,cross];
  const drive=[gate,[-79,-465],[-54,-386],[-33,-320],[0,-260],avenue];
  const east=[...center,[100,-100],[100,18]],west=[...drive,[-52,-170],[-52,-27],[-52,18]];
  const sites={
    rd:['R&D Building',62.5,-1.5,12,[...center,[100,-26],[62.5,-26],[62.5,-1.5]],3.9],
    gp:['G.P. Birla Auditorium',64,-360,12,[...north,[77,-387],[77,-374],[64,-374],[64,-360]],3.28],
    lh1:['LH-1',-20.2,25.4,10,[...west,[-20.2,18],[-20.2,25.4]],5.2],
    // neither the plan nor OSM names CAT Hall: it stands on the unnamed footprint beside LH-1 until its place is confirmed
    cat:['CAT Hall',-37,26,8,[...west,[-37,18],[-37,26]],5.2],
    lh3:['LH-3',17.3,27.2,10,[...east,[23.2,18],[23.2,27.2],[17.3,27.2]],5.2],
    main:['Main Building',0,0,28,[...drive,upper,[0,-27],[0,-4]],3.2],
    sac:['Student Activity Centre',19,53.6,6,[...east,[23.2,18],[23.2,46],[21,48],[19,48],[19,53.6]],5.2],
    lawn:['Upper Lawn',0,-63,2,[...drive,upper,[0,-63]],3.2]
  };
  const keys=Object.keys(sites);
  const names=id=>sites[id][0];
  const pin=(id,h=true)=>{const [,x,y,z]=sites[id];return project(x,id==='main'?-11:y,h?z:0)};
  const full=[125,-113,1];
  const paths={};
  for(const k of keys){
    const row=sites[k],pts=row[4].map(pt=>project(...pt));
    let len=0;
    pts.forEach(([x,y],i)=>{if(i)len+=hypot(x-pts[i-1][0],y-pts[i-1][1]);pts[i].push(len)});
    paths[k]={pts,len};
  }

  // Jumar to the south, Subarnarekha to the east, both running on out of the frame.
  const riverLine=[[-1368,127],[-1131,91],[-1020,-25],[-824,-32],[-736,-128],[-577,-117],[-522,-198],[-421,-201],[-313,-139],[-261,-116],[-238,-78],[-197,-39],[-148,-26],[-134,8],[-158,77],[-154,122],[-100,158],[-33,146],[41,144],[98,169],[167,188],[218,228],[268,239],[338,220],[394,193],[407,148],[400,149],[386,93],[357,45],[310,-9],[293,-60],[291,-122],[308,-185],[339,-224],[339,-292],[328,-368],[308,-427],[265,-536],[187,-629],[156,-755],[63,-849],[19,-1008],[-92,-1146],[-203,-1403]];
  const edge=[[-116,-553],[-91,-587],[-21,-600],[95,-577],[143,-469],[177,-404],[226,-314],[267,-251],[306,-230],[274,-128],[261,-52],[280,19],[351,95],[375,167],[323,196],[240,202],[157,151],[70,118],[-25,113],[-104,125],[-125,90],[-118,31],[-135,-41],[-198,-82],[-170,-127],[-192,-245],[-187,-394],[-172,-489]];
  // Multiple offset banks leave the water as negative space between two bright strands.
  function paintRiver(ctx){
    function coast(pts,d){
      ctx.beginPath();
      const a=pts.map(p=>project(...p));ctx.moveTo(...a[0]);
      for(let i=1;i<a.length-1;i++)ctx.quadraticCurveTo(...a[i],(a[i][0]+a[i+1][0])/2,(a[i][1]+a[i+1][1])/2);
      ctx.lineTo(...a.at(-1));ctx.strokeStyle=d[0];ctx.lineWidth=d[1];ctx.stroke();
    }
    const combined=riverLine;
    for(const [col,n] of [['#80326427',63],['#ea569131',46],['#ff8cbab0',37],['#491e3a',35],['#210e20',30],['#100a16',22]])coast(combined,[col,n]);
    for(let i=0;i<12;i++){
      const delta=i/12;
      coast(combined.map(([x,y],k)=>[x+sin(k*.77+i*.1)*4,y+cos(i*.9+k*.6)*5]),
        ['#f67da22c',1.1+delta*35]);
    }
    coast(combined,['#150b19',30]);
    for(let i=0;i<19;i++){
      const v=i-9;
      coast(combined.map(([x,y],k)=>[x+sin(k*.83+i*.12)*v,y+cos(k*.48)*v]),
        [i%4?'#f048881a':'#ff9bab44',.4]);
    }
  }

  // Draw once into a high-resolution orthographic atlas. Scrolling, panning
  // and flying between rooms only sample the two cached material passes.
  function prepare(surface,ground,s){
    const ctx=surface.getContext('2d',{willReadFrequently:true}),w=surface.width,h=surface.height;
    let seed=291327;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const pick=a=>a[Math.floor(rand()*a.length)];
    ctx.scale(s,s);ctx.translate(332,505);
    ctx.lineJoin='round';ctx.lineCap='round';
    function stroke(pts,col,line=1,closed=false,fill){
      ctx.beginPath();
      for(const p of pts)ctx.lineTo(p[0],p[1]);
      if(closed)ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(col){ctx.strokeStyle=col;ctx.lineWidth=line;ctx.stroke()}
    }
    function plan(pts,col,line,closed,fill){stroke(pts.map(p=>project(...p)),col,line,closed,fill)}
    function gradient(x,y,X,Y,colors){
      const gr=ctx.createLinearGradient(x,y,X,Y);
      colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v));return gr;
    }
    function circle(x,y,r,col){
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();
    }
    function pool(x,y,r,col){
      const [a,b]=project(x,y),glow=ctx.createRadialGradient(a,b,0,a,b,r);
      glow.addColorStop(0,col);glow.addColorStop(1,'#66153700');
      ctx.fillStyle=glow;ctx.fillRect(a-r,b-r,r*2,r*2);
    }
    function rectangle(x,y,a,b,z=0){
      return [[x-a/2,y-b/2,z],[x+a/2,y-b/2,z],[x+a/2,y+b/2,z],[x-a/2,y+b/2,z]];
    }
    const rect=(x,y,a,b,c,outline='#c7a2bb55',thick=.6)=>plan(rectangle(x,y,a,b),outline,thick,true,c);
    function loop(x,y,rx,ry,col,width,fill){
      const pts=[];for(let i=0;i<65;i++)pts.push([x+rx*cos(i*PI/32),y+ry*sin(i*PI/32)]);
      plan(pts,col,width,true,fill);
    }
    paintRiver(ctx);
    const bounds=edge;
    plan(bounds,'#b25b8b77',1,true,gradient(0,-375,100,172,['#261527','#130d1a','#211323','#140e19']));
    pool(0,0,173,'#c829625e');pool(65,-355,138,'#a3366e4f');pool(-48,-518,93,'#824d815c');
    ctx.save();ctx.clip();
    for(let i=-630;i<575;i+=21){plan([[i,-674],[i,292]],'#c9aac51a',.37);plan([[-372,i],[425,i]],'#c9aac517',.4)}
    ctx.restore();
    // Canopy scatter. Keep the main lawns and forecourt clear.
    for(let i=0;i<9200;i++){
      const x=rand()*565-198,y=rand()*805-602;
      if(y< -496&&(x< -151||x>106)||y>127&&x<122||x>175&&y< -407||x>238&&y<25||x< -123&&y> -100||x>333&&y<113)continue;
      if(y> -184&&y<89&&x> -80&&x<184||y< -462&&x> -95&&x<50||y< -324&&y> -399&&x>14&&x<138)continue;
      const [a,b]=project(x,y),r=.67+rand()**1.6*3.27;
      circle(a,b,r,'#0b0710af');circle(a,b-r*.6,r*.91,pick(['#362033','#271827','#56314b','#301a31','#160e1e']));
      circle(a-r*.22,b-r*1.14,r*.29,pick(['#cd628699','#c4b1d855','#87598788','#83457793']));
    }
    // The lawns, sports oval, academic courtyards, courts and service blocks.
    rect(0,-100,36,138,'#32132a','#ae466e',1.4);
    for(let x=-16;x<18;x+=4)plan([[x,-163],[x,-33]],'#791d456b',1.2);
    for(const y of [-135,-63])rect(0,y,30,58,'#b4366812','#f181ae6e',.65);
    rect(-42,-522,91,97,'#342134');rect(133,-65,36,66,'#452039');
    rect(-158,-275,16,41,'#2b1e32');
    for(let i=0;i<6;i++)loop(-57,-518,22-i*1.4,40-i*1.5,'#e97fa3b8',.63,i===5?'#4b1736':null);
    rect(-57,-518,19,50,'#231626','#ff99a9ad');loop(-57,-518,5,5,'#ff99a9ad',.5);
    for(let i=0;i<3;i++){rect(-15,-545+i*22,19,18,'#301529');rect(-15,-545+i*22,12,13,'#542344')}
    loop(-158,-570,33,33,'#f65f98a0',.8,'#581839');rect(-158,-570,6,24,'#8c3d5b');
    // NCC ground, the raised lawn before Bioengineering and the workshop yard.
    rect(33,67,20,38,'#3a1d31','#ae466e66',.9);rect(-.3,67,4.4,12,'#5a1f42','#f181ae6e',.5);
    rect(-1.5,45,21,13,'#331529');rect(56,70.5,6,17,'#3f1a32','#f181ae4d',.5);
    // Narrow drives between the departments, over which the light strands run closer together.
    const drives=[
      [[-14.9,18],[-15.4,36],[-16.6,48],[-17,57],[-15.6,58.4],[11,58],[14.2,56],[14.8,48]],
      [[-16.6,48],[21,48],[23.2,46],[23.2,18]],
      [[-4.2,58.3],[-4.2,75],[3.6,75],[3.6,58.1]]
    ];
    const roads=[
      [[-189,-643],...drive,upper,[0,-27]],
      [[-116,-553],[-116,-465],[-146,-465],[-146,-386],[-119,-386],[-119,-170],[0,-170],cross,[152,-170],[190,-140],[190,120]],
      [[-146,-465],[-79,-465],[100,-465],[158,-465]],
      [[-54,-386],[-119,-386]],[[10,-387],[155,-387]],
      [[100,-465],[100,-387],[100,-344],ring,cross,[100,18],[100,89],[189,89]],
      [[-52,-170],[-52,18],[190,18]],[[50,-170],[50,18],[46.5,84],[49.5,89],[100,89]],
      [[-52,-27],[190,-27]], [[-52,-100],[190,-100]],
      [[123,-100],[123,-26]],
      [[45,-387],[45,-344],[100,-344]],[[77,-387],[77,-344]],
      [[-49,-386],[-49,-170]],[[-119,-300],[-49,-300]],[[-119,-209],[-49,-209]],
      [[-96,-465],[-96,-386]],[[190,18],[249,18],[249,76]],
      ...drives
    ];
    roads.forEach((p,i)=>{const n=drives.includes(p)?2.6:i<5?6.3:4.7;plan(p,'#140819',n+(n<3?1:2.5));plan(p,'#f9d5eece',n);plan(p,'#60425b',n-(n<3?.9:1.56));if(n>3)plan(p,'#fbd7ebbb',.58)});
    for(const [x,y] of [ring,upper]){loop(x,y,8,8,'#dba1bb',1,'#63384b');loop(x,y,5,5,'#c74677',.9,'#1b0e1b')}
    for(let i=-157;i< -26;i+=6.3)for(const x of [-15,15,-4.5,4.5]){const [u,v]=project(x,i);circle(u,v-1,1.5,'#b84a78');circle(u,v-1.9,.78,'#ffd6df')}
    // A metallic roof, shaded side faces, recessed windows and parapets
    // give each footprint height. Sort by orthographic depth, back to front.
    ground.getContext('2d').drawImage(surface,0,0);
    let blocks=[];
    function build(x,y,w,d,z,type=0,site){blocks.push({x,y,w,d,z,type,site})}
    function hall(site,x,y,w,d,z){
      build(x,y,w,d,z,1,site);build(x,y-d*.05,w*.8,d*.69,z+1.45,1,site);
      build(x,y+d*.49,w*.53,min(3.6,d*.2),z*.54,2,site);
    }
    for(const x of [-32,32])for(const y of [-135,-64]){
      build(x,y,8,58,11);
      for(let i=-1;i<=1;i++)build(x+(x>0?6:-6),y+i*23,15,6.2,11);
    }
    for(const [x,y] of [[-132,-495],[-111,-420],[-89,-339],[-101,-267],[-82,-267],[-103,-239],[-85,-239]]){
      build(x,y,6,41,13);for(let i=-1;i<2;i++)build(x-5,y+17*i,15,5.5,12);
    }
    for(let r=0;r<3;r++)for(let k=0;k<5;k++)build(-159+r*13,-400-k*13,7,6,5);
    build(-44,-476,29,7,11);build(-13,-478,16,8,6);
    for(let i=0;i<4;i++)build(11,-506-15*i,7,11,6);
    build(115,-401,24,8,7);build(115,-401,8,24,8);
    build(65,-427,22,8,7);build(33,-451,8,11,7);
    blocks.push({x:64,y:-360,w:27.2,d:21.6,z:11.34,type:1,birla:true});
    for(const x of [-106,-65])build(x,-187,11,22,6);
    build(-87,-188,24,8,6);build(-110,-155,15,6,7);
    for(let i=0;i<3;i++)build(64+i*11,-158,7,9,6);
    for(const x of [66,83])for(const y of [-140,-117])build(x,y,10,21,12);
    build(75,-137,18,6,12);build(75,-116,19,6,12);
    for(let i=0;i<4;i++)for(const j of [61,90,113,160])build(j,-89+17*i,8,10,6+rand()*4);
    for(let i=0;i<8;i++){build(177,-87+i*10,8,6,5);build(203,-68+i*11,9,6,5)}
    // Three courtyards and the projecting clock tower of the main building.
    towerBlocks.forEach(([x,y,w,d,z])=>{
      blocks.push({x,y,w,d,z,type:z===24||z===28?2:1,main:true});
    });
    // East of it: R&D, the canteen and the bank, three laboratories, then the staff houses.
    hall('rd',62.5,-1.5,15,16.4,11);build(56.8,11.5,7.8,7,4);build(66.5,12.4,6.6,6.6,4);
    for(const y of [-13.8,-1.6,10.4]){build(85.2,y-2.9,6.6,2,5);build(85.2,y+2.9,6.6,2.2,5);build(85.8,y,2.4,3.8,5)}
    build(109,-1.4,10.4,6.4,8);build(171,27,8,6,5);
    for(const y of [-15.6,-5,5])build(141.6,y,5.4,7.6,5);
    for(const x of [153,163])for(const y of [-14,-1])build(x,y,3.9,10.6,7);
    // South of it: the lecture halls either side of Production Engineering, whose workshops run on around a yard.
    hall('lh1',-20.2,25.4,7,7.4,8);hall('lh3',17.3,27.2,7.6,10,8);hall('cat',-37,26,7.4,6.2,6);
    build(-2.8,29.6,19.6,9.6,8);build(-7.9,40.4,8.8,8,4.5);build(5.2,40.4,8,8,4.5);
    build(-1.5,52.6,21.4,4,4.5);build(-5,54.9,4,1,3.6);
    build(19,53.6,3.8,7,4.6,1,'sac');
    // Animal house, Chemical Engineering, Pharmacy around its court, Bioengineering and its shed.
    build(37.5,38,8.4,8.4,4);build(-9.3,65,4.6,10,6.4);
    build(12.2,61.6,11.4,3.6,8.6);build(12.2,70.3,11.4,4,8.6);build(8,65.9,3,5,8.6);build(16.4,65.9,3,5,8.6);
    build(-1,81.2,20,5.4,8.6);for(const x of [-8,-.3,6.4])build(x,78,x<-1||x>1?5.6:3,1.2,8.6);
    build(2.4,89.4,4.8,3.8,3.6);
    // Bus shed, music room and the NCC office.
    build(54.4,46.8,4.6,11,3);build(60,56.7,8.8,4.1,3.6);build(61,70.5,3.4,17,3.6);
    for(let i=0;i<18;i++)build(130+25*(i%3),-130+15*Math.floor(i/3),10,7,6);
    function extrude({x,y,w,d,z,type,birla}){
      if(birla){
        const wing=(i,h)=>project(x+13.6*Math.sin(i*.36),y+10.8*Math.cos(i*.36),h);
        // Match the cut roof and the lower west wing used by the close shot.
        const lid=Array.from({length:14},(_,i)=>wing(i-.5,z));
        const west=(a,h)=>project(x+a,y+10.63,h);
        stroke([wing(12.5,z),wing(-.5,z),wing(-.5,0),wing(12.5,0)],'#b56f7b',.23,true,'#682438');
        stroke([west(-11.3,0),west(-2.42,0),west(-2.42,7.3),west(-11.3,7.3)],'#f2bbb7',.26,true,'#6c3346');
        for(const a of [-11.3,-6.86]){
          stroke([west(a,4.3),west(a+4.44,7.3)],'#fcd1ac',.46);
          stroke([west(a,7.3),west(a+4.44,4.3)],'#fcd1ac',.46);
        }
        plan(rectangle(x-6.86,y+7.9,8.88,5.46,7.3),'#ffcbb4',.2,true,'#ad7e81');
        stroke([project(x-12,y+12.47,0),project(x-3.21,y+11.55,0),project(x-3.21,y+11.55,3.89),project(x-12,y+12.47,3.89)],'#ffc8b7',.23,true,'#ae6865');
        for(let i=0;i<=6;i++){
          const a=h=>wing(i-.5,h),b=h=>wing(i+.5,h);
          stroke([a(0),b(0),b(z),a(z)],'#f2bbb787',.24,true,gradient(...a(z),...a(0),['#b66c73','#8b3c5a','#462035']));
          stroke([a(3.6),b(3.6),b(7.4),a(7.4)],'#ffd6b8',.35,true,'#261829');
          stroke([a(3.7),b(7.3)],'#ffe6c6',.46);stroke([a(7.3),b(3.7)],'#ffe6c6',.46);
        }
        stroke(lid,'#fff1de',.55,true,gradient(...lid[10],...lid[0],['#bb7281','#ffc9ad','#a55671']));
        for(let i=1;i<=6;i++)stroke([lid[i],lid[13-i]],'#6e35596b',.22);
        plan(rectangle(x,y+11,5.95,2.2,3.75),'#fff4e4',.32,true,'#e09ba4');
        return;
      }
      const pts=rectangle(x,y,w,d,z).map(p=>project(...p));
      const h=z*.8;
      const [X,Y]=project(x,y);
      const active=type>0,light=active?'#ffe9f2':'#d9bad9';
      stroke(pts.map(([a,b])=>[a+4,b+h+1]),null,0,true,'#07050db3');
      for(let j=1;j<=2;j++){
        const [a,b]=pts[j],[c,e]=pts[j+1];
        const face=gradient(a,b,c,e+h,active?(j===1?['#d96c91','#803353','#301226']:['#682442','#220d22','#491d32']):(j===1?['#835370','#3e2c46','#241427']:['#40223a','#1a0e20','#2c1529']));
        stroke([[a,b],[c,e],[c,e+h],[a,b+h]],'#9e657881',.42,true,face);
        const cols=Math.max(1,Math.floor((j===1?d:w)/2.1));
        for(let k=1.8;k<h-1;k+=2.4){
          for(let i=0;i<cols;i++){
            const t=(i+.25)/cols,t1=(i+.7)/cols;
            stroke([[mix(a,c,t),mix(b,e,t)+k],[mix(a,c,t1),mix(b,e,t1)+k]],rand()<.28?(active?'#ffbacb':'#d990a3'):'#110916a8',.85);
          }
        }
      }
      const col=type===2?['#ffe6ef','#ffa3c4','#ec4b89']:active?['#fff3eb','#c87e97','#ffcfde']:['#c9aebe','#86677c','#af849f'];
      stroke(pts,light,active?.7:.44,true,gradient(X-w*.45,Y-h-d*.23,X+w*.52,Y-h+d*.27,col));
      if(w>6&&d>6)plan(rectangle(x,y,w-2.4,d-2.4,z),'#331d3c9e',.4,true,'#4b243536');
      if(w>10||d>11)for(const m of [-1,1])plan(rectangle(x+w*.23*m,y,1.8,2.5,z+.3),'#fff2faab',.37,true,'#82506c');
      stroke(pts.slice(0,3),'#fff3fbd4',.38);
    }
    const order=b=>b.main?0:b.x*sn+b.y*cs;
    blocks.sort((a,b)=>order(a)-order(b)).forEach(extrude);
    // Independent point samples retain coordinates in map space. The bright
    // roof rims, paths, lit windows and canopy form different depth layers.
    const pins=[[],[],[],[]];
    function spark(x,y,i){
      if(x<-298||x>580||y<-480||y>210)return;
      pins[i].push(x,y,rand()*PI*2,.62+rand()*.57);
    }
    function string(a,b,n,strand){
      const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
      const steps=Math.ceil(span/n);
      for(let j=0;j<steps;j++){
        const v=(j+.32*rand())/steps;
        spark(mix(a[0],b[0],v),mix(a[1],b[1],v),strand);
      }
    }
    for(const {x,y,w,d,z,type} of blocks){
      const pts=rectangle(x,y,w,d,z).map(a=>project(...a));
      for(let j=0;j<4;j++){
        const k=pts[j];
        string(k,pts[(j+1)%4],type?.87:1.39,type?3:2);
        if(j)string(k,[k[0],k[1]+z*.8],1.51,type?2:1);
      }
    }
    for(const p of roads){
      for(let i=1;i<p.length;i++){
        const a=project(...p[i-1]),b=project(...p[i]);
        const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
        for(const side of [-1,1]){
          const dx=sin(ang)*side*1.94,dy=-cos(ang)*side*1.94;
          string([a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy],1.96,1);
        }
      }
    }
    const pix=ctx.getImageData(0,0,w,h).data;
    const pitch=2.1*s;
    for(let y=0;y<h-pitch;y+=pitch)for(let x=0;x<w-pitch;x+=pitch){
      const u=round(x+rand()*pitch),v=round(y+rand()*pitch),i=4*(u+v*w),l=pix[i];
      if(!pix[i+3]||l<31||l<58&&rand()<.79||l<112&&rand()<.22)continue;
      spark(u/s-332,v/s-505,l>195?3:l>116?2:l>73?1:0);
    }
    // Sort particles spatially once in the atlas worker. A close-up can
    // skip whole squares, and only four trig calls remain per frame.
    const squares=[];
    const samples=pins.map(list=>{
      const cells=Array.from({length:256},()=>[]);
      for(let i=0;i<list.length;i+=4){
        const x=list[i],y=list[i+1],p=list[i+2],a=x*.096+y*.03+p*.4,b=p+y*.019;
        const col=max(0,min(15,Math.floor((x+332)/64))),row=max(0,min(15,Math.floor((y+505)/64)));
        cells[row*16+col].push(x,y,sin(a),cos(a),sin(b),cos(b),list[i+3]);
      }
      const data=new Float32Array(list.length/4*7),boxes=[];
      let start=0;
      for(let j=0;j<cells.length;j++){
        const cell=cells[j];
        if(!cell.length)continue;
        const x=(j%16)*64-332,y=(j>>4)*64-505;
        boxes.push({x,y,start,end:start+cell.length});
        data.set(cell,start);start+=cell.length;
      }
      squares.push(boxes);return data;
    });
    return {blocks,roads,samples,squares};
  }

  const atlasScale=innerWidth<760?2.25:3.05;
  const aw=round(991*atlasScale),ah=round(817*atlasScale);
  let plate,soil,scene,worker,building=false;
  // The atlas builder stays available for the short stretch in which the
  // building is rotating and other buildings rise. Only the latest pose
  // is waiting. Once the interactive view takes over it owns the canvas.
  let offscreen=false,inFlight=null,queued=null,generation=0,uploaded=null;
  function stopFlyover(){
    offscreen=false;canvas.dataset.flyover='local';
    worker?.terminate();worker=null;
    inFlight=queued=null;
    if(approach)draw();
  }
  function submit(job){
    if(inFlight){queued=job;return}
    inFlight=job;
    const samples=uploaded!==motes?motes:null;
    uploaded=motes;
    worker.postMessage({...job,samples});
  }
  function present({data:bitmap}){
    const job=inFlight;
    inFlight=null;
    if(job&&job.generation===generation&&approach&&job.w===w&&job.h===h){
      applyResolution(job.dpr);
      g.globalAlpha=1;
      g.clearRect(0,0,w,h);
      g.drawImage(bitmap,0,0,w,h);
      towerLight(job.approach.t,job.lens);
    }
    bitmap.close();
    if(queued){const pending=queued;queued=null;submit(pending)}
  }
  function prepareOnce(){
    if(building)return;
    building=true;
    function ready(){
      canvas.dataset.flyover=offscreen?'worker':'local';
      if(!offscreen)for(const b of scene.blocks){
        b.delay=.25+.43*Math.pow(clamp((hypot(b.x,b.y)-18)/527,0,1),.65)+.022*sin(b.x*.72+b.y);
      }
      if(approach)draw();
      window.dispatchEvent(new Event("summit:atlas"));
      wake();
    }
    function local(){
      plate=document.createElement('canvas');soil=document.createElement('canvas');
      for(const c of [plate,soil]){c.width=aw;c.height=ah}
      scene=prepare(plate,soil,atlasScale);ready();
    }
    if(!window.Worker||!window.OffscreenCanvas)return local();
    try{
      const init='const project='+project.toString()+',mix='+mix.toString()+
        ',prepare='+prepare.toString()+',paintRiver='+paintRiver.toString()+';const {PI,round,max,min,cos,sin}=Math;';
      const src=init+'const {abs}=Math,clamp='+clamp.toString()+',smooth='+smooth.toString()+';'+
        [paintAtlas,layGround,raise,model].map(fn=>fn.toString()).join('\n')+`
        let g,w,h,motes,soil,scene,approach,buffer;
        function render({data:d}){
          ({w,h,approach}=d);
          if(d.samples)motes=d.samples;
          const width=round(w*d.dpr),height=round(h*d.dpr);
          if(!buffer){buffer=new OffscreenCanvas(width,height);g=buffer.getContext('2d')}
          if(buffer.width!==width)buffer.width=width;
          if(buffer.height!==height)buffer.height=height;
          g.setTransform(d.dpr,0,0,d.dpr,0,0);
          g.lineCap=g.lineJoin='round';g.globalAlpha=1;
          layGround(approach.t,d.lens);
          model(approach.t,d.lens);
          const frame=buffer.transferToImageBitmap();
          self.postMessage(frame,[frame]);
        }
        self.onmessage=({data})=>{
          Object.assign(self,data);
          const a=new OffscreenCanvas(aw,ah),b=new OffscreenCanvas(aw,ah);
          const model=prepare(a,b,atlasScale);
          const c=a.transferToImageBitmap(),d=b.transferToImageBitmap();
          // Keep only the immutable ground and a few building coordinates.
          // Transfer all sample arrays and the full interactive atlas.
          model.blocks.forEach(b=>{
            b.delay=.25+.43*Math.pow(clamp((Math.hypot(b.x,b.y)-18)/527,0,1),.65)+.022*sin(b.x*.72+b.y);
          });
          scene={blocks:model.blocks,roads:model.roads};soil=d;
          const arrays=model.samples.map(a=>a.buffer);
          try{self.postMessage([c,d,model,true],[c,...arrays])}
          catch{self.postMessage([c,d,model,false],[c,d,...arrays])}
          self.onmessage=render;
        }`;
      const url=session.objectURL(new Blob([src],{type:'text/javascript'}));
      worker=session.worker(url);URL.revokeObjectURL(url);
      worker.onmessage=e=>{
        [plate,soil,scene,offscreen]=e.data;
        if(offscreen){
          worker.onmessage=present;
          worker.onmessageerror=worker.onerror=stopFlyover;
        }else worker.terminate();
        ready();
      };
      worker.onerror=()=>{worker.terminate();local()};
      worker.postMessage({riverLine,edge,cs,sn,angle,gate,drive,ring,avenue,upper,cross,aw,ah,atlasScale,towerBlocks});
    }catch{worker?.terminate();local()}
  }
  // The canvas can be larger than the space kept for the map: room is that space on it, cx and cy its middle.
  // plain: how much of the drawn plate shows. The rest is left to the 3D campus behind.
  let room=[0,0,0,0],cx=0,cy=0,plain=1;
  let w=0,h=0,base=1,dpr=1,active=false,raf=0,last=0,clock=0;
  let high=1,travelScale=1,sharpen=0,slow=0,requestedDpr=1;
  const callouts=document.createElement('canvas'),labelsCtx=callouts.getContext('2d');
  let labelKey='',cachedTargets=[];
  document.fonts.ready.then(session.guard(()=>{labelKey='';wake()}));
  let scouting=null,scoutTime=0;
  let current=null,allowed=keys,pose=full.slice(),flight=null,drag=null,targets=[];
  let particle=0,dots=false,routeTime=0,ripple=0;
  const zoomLimit=6.1;
  // Keep the user's interactive pose separate from the approach. The last
  // projected frame is exactly the pose they left, even after a reverse scroll.
  let view=pose,approach=null,motes=null;
  const point=([x,y])=>[(x-view[0])*base*view[2]+cx,(y-view[1])*base*view[2]+cy];
  function sampleTower(img){
    if(motes||!img.naturalWidth)return;
    const c=document.createElement('canvas');
    c.width=322;c.height=194;
    const cg=c.getContext('2d',{willReadFrequently:true});
    cg.drawImage(img,0,0,322,194);
    const pixels=cg.getImageData(0,0,322,194).data;
    const raw=[];
    let seed=71;
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let j=0;j<194;j++)for(let i=0;i<322;i++){
      const k=(j*322+i)*4,u=(i+.5)/322,v=(j+.5)/194;
      if(pixels[k+3]<100||pixels[k]<32||v>.83||noise()>pixels[k]/610)continue;
      const axis=u-.578;
      const x=axis<0?axis*79:axis*100;
      const tower=abs(x)<6;
      const top=tower?26:11;
      const z=clamp((.713-v)*(tower?39:35),0,top);
      const y=tower?-8:(noise()<.75?13.5:-6.5);
      raw.push(u-.5,v-.5,x,y,z,noise()-.5,noise()-.5,.4+noise()*.98);
    }
    motes=new Float32Array(raw);
  }
  // Shared painter's order for the static atlas and the rotating model.
  // The caps are shallow ledges with an open lantern on top.
  const towerBlocks=[
    [0,-10,84,7,11],[0,-11,15,8,15],[0,-11,8,7,24],[0,-11,5.6,5.3,28],
    [-40,0,6,16,11],[-16,0,6,16,11],[16,0,6,16,11],[40,0,6,16,11],
    [0,6,24,5,10],[0,10,84,7,11],[0,13,15,4,13]
  ];
  // Express zoom as distance to the tower. Interpolating distance in log
  // space gives a steady pullback while the axis of the lens lifts.
  function lookAt(t){
    const {scale,span}=approach;
    const tilt=smooth((t-.148)/.405);
    const yaw=angle*tilt,slant=.68*tilt,up=1.08-.28*tilt;
    const zoom=smooth((t-.265)/.725);
    const drift=smooth((t-.6)/.4);
    const z0=span/84,z1=base*pose[2];
    const z=z0*Math.pow(z1/z0,zoom)/scale;
    const lockX=11*sin(yaw)-6.6*(1-smooth((t-.212)/.237));
    const lockY=-8.38-6.82*tilt;
    view=[mix(lockX,pose[0]*z1/z,drift),mix(lockY,pose[1]*z1/z,drift),z/base];
    return {yaw,slant,up,scale,z,X:cx-view[0]*z,Y:cy-view[1]*z};
  }

  // Draw the ground plane at the same pitch as the buildings. An expanding
  // edge of light picks out each road before the neighbouring roofs rise.
  // Inverse-project the four viewport corners, then sample only the
  // visible texels. Close passes can otherwise magnify a 3k atlas to a
  // surface tens of thousands of pixels wide on a software renderer.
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
  function layGround(t,lens){
    if(!soil||t<=.149)return;
    const {z,X,Y,yaw,slant,scale}=lens;
    const a=yaw-angle,c=cos(a),s=sin(a);
    const reach=24+smooth((t-.136)/.683)*775;
    const land=smooth((t-.149)/.27);
    g.save();
    g.translate(X,Y);
    g.transform(c*z,s*slant*z,-s*z/.68,c*slant*z/.68,0,0);
    g.globalAlpha=land;
    paintAtlas(g,soil,-332,-505);
    g.restore();
    if(t>.765)return;
    g.save();
    g.translate(X,Y);g.scale(1,max(.27,slant));
    const r=max(1,z*reach);
    const fade=g.createRadialGradient(0,0,r*.55,0,0,r);
    fade.addColorStop(0,'#fff');fade.addColorStop(.65,'#fffc');fade.addColorStop(1,'#fff0');
    g.globalCompositeOperation='destination-in';g.fillStyle=fade;
    g.fillRect(-X,-Y*4,w,h*4);
    g.globalCompositeOperation='lighter';
    const intensity=smooth((t-.14)/.175)*(1-smooth((t-.43)/.31));
    g.globalAlpha=intensity;
    const aura=g.createRadialGradient(0,0,r*.29,0,0,r);
    aura.addColorStop(0,'#ff337000');aura.addColorStop(.65,'#ff296c25');aura.addColorStop(1,'#ff2a6c00');
    g.fillStyle=aura;g.fillRect(-r,-r,2*r,2*r);
    for(let j=0;j<4;j++){
      g.beginPath();g.arc(0,0,r*(.68+.047*j),0,PI*2);
      g.strokeStyle=j===1?'#ff8bb48c':'#ff64942e';g.lineWidth=(j===1?1.1:.74)/scale;g.stroke();
    }
    g.restore();
    if(t>.705||!scene)return;
    g.save();g.translate(X,Y);g.scale(z,z*slant);g.rotate(yaw);
    g.globalAlpha=intensity;
    g.beginPath();
    for(const road of scene.roads){
      g.moveTo(road[0][0],road[0][1]);
      for(let i=1;i<road.length;i++)g.lineTo(road[i][0],road[i][1]);
    }
    g.strokeStyle='#ff5d8b66';g.lineWidth=2/z/scale;g.stroke();
    g.strokeStyle='#ffa8cfb8';g.lineWidth=.92/z/scale;g.stroke();
    const wave=g.createRadialGradient(0,0,reach*.36,0,0,reach*1.08);
    wave.addColorStop(0,'#fff');wave.addColorStop(1,'#fff0');
    g.globalAlpha=1;g.globalCompositeOperation='destination-in';
    // Keep this destination mask bounded by the viewport. A 5000-unit
    // rectangle under a large zoom can otherwise request a huge layer.
    g.fillStyle=wave;
    const extent=(max(abs(X),abs(w-X))+max(abs(Y),abs(h-Y))/max(.0001,slant))/z;
    const bound=min(2500,extent);
    g.fillRect(-bound,-bound,bound*2,bound*2);
    g.restore();
  }

  function raise(b,t,lens){
    const amount=smooth((t-b.delay)/.192);
    if(!amount||b.main)return;
    const {X,Y,z,ca,sa,slant,up,scale}=lens;
    const x=X+(b.x*ca-b.y*sa)*z,y=Y+(b.x*sa+b.y*ca)*z*slant;
    const reach=(b.w+b.d)*z*.55;
    if(x+reach<0||x-reach>w||y+reach<0||y-reach-b.z*z>h)return;
    const a=b.w*ca*z*.5,c=b.w*sa*z*.5*slant,d=b.d*sa*z*.5,e=b.d*ca*z*.5*slant;
    const depth=amount*b.z*up*z;
    const v=y-depth;
    g.globalAlpha=smooth(amount*2.1);
    g.lineWidth=.8/scale;
    const light=b.type?'#ffd4df':'#c7a1bd';
    function face(ax,ay,bx,by,color){
      g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.lineTo(bx,by+depth);g.lineTo(ax,ay+depth);g.closePath();
      g.fillStyle=color;g.fill();g.strokeStyle='#ed92aa70';g.stroke();
      if(depth<6||!b.type&&z<1.55)return;
      g.beginPath();
      for(let k=2*z;k<depth-1;k+=2.04*z){
        g.moveTo(ax,ay+k);g.lineTo(bx,by+k);
      }
      g.setLineDash([.92*z,1.11*z]);g.lineWidth=max(.48,z*.59);
      g.strokeStyle='#ffbdd0ad';g.stroke();g.setLineDash([]);g.lineWidth=.8/scale;
    }
    face(x+a+d,v+c-e,x+a-d,v+c+e,b.type?'#ab4765':'#702e52');
    face(x+a-d,v+c+e,x-a-d,v-c+e,b.type?'#64253e':'#37142d');
    g.beginPath();g.moveTo(x-a+d,v-c-e);g.lineTo(x+a+d,v+c-e);g.lineTo(x+a-d,v+c+e);g.lineTo(x-a-d,v-c+e);g.closePath();
    g.fillStyle=b.type?'#d293ab':'#87637f';g.fill();g.strokeStyle=light;g.stroke();
    if(amount<.999){
      g.globalAlpha=sin(PI*amount)*.8;g.fillStyle='#ff7ea7';g.fill();
      g.strokeStyle='#fff4f2';g.lineWidth=1.3/scale;g.stroke();
    }
    g.globalAlpha=1;
  }
  function model(t,lens){
    const {z,X,Y,yaw,slant:elevation,up,scale}=lens;
    const ca=cos(yaw),sa=sin(yaw);
    lens.ca=ca;lens.sa=sa;
    const map=(x,y,a)=>[X+(x*ca-y*sa)*z,Y+((x*sa+y*ca)*elevation-a*up)*z];
    const fade=smooth((t-.154)/.158);
    const blocks=t>.25?scene?.blocks||[]:[];
    const behind=b=>b.x*sn+b.y*cs<0;
    for(const b of blocks)if(behind(b))raise(b,t,lens);
    function plane(pts,ink,line){
      g.beginPath();g.moveTo(...pts[0]);
      for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
      g.closePath();g.fillStyle=ink;g.fill();g.strokeStyle=line;g.lineWidth=.85;g.stroke();
    }
    if(fade>.001){
      g.globalAlpha=fade;
      for(const [x,y,a,b,c] of towerBlocks){
        const L=x-a/2,R=x+a/2,B=y-b/2,F=y+b/2;
        const A=map(L,F,c),D=map(R,F,c),C=map(R,B,c);
        const grad=g.createLinearGradient(A[0],A[1],A[0],A[1]+z*c*up);
        grad.addColorStop(0,'#aa536d');grad.addColorStop(1,'#2d1226');
        plane([C,D,map(R,F,0),map(R,B,0)],'#5e2845','#ff92bd');
        plane([A,D,map(R,F,0),map(L,F,0)],grad,'#ffc1d0');
        if(c===28){
          const line='#ffb4bf';
          for(let m=-1;m<=1;m++){
            plane([map(m*1.93-.53,F,23),map(m*1.93+.53,F,23),map(m*1.93+.53,F,13),map(m*1.93-.53,F,13)],'#52122b',line);
          }
          plane([map(-3,F,27.7),map(3,F,27.7),map(3,F,25),map(-3,F,25)],'#ffddaf','#ffd5df');
          plane([A,D,map(0,y,30.2)],'#e05282','#ffd5e3');
          plane([D,C,map(0,y,30.2)],'#ff9cae','#fff0fc');
          continue;
        }
        if(a>5&&c<=24){
          g.beginPath();
          for(let m=L+1;m<R-.6;m+=2.1){
            for(let l=2;l<c-1;l+=2.6){
              g.moveTo(...map(m,F,l));g.lineTo(...map(m+.83,F,l));
            }
          }
          g.lineWidth=max(.6,z*.86);g.strokeStyle='#310d22';g.stroke();
        }
        plane([A,D,C,map(L,B,c)],c>=24?'#ffd1d9':'#b67694','#ffe7ee');
      }
    }
    for(const b of blocks)if(!behind(b))raise(b,t,lens);
    if(motes&&t>.045&&t<.486){
      const pull=smooth((t-.107)/.31);
      const alpha=(w<470?.49:.82)*smooth((t-.045)/.119)*(1-smooth((t-.247)/.239));
      const spread=sin(pull*PI);
      const {sw,sh}=approach;
      g.globalCompositeOperation='lighter';
      for(let group=0;group<3;group++){
        g.globalAlpha=alpha*[.86,.72,.48][group];
        g.fillStyle=['#ffabbd','#ff375d','#ffe3ed'][group];
        for(let i=group*8;i<motes.length;i+=24){
          const x=motes[i+2],y=motes[i+3],a=motes[i+4];
          const dx=X+(x*ca-y*sa)*z;
          const dy=Y+((x*sa+y*ca)*elevation-a*up)*z;
          const r=motes[i+7]*(1.18+.41*spread)/Math.sqrt(scale);
          const px=mix(w*.5+motes[i]*sw,dx,pull)+spread*motes[i+5]*w*.056;
          const py=mix(h*.5+motes[i+1]*sh,dy,pull)+spread*(motes[i+6]-.08)*h*.123;
          if(px>-r&&py>-r&&px<w&&py<h)g.fillRect(px,py,r,r);
        }
      }
      g.globalCompositeOperation='source-over';
    }
    g.globalAlpha=1;
  }
  function fly(state){
    if(!approach&&!state)return;
    approach=state;
    if(state&&state.t>.004)prepareOnce();
    // CSS moves the panel at native display cadence. Scale only the
    // temporary backing store during demanding parts of the flyover.
    clearTimeout(sharpen);
    if(state&&state.busy&&state.t<.89)resolution(travelScale);
    if(!state||state.t>.94)resolution(high);
    if(state&&requestedDpr<high)sharpen=setTimeout(()=>{
      if(approach===state&&!document.hidden){resolution(high);draw()}
    },175);
    if(w&&h&&!document.hidden){
      if(raf)cancelAnimationFrame(raf);
      raf=0;
      draw(performance.now());
      if(!state)wake();
    }
  }
  function resolution(ratio,force=false){
    requestedDpr=ratio;
    // Changing the backing size clears a canvas. Keep the last complete
    // image on screen until the replacement frame arrives from the worker.
    if(!force&&offscreen&&approach&&approach.t>.045&&approach.t<.695)return;
    applyResolution(ratio,force);
  }
  function applyResolution(ratio,force=false){
    if(!force&&ratio===dpr)return;
    dpr=ratio;
    const a=round(w*dpr),b=round(h*dpr);
    if(a!==canvas.width)canvas.width=a;
    if(b!==canvas.height)canvas.height=b;
    labelKey='';
    g.setTransform(dpr,0,0,dpr,0,0);g.lineCap=g.lineJoin='round';
  }
  function resize(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=min(2.25,max(1.65,devicePixelRatio||1),Math.sqrt(1850000/(width*height)));
    const a=canvas.getBoundingClientRect(),b=canvas.parentElement.getBoundingClientRect();
    const place=[b.left-a.left,b.top-a.top,b.right-a.left,b.bottom-a.top].map(round);
    if(w===width&&h===height&&ratio===high&&place.join()===room.join())return;
    w=width;h=height;high=ratio;room=place;cx=(room[0]+room[2])*.5;cy=(room[1]+room[3])*.5;labelKey='';
    travelScale=min(high,max(1.03,Math.sqrt(465000/(w*h))));
    base=min((room[2]-room[0])/590,(room[3]-room[1])/505);
    resolution(high,true);wake();
  }
  let paused=false;
  function wake(){
    if(!paused&&active&&!document.hidden&&!raf)raf=requestAnimationFrame(frame);
  }
  function move(to,ms=1100,arc=0){
    const a=pose.slice();
    last=0;
    if(reduce.matches||!active){pose=to;flight=null}
    else flight={a,to,ms,time:0,arc};
    wake();
  }
  function focus(id){
    const [x,y]=pin(id),z=sites[id][5];
    const distance=hypot(pose[0]-x,pose[1]-y);
    const arc=clamp((distance-42)/215,0,1)*min(1.94,pose[2]*.55);
    move([x,y-13,z],860+min(distance,330)*1.65,arc);
    routeTime=reduce.matches?2:0;ripple=0;
  }
  function select(id){
    current=id;
    if(id)focus(id);else move(full.slice(),980);
    notice.textContent=id?'Showing '+names(id)+', proposed venue.':'Campus overview. Select an event to view its proposed venue.';
    fit.setAttribute('aria-label',id?'Show full campus':'Reset campus view');
    canvas.setAttribute('aria-label',(id?names(id)+', proposed venue. ':'BIT Mesra campus. ')+'Select an event to locate it. Use arrow keys to pan, plus and minus to zoom and Home to reset.');
  }
  function zoom(factor){
    const [x,y,z]=flight?.to||pose;
    const value=clamp(z*factor,1,zoomLimit);
    move(value<=1?full.slice():[x,y,value],395);
  }
  function pan(x,y){
    flight=null;
    const bound=1-1/pose[2];
    pose[0]=clamp(pose[0]+x/base/pose[2],full[0]-332*bound,full[0]+334*bound);
    pose[1]=clamp(pose[1]+y/base/pose[2],full[1]-322*bound,full[1]+319*bound);
    wake();
  }
  let cursorX=-500,cursorY=-500,heat=0,hover=0;
  session.listen(canvas, 'pointermove',e=>{
    if(e.pointerType==='touch'||reduce.matches||(!dots&&particle<.01))return;
    cursorX=e.offsetX;cursorY=e.offsetY;hover=1;wake();
  },{passive:true});
  session.listen(canvas, 'pointerleave',()=>{hover=0;wake()});
  const pal=['#bb458a','#ff519b','#ff95b4','#fff2ee'];
  const specks=pal.map(color=>{
    const tile=document.createElement('canvas');tile.width=tile.height=24;
    const c=tile.getContext('2d'),r=c.createRadialGradient(12,12,0,12,12,12);
    r.addColorStop(0,color);r.addColorStop(.36,color);r.addColorStop(.48,color+'bd');r.addColorStop(.62,color+'36');r.addColorStop(1,color+'00');
    c.fillStyle=r;c.fillRect(0,0,24,24);return tile;
  });
  function illuminate(z,strength){
    if(!scene||strength<=.002)return;
    // Point positions are stable between frames. Two slow wave directions
    // and a local falloff keep windows legible even with the cursor nearby.
    const dx=cx-view[0]*z,dy=cy-view[1]*z;
    const left=(-dx-7)/z,right=(w-dx+7)/z,top=(-dy-7)/z,bottom=(h-dy+7)/z;
    const motion=reduce.matches?0:1;
    const pulse=motion*Math.sin(particle*PI);
    const lift=.55+min(1.25,z*.46);
    const colors=pal;
    const s1=sin(clock*1.41),c1=cos(clock*1.41),s2=sin(clock*1.76),c2=cos(clock*1.76);
    const size=clamp(.76+z*.37,.89,2);
    const small=w<450&&z<1.1;
    const spread=lift*((small?.56:.67)+1.81*pulse)*motion;
    g.save();g.globalCompositeOperation='lighter';
    for(let i=0;i<4;i++){
      const a=scene.samples[i];
      const stride=small&&i<3?14:7;
      const dotScale=size*[.94,.88,1,1.1][i];
      const shift=spread*(1-i*.138);
      g.globalAlpha=strength*(small?.81:1)*[.45,.66,.84,.93][i];g.fillStyle=colors[i];
      for(const cell of scene.squares[i]){
        if(cell.x>right||cell.x+64<left||cell.y>bottom||cell.y+64<top)continue;
        for(let j=cell.start;j<cell.end;j+=stride){
          const x=a[j],y=a[j+1];
          if(x<left||x>right||y<top||y>bottom)continue;
          const seed=a[j+6];
          const drift=a[j+2]*c1+a[j+3]*s1;
          const ripple=a[j+5]*c2-a[j+4]*s2;
          let u=x*z+dx+(drift+.42*ripple)*shift;
          let v=y*z+dy+(.86*ripple-.47*drift)*shift;
          if(heat>.01){
            const ex=u-cursorX,ey=v-cursorY,d=ex*ex+ey*ey;
            if(d<6820){
              const kick=heat*(1-d/6820)**2*.17;
              u+=kick*ex;v+=kick*ey;
            }
          }
          const r=dotScale*(seed+.145*motion*ripple);
          if(z>1.6&&r>1.6)g.drawImage(specks[i],u-r,v-r,r*2,r*2);
          else g.fillRect(u-r*.5,v-r*.5,r,r);
        }
      }
    }
    g.restore();
  }
  function path(pts,length,color,thickness){
    g.beginPath();
    for(let i=0;i<pts.length;i++){
      const [x,y,l]=pts[i];
      if(i&&l>length){
        const [a,b,j]=pts[i-1],k=(length-j)/(l-j);
        g.lineTo(...point([mix(a,x,k),mix(b,y,k)]));break;
      }
      g.lineTo(...point([x,y]));
    }
    g.strokeStyle=color;g.lineWidth=thickness;g.stroke();
  }
  function dot(x,y,r,c){
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
  }
  function halo(x,y,r,col){
    const glow=g.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,col);glow.addColorStop(1,'#ff0a5800');
    g.fillStyle=glow;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function tag(title,x,y,on=false,dir=0){
    g.font=(on?'bold ':'')+(on?(w<405?13:15):12)+'px "Clash Display", sans-serif';
    const tw=Math.ceil(g.measureText(title).width)+(on?24:15),th=on?32:22;
    const l=clamp(x-tw*.5+dir*tw*.5,9,w-tw-9),t=clamp(y-th,7,h-th-5);
    g.fillStyle=on?'#ff397b':'#0a070feb';
    g.beginPath();g.roundRect(l,t,tw,th,on?5:3);g.fill();
    if(!on){g.lineWidth=.7;g.strokeStyle='#f8c0dc4d';g.stroke()}
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=on?'#10060c':'#f3ecf2';
    g.fillText(title,l+tw*.5,t+th*.51);
    return [l,t,tw,th];
  }
  function towerLight(t,lens){
    if(t>.265&&t<.967){
      const {yaw,up,slant,X,Y,scale,z}=lens;
      const x=X+11*sin(yaw)*z,y=Y-(11*cos(yaw)*slant+28*up)*z;
      const a=smooth((t-.265)/.16)*(1-smooth((t-.844)/.123));
      g.save();
      const vignette=g.createRadialGradient(x,y,0,x,y,Math.max(w*.51,h*.53));
      vignette.addColorStop(0,'#18001600');vignette.addColorStop(.38,'#10051724');vignette.addColorStop(1,'#070408cc');
      g.globalAlpha=a;g.fillStyle=vignette;g.fillRect(0,0,w,h);
      g.translate(x,y);g.scale(1/scale,1/scale);
      g.globalCompositeOperation='lighter';g.globalAlpha=a;
      halo(0,0,85,'#ff366b68');halo(0,0,19,'#ff547dc5');dot(0,0,2.6,'#fff5e7');
      const height=min(62,h*scale*.095)*smooth((t-.27)/.18);
      const line=g.createLinearGradient(0,0,0,-height);
      line.addColorStop(0,'#ff588e66');line.addColorStop(1,'#ffe5f4');
      g.strokeStyle=line;g.lineWidth=1;
      g.beginPath();g.moveTo(0,-5);g.lineTo(0,-height);g.stroke();
      g.globalAlpha=a*smooth((t-.36)/.08);
      g.globalCompositeOperation='source-over';
      g.fillStyle='#110811ea';g.strokeStyle='#ffb4d291';
      g.beginPath();g.roundRect(-69,-height-31,138,29,5);g.fill();g.stroke();
      g.fillStyle='#fff5f8';g.textAlign='center';g.textBaseline='middle';
      g.font='14px "Clash Display", sans-serif';g.fillText('MAIN BUILDING',0,-height-16);
      g.restore();
    }
  }
  // While an event is open the campus goes dark around its venue. The dark sheet is cut to the
  // outline of the buildings, and whatever stands in front of them covers the opening again.
  const sheet=document.createElement('canvas'),sheetCtx=sheet.getContext('2d');
  const lit=Object.fromEntries(keys.map(k=>[k,0]));
  let dim=0,sheetKey='',venues=null;
  function outline({x,y,w,d,z}){
    const a=x-w/2,b=x+w/2,c=y-d/2,e=y+d/2;
    sheetCtx.beginPath();
    for(const p of [[a,c,z],[b,c,z],[b,c,0],[b,e,0],[a,e,0],[a,e,z]])sheetCtx.lineTo(...point(project(...p)));
    sheetCtx.closePath();
  }
  function findVenues(){
    const depth=b=>b.main?0:b.x*sn+b.y*cs;
    venues={};
    for(const k of keys){
      const [,x,y]=sites[k];
      const own=k==='lawn'?[{x:0,y:-93,w:44,d:134,z:0}]:
        scene.blocks.filter(b=>b.type>0&&(k==='main'?b.main:k==='gp'?b.birla:b.site===k));
      const near=k==='lawn'?-60:max(...own.map(depth));
      venues[k]={own,front:scene.blocks.filter(b=>!own.includes(b)&&depth(b)>near&&hypot(b.x-x,b.y-y)<95)};
    }
  }
  function fadeVenues(dt){
    const ease=(v,to)=>reduce.matches||abs(to-v)<.004?to:v+(to-v)*(1-exp(-6*dt));
    dim=ease(dim,current?1:0);
    // the last venue stays lit until the rest of the campus is back
    for(const k of keys)lit[k]=ease(lit[k],k===current||!current&&dim>.02&&lit[k]>.5?1:0);
  }
  function spotlight(alpha){
    if(!scene||dim<.004||alpha<=0)return;
    if(!venues)findVenues();
    const open=keys.filter(k=>lit[k]>.004),key=[w,h,...view,...open.map(k=>k+lit[k])].join('/');
    if(sheetKey!==key){
      sheetKey=key;
      const k=min(1,900/max(w,h)),c=sheetCtx;
      if(sheet.width!==round(w*k)||sheet.height!==round(h*k)){sheet.width=round(w*k);sheet.height=round(h*k)}
      c.setTransform(k,0,0,k,0,0);
      c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);
      c.fillStyle='#070309';c.fillRect(0,0,w,h);
      for(const id of open){
        c.globalCompositeOperation='destination-out';c.globalAlpha=lit[id];
        for(const b of venues[id].own){outline(b);c.fill()}
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        for(const b of venues[id].front){outline(b);c.fill()}
        // a little of the light falls on the ground around it
        const [x,y]=point(pin(id,false)),r=46*base*view[2],glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#0008');glow.addColorStop(1,'#0000');
        c.globalCompositeOperation='destination-out';c.globalAlpha=lit[id];
        c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);c.fillStyle='#070309';
      }
    }
    g.globalAlpha=.68*dim*alpha;g.drawImage(sheet,0,0,w,h);g.globalAlpha=1;
  }
  let paintedFlyover=false;
  function draw(){
    const t=approach?.t??1;
    let lens;
    if(approach)lens=lookAt(t);else view=pose;
    // The first visible pose must be ready for the same paint as the
    // departing facade, even if the first sample is halfway into the flight.
    if(!approach||t<=.045)paintedFlyover=false;
    if(offscreen&&paintedFlyover&&t>.045&&t<.695){
      targets=[];
      submit({approach,lens,w,h,dpr:requestedDpr,generation});
      return;
    }
    if(inFlight){generation++;queued=null}
    applyResolution(requestedDpr);
    g.globalAlpha=1;
    g.clearRect(0,0,w,h);
    const z=base*view[2];
    const [l,t0]=point([-332,-505]),dw=aw*z/atlasScale,dh=ah*z/atlasScale;
    const fixed=scene?smooth((t-.741)/.116):0;
    targets=[];
    if(approach&&fixed<1&&t>.045){
      layGround(t,lens);
      model(t,lens);
      paintedFlyover=true;
    }
    if(plate&&fixed>0){
      if(plain<1&&particle){g.globalAlpha=particle*.55*(1-plain);g.fillStyle='#060507';g.fillRect(0,0,w,h)}
      g.globalAlpha=fixed*(1-particle*.62)*plain;
      if(!plain);
      else if(z>2){g.save();g.translate(l,t0);g.scale(z,z);paintAtlas(g,plate,0,0);g.restore()}
      else g.drawImage(plate,l,t0,dw,dh);
      g.globalAlpha=1;
      illuminate(z,particle*fixed);
    }
    towerLight(t,lens);
    if(!plate||t<.695)return;
    spotlight(smooth((t-.899)/.094));
    const progress=smooth((t-.695)/.26);
    const trace=!approach&&scouting&&allowed.includes(scouting)&&scouting!==current;
    const id=trace?scouting:(current||'main'),route=paths[id];
    const amount=trace?smooth((clock-scoutTime)/.52):current?smooth(routeTime/1.08):1;
    const length=route.len*amount*progress;
    const emphasis=.75+.25*min(pose[2],2.5);
    g.globalAlpha=progress*(current?1:.86);
    const routeColor=trace?[['#ff830a2b',13],['#ff996881',6],['#ffbc62',2.9],['#fffada',1.14]]:
      [['#fc0e5421',13],['#fc0e565c',6],['#ff3278',2.9],['#fff0f6',.86]];
    for(const [a,b] of routeColor)path(route.pts,length,a,b*emphasis);
    if(trace){
      const [x,y]=point(pin(scouting));
      halo(x,y,35+6*sin(clock*5),'#ffd984c4');dot(x,y,4,'#fff8ac');
    }
    g.globalAlpha=1;
    if(!reduce.matches){
      // The lights follow the same polyline as the highlighted approach.
      for(let i=1;i<route.pts.length;i++){
        const [x,y,m]=route.pts[i],[a,b,j]=route.pts[i-1];
        const step=40/z;
        if(max(a,x)<view[0]-(w+10)/z||min(a,x)>view[0]+(w+10)/z||
          max(b,y)<view[1]-(h+10)/z||min(b,y)>view[1]+(h+10)/z)continue;
        for(let u=j+(clock*step*.65-j%step+step)%step;u<=min(length,m);u+=step){
          const k=(u-j)/(m-j),[cx,cy]=point([mix(a,x,k),mix(b,y,k)]);
          if(cx<0||cy<0||cx>w||cy>h)continue;
          halo(cx,cy,9,'#ff77b0bf');dot(cx,cy,1.8,'white');
        }
      }
      for(let i=1;i<80+particle*53;i++){
        const u=(i*79.72)%w,v=(i*177.13)%h;
        const x=u+6*sin(i+clock*.72),y=v+7*cos(i*4-clock*.55);
        const k=(sin(i+clock*1.84)+1)*.5;
        g.globalAlpha=k*.72*progress;
        dot(x,y,.46+.64*k,i%3?'#ff6fa3':'#ffcae4');
      }
    }
    g.globalAlpha=smooth((t-.899)/.094);targets=[];
    if(t<.899)return;
    // When the map is still, the names, leaders and hit targets are
    // identical even as the route and particles continue moving.
    if(t<1||flight||drag)paintLabels();
    else{
      const key=[...view,current,...allowed].join('/');
      if(labelKey!==key){
        const live=g;
        if(callouts.width!==canvas.width)callouts.width=canvas.width;
        if(callouts.height!==canvas.height)callouts.height=canvas.height;
        labelsCtx.setTransform(dpr,0,0,dpr,0,0);
        labelsCtx.clearRect(0,0,w,h);
        labelsCtx.lineCap=labelsCtx.lineJoin='round';
        g=labelsCtx;
        try{paintLabels()}finally{g=live}
        cachedTargets=targets;labelKey=key;
      }else targets=cachedTargets;
      g.globalAlpha=1-.5*dim;g.drawImage(callouts,0,0,w,h);g.globalAlpha=1;
    }
    if(!current||t<.89)return;
    const [x,y]=point(pin(current)),[fx,fy]=point(pin(current,false));
    if(x<room[0]||x>room[2]||y<room[1]||y>room[3])return;
    const a=(.55+.45*smooth(routeTime/.8))*smooth((t-.899)/.1);
    const loop=reduce.matches?.35:(ripple*.69)%1;
    const r=10+loop*27;
    halo(fx,fy-6,54*emphasis,'#ff006db5');
    for(const radius of [r,11]){
      g.beginPath();g.ellipse(fx,fy,radius,radius*.55,0,0,2*PI);
      g.globalAlpha=(radius===r?1-loop:.93)*a;
      g.strokeStyle='#ff76ac';g.lineWidth=1.65;g.stroke();
    }
    g.globalAlpha=a;
    const lift=h<320?21:30;
    const beacon=g.createLinearGradient(x,y-lift,x,fy+7);
    beacon.addColorStop(0,'#ff005300');beacon.addColorStop(.92,'#ff3f82a6');beacon.addColorStop(1,'#ff60ae00');
    g.fillStyle=beacon;g.beginPath();g.moveTo(x-17,y-lift);g.lineTo(x+17,y-lift);g.lineTo(x+6,fy);g.lineTo(x-6,fy);g.fill();
    g.strokeStyle='#ffb4d2';g.lineWidth=1.6;
    g.beginPath();g.moveTo(x,fy);g.lineTo(x,y-lift-5);g.stroke();
    halo(x,y,22,'#ff327bce');dot(x,y,6,'#ff347c');dot(x,y,3.5,'#fff');
    tag(names(current),x,y-lift-5,true);
    g.globalAlpha=1;
  }
  function paintLabels(){
    // The heading and caption are printed over the map: no name goes behind them.
    const sheet=canvas.getBoundingClientRect();
    const labelBox=[...document.querySelectorAll('#events .kicker,#events-h,.map-bar .compass,.map-caption,.map-bar .draft')].map(n=>{
      const r=n.getBoundingClientRect();
      return [r.left-sheet.left,r.top-sheet.top,r.width,r.height];
    });
    const wide=room[2]-room[0],high=room[3]-room[1],close=wide<475||high<340;
    const labels=[
      ['Main Building',0,-11,'main',-1,-1],['G.P. Birla',64,-360,'gp',1,-1],
      ['Main Gate',...gate,null,-1,-1],['CAT Hall',-30,43,'cat',-1,-1],
      ['LH-1',-11,72,'lh1',-1,1],['R&D',66,0,'rd',1,-1],
      ['LH-3',27,53,'lh3',1,1],['SAC',65,65,'sac',1,1],
      ['Upper Lawn',0,-63,'lawn',1,-1]
    ];
    const fits=([x,y,w,h])=>labelBox.every(([a,b,c,d])=>x+w+4<a||x>a+c+4||y+h+5<b||y>b+d+5);
    if(current){
      const [x,y]=point(pin(current));
      labelBox.push([x-99,y-86,198,92]);
    }
    const locations=[];
    for(const [title,X,Y,k,side,up] of labels){
      if(k&&(k===current||!allowed.includes(k)))continue;
      const [x,y]=point(k?pin(k):project(X,Y));
      if(x<room[0]+14||x>room[2]-14||y<room[1]+12||y>room[3]-10)continue;
      locations.push({x,y,title,k,side,up});
    }
    // Prefer open space around the academic cluster. Every callout is also
    // a hit target. Never cover another venue or print through a faded edge.
    const font=close?11.5:12.75,th=close?21:24;
    const inset=max(14,wide*.02),rim=max(12,high*.02);
    for(const item of locations){
      const {title,k,x,y,side,up}=item;
      const main=!k||k==='main'||k==='gp';
      if(!main&&close&&view[2]<1.4&&k!=='cat'&&k!=='rd'&&k!=='lh1')continue;
      g.font=font+'px "Clash Display", sans-serif';
      const tw=Math.ceil(g.measureText(title).width)+15;
      let box;
      for(const [dir,v,d] of [[side,up,1],[side,-up,1],[0,up,1.45],[-side,up,1],[side,up,2.1],[-side,-up,1.45],[0,1,1.45],[side,-up,2.5],[side,0,2],[side,up,3.4],[side,-up,4.9]]){
        const bx=clamp(x+dir*(tw*.5+(close?8:16)*d)-tw*.5,room[0]+inset,room[2]-inset-tw);
        const by=clamp(y+v*(th*.5+(close?7:14)*d)-th*.5,room[1]+rim,room[3]-rim-th);
        const bounds=[bx,by,tw,th];
        if(!fits(bounds)||locations.some(p=>p.x>bx-7&&p.x<bx+tw+7&&p.y>by-7&&p.y<by+th+7))continue;
        box=bounds;break;
      }
      if(!box)continue;
      labelBox.push(box);item.rect=box;
      const [left,top]=box;
      const endx=clamp(x,left+4,left+tw-4),endy=clamp(y,top,top+th);
      g.beginPath();g.moveTo(x,y);g.lineTo(endx,endy);
      g.strokeStyle='#090410e6';g.lineWidth=2.9;g.stroke();
      g.strokeStyle=main?'#ffb4cd':'#efc8d9b8';g.lineWidth=1;g.stroke();
      g.beginPath();g.roundRect(...box,4);
      g.fillStyle='#0c0611f5';g.fill();
      g.strokeStyle=main?'#ff7faaac':'#e8c6db63';g.lineWidth=.83;g.stroke();
      g.fillStyle=main?'#fffafb':'#f7e6ee';g.textBaseline='middle';g.textAlign='center';
      g.fillText(title,left+tw*.5,top+th*.5+.3);
    }
    for(const item of locations){
      const {x,y,k}=item;
      const radius=(!k||k==='main'||k==='gp')?4.25:3.42;
      halo(x,y,13,'#ff0f62bf');dot(x,y,radius+1.6,'#180916');dot(x,y,radius,'#ff3571');dot(x,y,radius*.5,'#fff');
      if(k)targets.push(item);
    }
  }
  function frame(now){
    raf=0;
    if(!active||!w||!h||document.hidden||approach||paused)return;
    // Save work on static views. Camera and material transitions still
    // update at the full refresh rate, even on high-frequency displays.
    const stable=!flight&&!drag&&particle===+dots&&(!current||routeTime>=1.1);
    if(!stable&&last&&now-last<160){
      slow=clamp(slow+(now-last>25?1:-.28),0,6);
      if(slow>=3)resolution(travelScale);
    }
    if(stable&&dpr!==high)resolution(high);
    if(!reduce.matches&&stable&&last&&now-last<31){wake();return}
    const dt=last?clamp((now-last)*.001,.001,.12):.016;last=now;
    if(flight){
      const f=flight;f.time+=dt*1000;
      const v=reduce.matches?1:min(1,f.time/f.ms),e=smooth(v);
      pose=f.a.map((p,i)=>mix(p,f.to[i],e));
      pose[2]=max(1,pose[2]-f.arc*sin(e*PI));
      if(v===1)flight=null;
    }
    particle+=(+dots-particle)*(reduce.matches?1:1-exp(-8*dt));
    if(abs(particle-(+dots))<.002)particle=+dots;
    heat+=(hover-heat)*(reduce.matches?1:1-exp(-8*dt));
    fadeVenues(dt);
    if(!reduce.matches){clock+=dt;ripple+=dt;routeTime+=dt}else routeTime=2;
    draw(now);
    if(!reduce.matches||flight)wake();
  }
  function centerMap(){
    // Overview keeps the selected row and its route visible.
    move(full.slice(),920);
  }
  session.listen(mode, 'click',()=>{dots=!dots;mode.setAttribute('aria-pressed',String(dots));wake()});
  session.listen(fit, 'click',centerMap);
  session.listen(plus, 'click',()=>zoom(1.55));session.listen(minus, 'click',()=>zoom(1/1.55));
  session.listen(canvas, 'keydown',e=>{
    const keys={ArrowLeft:[-54,0],ArrowRight:[54,0],ArrowUp:[0,-54],ArrowDown:[0,54]};
    if(keys[e.key])pan(...keys[e.key]);
    else if(e.key==='+'||e.key==='=')zoom(1.45);
    else if(e.key==='-')zoom(1/1.45);
    else if(e.key==='Home'||e.key==='Escape')centerMap();
    else if(e.key==='Enter'&&current)focus(current);
    else return;
    e.preventDefault();
  });
  session.listen(canvas, 'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,d:0};
    canvas.setPointerCapture(e.pointerId);
  });
  session.listen(canvas, 'pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    drag.d+=hypot(dx,dy);
    if(drag.d>5)pan(dx,dy);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  session.listen(canvas, 'pointerup',e=>{
    if(e.pointerId!==drag?.id||drag.d>5)return;
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    let target,nearest=17;
    for(const item of targets){
      if(item.rect){
        const [u,v,a,b]=item.rect;
        if(x>=u&&y>=v&&x<u+a&&y<v+b){target=item.k;break}
      }
      const d=hypot(x-item.x,y-item.y);
      if(d<nearest){target=item.k;nearest=d}
    }
    if(target)choose(target);
    else if(current)focus(current);
  });
  session.listen(canvas, 'lostpointercapture',()=>drag=null);
  const sized=session.resize(resize);sized.observe(canvas);sized.observe(canvas.parentElement);
  session.listen(window, 'summit:layout',()=>requestAnimationFrame(resize));
  // Warm the atlas at the first opportunity to select an event. On
  // browsers without a worker keep the shorter, near-map threshold.
  const warmEarly=window.Worker&&window.OffscreenCanvas;
  const preload=session.intersection(entries=>{
    if(entries.some(e=>e.isIntersecting)){preload.disconnect();prepareOnce()}
  },{rootMargin:warmEarly?'0px':'1150px'});
  preload.observe(canvas);
  if(warmEarly)preload.observe(document.querySelector('#about'));
  session.intersection(([e])=>{active=e.isIntersecting;last=0;wake()},{rootMargin:'42px'}).observe(canvas);
  session.listen(reduce, 'change',wake);
  session.listen(document, 'visibilitychange',()=>{last=0;wake()});
  resize();
  // Read the real map camera without disturbing its active route or zoom.
  // The other renderer shares the same bitmaps and building coordinates.
  function auditorium(){
    prepareOnce();
    return {riverLine,edge,paintRiver,project,plate,soil,scene,angle,base,pose,paths,atlasScale,
      hall:scene?.blocks.find(b=>b.birla)};
  }
  function scout(id){
    if(reduce.matches||id===scouting)return;
    scouting=id;scoutTime=clock;wake();
  }
  return {select,fly,sampleTower,auditorium,scout,
    // the 3D campus stands behind: draw only the route, the names and the lights
    bare(k){if(plain!==1-k){plain=1-k;wake()}},
    pause(value){if(paused===value)return;paused=value;last=0;if(!paused)wake()},name:names,filter(list){allowed=list;wake()}};
}
Object.assign(session, { campusGuide });
}
