export function initReflection(session) {
const { setTimeout } = session;
/* Only the light that would hit the glass is visible. The two reflections
   share the hero's colour, and move at different depths behind the page. */
function makeReflection(layer){
  'use strict';
  const {min,max,sin,cos,sqrt,abs,round}=Math;
  const sparks=document.createElement('canvas');
  const ctx=sparks.getContext('2d');
  const edges=['dawn','dusk'].map(name=>{
    const img=document.createElement('img');
    img.alt='';img.decoding='async';img.draggable=false;
    img.src='/summit/assets/'+name+'.png';
    img.className='glint '+name;
    return img;
  });
  layer.append(...edges,sparks);
  let width=0,height=0,small=false;

  // A fixed seed keeps the field stable across layout changes. No pixel
  // work or image uploads when scrolling, moving the cursor or at rest.
  function resize(w,h){
    if(!ctx||!w||!h)return;
    if(w===width&&abs(h-height)<90)return;
    width=w;height=h;
    small=w<700;
    const ratio=min(1.45,devicePixelRatio||1,sqrt(1480000/(w*h)));
    const W=sparks.width=round(w*ratio);
    const H=sparks.height=round(h*ratio);
    let seed=17027;
    function random(){return (seed=Math.imul(seed,16807)>>>0)/4294967296}
    for(let i=0,n=min(2300,W*H/600);i<n;i++){
      const x=random(),v=(x-.54)*2;
      const y=i%2?random():.47-.17*sin(v*3.7)+(.5-random())*(.21+abs(v)*.58);
      const z=random()**3;
      const rose=i%4===0;
      if(i%29===1){
        const r=3+z*17;
        const glow=ctx.createRadialGradient(x*W,y*H,0,x*W,y*H,r);
        glow.addColorStop(0,rose?'#ff52864d':'#ffddd83d');
        glow.addColorStop(.23,rose?'#ff3f7323':'#ffe0f411');
        glow.addColorStop(1,'#ff639900');
        ctx.fillStyle=glow;
        ctx.globalAlpha=.23+z*.55;
        ctx.fillRect(x*W-r,y*H-r,r*2,r*2);
      }else{
        const radius=(.52+1.12*z)*ratio;
        ctx.globalAlpha=(.124+random()*.57)*(.7+abs(v)*.22);
        ctx.fillStyle=rose?'#ff497e':'#ffeef4';
        ctx.fillRect(x*W,y*H,radius,radius);
      }
    }
  }

  function draw(travel,velocity,px,py,seams,scrolling){
    const speed=abs(velocity);
    const near=[0,0];
    for(let j=0;j<seams.length;j++){
      const s=max(0,1-abs(seams[j]-.51)/1.08);
      near[j%2]=max(near[j%2],s*s*(3-2*s));
    }
    // Each section catches a different edge. The highlights slip outside
    // the frame and come back on a continuous curve if the scroll reverses.
    edges.forEach((el,i)=>{
      const dir=i?-1:1;
      const wave=travel*1.87+2.29*i;
      const shine=near[i];
      const stretch=1+shine*.15+speed*.083+sin(wave)*.08;
      const dx=dir*((i?-19:-31)+shine*13+cos(wave)*6)+px*3.2;
      const dy=(i?-4:13)+cos(wave*.73)*20-velocity*6.5+py*(i?2.3:3.8);
      const angle=dir*(sin(wave)*9-5+velocity*6+px*3.8);
      const sway=cos(wave*1.32)*7+py*3;
      const catchlight=max(0,cos(wave*1.25+py*2.4+px*dir))**4;
      const strength=.205+shine*.16+speed*.065+dir*px*.045+.079*catchlight;
      el.style.opacity=(strength*(small?.72:1)).toFixed(3);
      el.style.transform='translate3d('+dx.toFixed(2)+'%,'+dy.toFixed(2)+'%,0) rotate('+angle.toFixed(2)+'deg) skewY('+sway.toFixed(2)+'deg) scale('+(dir*stretch).toFixed(3)+','+(1+sin(wave*.62)*.136).toFixed(3)+')';
    });
    if(!scrolling)return;
    const phase=travel*1.48;
    const x=sin(phase*.63)*3;
    const y=cos(phase)*4-velocity*2;
    const lift=max(...near);
    sparks.style.transform='translate3d('+x.toFixed(2)+'%,'+y.toFixed(2)+'%,0) rotate('+(sin(phase*.79)*3).toFixed(2)+'deg) scale('+(1.21+speed*.11+lift*.11).toFixed(3)+')';
    sparks.style.opacity=(.68+lift*.21+speed*.1).toFixed(3);
  }
  return {resize,draw};
}

function makeWorld(){
  const {min,max,sin,cos,PI,abs,exp,round,sqrt}=Math;
  const land="exoABagaAAixGgABtRoACL4aAALBGgADyBoAA8IcACL9HAAEAh0ABAcdAAIKHQAeDx8ABhcfACQ/HwACQh8ACUwfAAJPHwABUR8AB1ofABRxHwAKfR8ABIQfAAFfIQADZiEACG8hABuLIQAEliEAQtkhAA9ZIgADXiIAAbQjAAG3IwAGwSMAAsQjAATKIwAE0CMAEucjAFN3JAABoSQAAqQkAAGnJAADsSQAArckAAW9JAAB7yQACAUmAAILJgABDiYACxwmAAUjJgARNSYAATwmAARBJgBJiyYAAcomAA/gJgAC+yYAAQknAAIPJwABRycAAksnAARkKAASdygADIUoAASYKABMFikABBspAAglKQAKhCkAAaEpAAmtKgABryoABb8qAAzOKgAB0ioAAdQqAAnpKgBSbysAEIsrAAP+KwAEBCwABvcsAAEGLQABCS0ABREtAAUaLQADHi0AAiItAAQnLQAPOy0AVpMtAAHKLQACzi0ABtctAAJaLgAHZS4AAU8vAAVbLwABYi8AAWwvAAV5LwAEfi8AA4IvAAiWLwBR6C8AAusvAAElMAAGLzAABbkwAAKcMQAG0TEAD+0xAFl9MgAEBDMAAQ0zAAbyMwAE9zMAAvwzAAEFNAACDjQAAhQ0AAUcNAAHJDQAASc0AAEpNAAFLzQAAjI0AAI1NAAESTQAT5w0AAEpNQAGZTUAE0o2AAJONgACUjYAAlU2AAVdNgADYTYAA2g2AAFrNgACbjYAA3Y2AAF6NgAFjzYAAbE2AEJ3NwAKnDcAAbE3AAK0NwAe+TcABP83AAKoOAAUvTgAAsQ4AATMOAAE0jgAFQs5AD5LOQABTTkAAcs5AAj0OQABADoAKVA6AAlaOgADYDoAAwU7AAcmOwACKzsABDE7AA1lOwA8IjwABlM8AAFVPAApqzwAAU09AAx4PQABfz0AAr49ADn4PQABdz4ABqU+AAKtPgAm/j4AAQY/AAGlPwAPwj8ABMs/AAbVPwAH4T8ABOg/AAsXQAA0TUAABc5AAAXzQAAB+kAALCtBAA9CQQADRkEAAV5BAAX8QQALCEIABg9CAAIUQgABGEIABSFCAAIlQgAFLUIABjdCAAU9QgABP0IAB0dCAAZxQgAypEIABCRDAAZIQwABT0MAAVNDACl+QwAWlUMAAplDAAlTRAAKX0QAEHBEAAV6RAAJhUQAA45EAAaWRAAHnkQAAaFEAAbIRAA0/kQAAXxFAASXRQAGoUUAAaRFAAGmRQADrUUATPpFAAIMRgAJGEYABK1GAAa2RgAY1kYABN1GAAPmRgAH7kYAEP9GAAEfRwADJEcAKk9HAAfSRwAH7kcAB/dHAAP7RwBYWEgAAmVIABCoSAAEzkgABA9JABczSQAGQkkAAkVJABh6SQABfkkALKtJAATGSQABLEoAAS5KAARDSgAKT0oADl9KAE6wSgAh/koAAiJLAA0ySwABVksAAXFLABCLSwAHmEsAHLZLAATSSwAE10sAKAVMAAEHTAABUkwAAVRMAAJXTAABWUwAAVxMAAOcTAAJqEwADrhMAH90TQAjqk0AAa5NAAO0TQABwE0AHORNAAb6TQAD/00AAgNOABEpTgADME4ALqNOAAGmTgACqU4ADblOAAHnTgAC804ACv9OAI+cTwACoE8ABMxPACn7TwAB/U8AAgBQABUbUAAPK1AABzhQAAQ/UAAHTlAABVlQAAFbUAABXlAAD4JQAAGHUAAs+FAAHS1RAAJBUQAHTVEACFdRAJHpUQAL+VEADQhSAAIfUgAzU1IAIndSAAeBUgADiVIAApBSAASYUgAFnlIAA6VSAAi0UgABuVIACdxSAAHfUgAoTFMABFFTACKMUwAClFMAA5hTAAynUwAHsFMABLZTAKpgVAAFeFQAVNpUAATfVAAB6FQABO5UAAv7VAAB/VQABgxVAAMSVQALM1UAATdVACKiVQABplUAAahVACfWVQAE31UAJwlWAK+4VgAI01YAWy9XAAExVwASRVcADVRXAAljVwAEa1cADotXAASQVwAc/lcAKi1YAAI0WAApYFgAsBBZAAkaWQAELVkAhsJZABDTWQAC5VkAHlNaAB9zWgAOhloAAotaACi3WgCxaFsAAWpbAA5/WwAEiFsAfAZcAAEZXAAKJVwAAylcAAM7XAAaVlwAA25cAAF5XAABqlwAAaxcACDRXAAG2lwAA95cAC4NXQCzwF0AAcNdAAvPXQAB1F0Ag1heAARdXgACYF4AAXFeAAp/XgADg14AAZNeAASYXgASq14AAa1eAAHEXgAEyl4ACgFfABAVXwARL18A6R9gAAYuYACFtGAABcJgABLtYAASAGEAASBhAA1XYQABWWEAD25hABB/YQABgWEAAYdhAOl6YgADiGIAAo9iAHsMYwAIGmMABiJjAAxFYwACSWMAD3djAA2uYwASxGMAEtpjAOroZAB2Y2UABmtlAAN7ZQANnmUAEs5lAAoFZgABB2YAEBtmABczZgDrMGcAAz1nAHi9ZwACyWcAAtRnAAbcZwAE92cAEFpoABJxaAD/cGkABpFpAHkZagACLmoAATBqAAQ3agABUGoADK9qABPHagD/xmsABcxrAAPoawB5dmwAAnpsAAmMbAACqWwADPBsAAEFbQAUH20A7Q1uABNAbgB3024ACeduAAECbwALXW8AFHhvAOFfcAADZXAAEJlwABaxcAACtHAAArdwAFgqcQANXHEAAl9xAAW1cQAUz3EA4bdyAAG9cgAO7nIAAvJyABQIcwAFEnMAVINzAA2ScwABuHMABAF0AAENdAAWKHQAASp0AAU0dADSEnUABhl1AAEfdQABTnUAD191AAN0dQBK23UADe91AAJmdgAVi3YAylZ3AAdodwAEp3cADM13AAXTdwBDMngAD0d4AAOueAABvXgACMd4AAvbeADGsHkABb55AAYGegAFJ3oAAip6AEeKegARnXoABQN7AAQWewAFH3sACTF7AMcVfAAFHHwAAV18AAVkfAABgXwASOR8ABlYfQABW30AAnh9AAeNfQDBa34AB7R+AAO6fgAE2n4AAd5+AEQ8fwAZsX8ACMx/AAPQfwAI2n8AAeB/AAPlfwC/wYAACguBAAIzgQBNj4EAAZSBABoMggAEIoIAAymCAAY3ggDEGIMADGGDAAOMgwACj4MAS+yDABpjhAAEeoQAA4CEAASPhADCcIUACnuFAAG1hQABt4UAAuWFAALohQBNQ4YAHLqGAAfShgAD14YAAdqGAALnhgDAx4cACwqIAAINiAABEogAAT6IAAJCiABRmYgAIQ6JAAQTiQADF4kAAyqJAAMuiQABPYkAwAGKAAEfigALMYoAAZuKAFDwigAjZIsAAWaLAAVsiwABbosABYKLAASJiwABj4sAyVmMAAF4jAAHtowAAe6MAAHzjABQSI0AIGqNAAS7jQAHx40ABdqNANeyjgAE0I4ABkePAAJNjwBQoI8AJxSQAAYdkAAILZAA5iiRAAWgkQABp5EATfmRACZskgAGdZIACoSSAONokwADgZMAA52TAAGtkwAB/pMAT1GUACbDlAAEy5QAC9uUAOjZlQAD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";
  const sat=x=>max(0,min(1,x));
  const ease=x=>{x=sat(x);return x*x*(3-2*x)};
  const at=(a,b,x)=>ease((x-a)/(b-a));
  const lerp=(a,b,t)=>a+t*(b-a);
  const blank=()=>typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas');
  const deg=PI/180;
  const vec=(u,v)=>[cos(v*deg)*sin(u*deg),sin(v*deg),cos(v*deg)*cos(u*deg)];
  const mesra=vec(85.44,23.42);
  const routes=[[77.2,28.6],[72.88,19.07],[55.3,25.2],[2.3,48.9],[103.8,1.35],[139.75,35.68],[77.59,12.97],[116.4,39.9],[18.4,-33.9]];
  let dots,paths,graticule,width,height;
  function geography(){
    if(dots)return;
    const raw=atob(land),a=[[],[],[]];
    for(let i=0;i<raw.length;i+=4){
      const idx=raw.charCodeAt(i)+256*raw.charCodeAt(i+1)+65536*raw.charCodeAt(i+2);
      const n=raw.charCodeAt(i+3);
      const y=idx/600|0,v=90-(y+.5)*.6;
      for(let j=0;j<n;j++){
        const x=idx%600+j,u=(x+.5)*.6-180;
        if((y%2||x%2)&&j>0&&j<n-1)continue;
        const edge=j===0||j===n-1;
        const color=edge||((x*541+y*299)%41===0)?2:(x*31+y*53)%5===0?1:0;
        a[color].push(...vec(u,v));
      }
    }
    dots=a.map(b=>new Float32Array(b));
    graticule=[];
    for(let i=-9;i<=11;i++){
      const line=[];
      for(let j=-70;j<=87;j+=3)line.push(vec(i*15,j));
      graticule.push(line);
    }
    for(let i=-30;i<=75;i+=15){
      const line=[];
      for(let j=-142;j<=186;j+=3)line.push(vec(j,i));
      graticule.push(line);
    }
    paths=routes.map(([lon,lat],i)=>{
      const pt=vec(lon,lat);
      return Array.from({length:57},(_,j)=>{
        const f=j/56;
        const q=pt.map((v,n)=>lerp(v,mesra[n],f));
        const r=(1+sin(f*PI)*(.073+.026*(i%5)))/Math.hypot(...q);
        return q.map(v=>v*r);
      });
    });
  }
  const stamps=new Map();
  function bloom(g,x,y,w,h,color,factor){
    if(factor<=0||w<.1||h<.1||x+w<0||x-w>width)return;
    if(w<110&&h<110){
      let tile=stamps.get(color);
      if(!tile){
        tile=blank();tile.width=tile.height=88;
        const c=tile.getContext('2d'),a=c.createRadialGradient(44,44,0,44,44,44);
        a.addColorStop(0,color);a.addColorStop(.36,color+'4b');a.addColorStop(1,color+'00');
        c.fillStyle=a;c.fillRect(0,0,88,88);stamps.set(color,tile);
      }
      g.save();g.globalAlpha*=factor;g.globalCompositeOperation='lighter';
      g.drawImage(tile,x-w,y-h,w*2,h*2);g.restore();return;
    }
    g.save();g.translate(x,y);g.scale(w,h);g.globalAlpha*=factor;g.globalCompositeOperation='lighter';
    const grad=g.createRadialGradient(0,0,.001,0,0,1);
    grad.addColorStop(0,color);grad.addColorStop(.36,color+'4b');grad.addColorStop(1,color+'00');
    g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
  }
  function specks(g,w,h,p){
    g.save();
    for(let i=0;i<740;i++){
      const u=i*.6180339%1,v=(i*57.89517)%1,z=i*.3371%1;
      const x=w*(u-.5)*(.88+z*p*.61)+w*.5;
      const y=h*(v-.52)*(.88+z*p*.63)+h*.52;
      const size=.36+z**4*1.86;
      g.globalAlpha=.21+.18*sin(7*p+3*i);g.fillStyle=i%3?'#ff89ad':'#fff0f0';
      g.fillRect(x,y,size,size);
      if(i%31===0)bloom(g,x,y,9,9,'#ff3875',.66);
    }
    g.restore();
  }
  // Two fixed views of the same tangent point on the globe. Town lights
  // are illustrative, seeded once and shared by both directions of travel.
  let town,region,hemisphere;const near=[[],[],[]];
  function nightLights(){
    if(town)return;
    town=blank();town.width=town.height=1330;
    const b=town.getContext('2d');
    let seed=731;
    function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    b.translate(665,665);
    const nodes=[];
    for(let i=0;i<53;i++){
      let a=i*2.399963, x=0,y=0;
      const length=7+rng()*23;
      const hop=9+rng()*14;
      b.beginPath();b.moveTo(0,0);
      for(let n=0;n<length;n++){
        a+=.51*(rng()-.5);
        x+=cos(a)*hop;y+=sin(a)*hop;
        b.lineTo(x,y);nodes.push([x,y,a,n]);
      }
      b.strokeStyle=i%3?'#fe7c873f':'#ffabb968';
      b.lineWidth=i%3?.59:1.14;b.stroke();
    }
    for(const [x,y,angle,n] of nodes){
      b.save();b.translate(x,y);b.rotate(angle);
      const color=n%4?'#ff6690':'#ffcf9d';
      if(n%3===1){
        const halo=b.createRadialGradient(0,0,0,0,0,35);
        halo.addColorStop(0,color+'29');halo.addColorStop(1,color+'00');
        b.fillStyle=halo;b.fillRect(-35,-35,70,70);
      }
      b.fillStyle=color;
      for(let j=0;j<30;j++){
        const dx=(rng()-.5)*44,dy=round((rng()-.5)*11)*4.25;
        b.globalAlpha=.15+rng()*.66;
        b.fillRect(dx,dy,1+rng()*1.8,.65+rng());
      }
      b.fillStyle='#fff0dc';b.globalAlpha=.8;b.fillRect(-1,-1,1.9,1.9);b.restore();
    }
    b.globalCompositeOperation='destination-in';
    const edge=b.createRadialGradient(0,0,0,0,0,650);
    edge.addColorStop(0,'#fff');edge.addColorStop(.48,'#fff');edge.addColorStop(1,'#fff0');
    b.fillStyle=edge;b.fillRect(-665,-665,1330,1330);
    // A second footprint, on a much wider scale, keeps detail moving
    // through the edges of the shot as the last roofs become subpixel.
    region=blank();region.width=region.height=1376;
    const a=region.getContext('2d');
    a.translate(688,688);a.globalCompositeOperation='lighter';
    const nodesWide=[[0,0]];
    for(let i=0;i<119;i++){
      const r=Math.sqrt(rng())*675,v=rng()*2*PI;
      nodesWide.push([r*cos(v),r*sin(v)*.89]);
    }
    const palette=['#ed5079','#ffb474','#ff738f','#f48ca7','#ff705e'];
    // Link nearby patches of light with irregular, branching roads.
    for(let i=0;i<nodesWide.length;i++){
      const [x,y]=nodesWide[i],nearest=[];
      for(const [u,v] of nodesWide){
        const d=Math.hypot(x-u,y-v);
        if(d>1&&d<285)nearest.push([d,u,v]);
      }
      nearest.sort((u,v)=>u[0]-v[0]);
      const size=12+36*rng(),color=palette[i%5];
      const halo=a.createRadialGradient(x,y,.2,x,y,size*1.73);
      halo.addColorStop(0,color+'9e');halo.addColorStop(.19,color+'38');halo.addColorStop(1,color+'00');
      a.globalAlpha=.58;
      a.fillStyle=halo;a.fillRect(x-size*2,y-size*2,size*4,size*4);
      for(const [dist,u,v] of nearest.slice(0,i%6?3:5)){
        if(u>x&&i%3===0)continue;
        a.beginPath();a.moveTo(x,y);
        for(let j=0;j<=26;j++){
          const f=j/26,bend=sin(f*PI)*(dist*(sin(f*7+i)*.072+.035)+rng()*2.7);
          const dx=lerp(x,u,f)+bend,dy=lerp(y,v,f)-bend;
          a.lineTo(dx,dy);
          a.globalAlpha=rng()*.58;a.fillStyle=color;
          a.fillRect(dx+4*rng(),dy+3*rng(),1.25,1.4);
        }
        a.lineWidth=.78;a.globalAlpha=.26;a.strokeStyle=color;a.stroke();
      }
      for(let j=0;j<215;j++){
        const t=6.28*rng(),r=rng()**1.21*size*(.95+rng()*.65);
        a.globalAlpha=rng()*.62;
        a.fillStyle=j%5?color:'#fff4ce';
        a.fillRect(x+cos(t)*r,y+sin(t)*r*.73,.6+rng()*.8,.6+rng()*.91);
      }
    }
    a.globalCompositeOperation='destination-in';a.globalAlpha=1;
    const m=a.createRadialGradient(0,0,0,0,0,688);
    m.addColorStop(0,'#fff');m.addColorStop(.65,'#fff');m.addColorStop(1,'#fff0');
    a.fillStyle=m;a.fillRect(-688,-688,1376,1376);
  }
  // Project once around the actual campus coordinates. Zooming never
  // requires running a full spherical projection over every land sample.
  const lon=85.44*deg,lat=23.42*deg;
  const ca=cos(lon),sa=sin(lon),cv=cos(lat),sv=sin(lat);
  function local([x,y,z]){
    const d=sa*x+ca*z;
    return [ca*x-sa*z,sv*d-cv*y,cv*d+y*sv];
  }
  function mapEarth(){
    if(hemisphere)return;
    geography();
    hemisphere=blank();hemisphere.width=hemisphere.height=1440;
    const b=hemisphere.getContext('2d');
    b.translate(720,720);
    b.beginPath();b.arc(0,0,719,0,PI*2);b.clip();
    b.lineWidth=1.42;b.strokeStyle='#fcc7db26';b.beginPath();
    for(const line of graticule){
      let cut=true;
      for(const sample of line){
        const [x,y,z]=local(sample);
        if(z<=0){cut=true;continue}
        if(cut)b.moveTo(x*720,y*720);else b.lineTo(x*720,y*720);cut=false;
      }
    }
    b.stroke();
    for(let i=0;i<3;i++){
      const a=dots[i];
      b.fillStyle=['#dc6787','#ff9caa','#ffe9d9'][i];b.globalAlpha=[.8,.85,.99][i];
      const size=[3.15,3.9,4.07][i];
      for(let j=0;j<a.length;j+=3){
        const d=sa*a[j]+ca*a[j+2];
        if(cv*d+a[j+1]*sv<=.01)continue;
        const y=(sv*d-cv*a[j+1])*720,x=(ca*a[j]-sa*a[j+2])*720;
        if(abs(x)<586&&abs(y)<586)near[i].push(x/720,y/720);
        b.fillRect(x-size*.5,y-size*.5,size,size);
      }
    }
    paths=paths.map(row=>row.map(local));
    cacheRotation();dots=[];graticule=[];
  }
  // All distances down the page are measured in viewports from the
  // Ranchi landing. Changes in the FAQ move the next keyframe.
  function orbitCamera(job,baseY,baseR){
    const {W:w,H:h,travel:d,journey:j}=job;
    const narrow=w<=h;
    const reading=at(0,min(.59,j.clearing*.4),d);
    // the trails wind up behind the sponsors, then the globe comes forward once they have gone by
    const winding=at(j.clearing*.35,j.clearing,d);
    const release=at(j.clearing-.6,j.clearing+.3,d);
    const start=j.clearing-.34;
    const length=max(1.15,j.end-start);
    const m=sat((d-start)/length);
    const wrap=at(.065,.837,m);
    const home=at(.566,.989,m);
    const land=official?job.seal||0:0;
    const latch=at(j.clearing-.8,j.clearing-.04,d);
    const {finalY,finalR}=j;
    // The FAQ pushes the limb toward the empty side of the screen, where
    // it stays behind the sponsors.
    function curve(a,b,f,l){
      let v=lerp(a,b,reading);
      v=lerp(v,f,release);
      return lerp(v,l,home);
    }
    const x=curve(w*.5,w*(narrow?1.11:.045),w*.5,w*.5);
    const y=curve(baseY,h*.52,h*.506,finalY)+h*.18*sin(PI*release);
    const r=curve(baseR,min(h*.391,w*.39),min(.325*h,.369*w),finalR);
    const alpha=curve(1,narrow?.205:.23,1,1);
    const heading=at(.075,j.clearing,d)*.6+at(j.clearing-.6,j.clearing+.52,d)*.4;
    const forward=at(j.clearing-.54,j.clearing+.43,d);
    const orbit=.33*reading+1.2*winding+.28*latch+.7*forward+.59*wrap;
    return {x,y,r,alpha,reading,release,heading,orbit,wrap,home,land,m,
      route:1-at(.01,.349,d),grid:at(.06,.46,d),backdrop:at(.03,.4,d),
      shell:at(.23,.766,m),thread:winding};
  }
  // Project the geographic samples about the Earth's axis, from Ranchi
  // to the Europe/Africa view of the EDC artwork. Keep sparse, separate
  // buffers for land and the brighter coastal lights.
  let spinPoints,gridPoints,metal,official;
  function cacheRotation(){
    spinPoints=dots.map((row,i)=>{
      const out=[];
      for(let k=0;k<row.length;k+=3){
        if((k/3*113%13)>(i===0?4:8))continue;
        out.push(row[k],row[k+1],row[k+2]);
      }
      return new Float32Array(out);
    });
    gridPoints=graticule.map(line=>new Float32Array(line.flat()));
  }
  function rotatingMap(g,cam,x,y,r){
    const lon=lerp(85.44,16,cam.heading)*deg,lat=lerp(23.42,34,cam.heading)*deg;
    const sa=sin(lon),ca=cos(lon),sv=sin(lat),cv=cos(lat);
    const a=cam.grid*(1-at(.41,.81,cam.m));
    if(a<.001)return;
    g.globalAlpha=a*(.53+.33*cam.release);
    g.beginPath();
    for(const line of gridPoints){
      let visible=false;
      for(let j=0;j<line.length;j+=3){
        const d=sa*line[j]+ca*line[j+2];
        if(cv*d+sv*line[j+1]<=0){visible=false;continue}
        const u=x+(ca*line[j]-sa*line[j+2])*r,v=y+(sv*d-cv*line[j+1])*r;
        if(visible)g.lineTo(u,v);else g.moveTo(u,v);
        visible=true;
      }
    }
    g.strokeStyle='#fc90b846';g.lineWidth=.81;g.stroke();
    for(let i=0;i<3;i++){
      const list=spinPoints[i];
      const sz=max(.73,r*(i===2?.0066:.0056));
      g.globalAlpha=a*(i===0?.77:.94);
      g.fillStyle=['#e96594','#ffa39d','#ffebe1'][i];
      for(let j=0;j<list.length;j+=3){
        const d=sa*list[j]+ca*list[j+2];
        if(cv*d+sv*list[j+1]<.052)continue;
        const xx=x+r*(ca*list[j]-sa*list[j+2]),yy=y+r*(sv*d-cv*list[j+1]);
        g.fillRect(xx,yy,sz,sz);
      }
    }
  }
  // Bake one lit relief of the same geography in the final orientation.
  // A difference of neighbouring samples gives the raised shore its bevel.
  // Split the one-time relief bake into small slices so it can yield to
  // scroll input even on devices without worker-backed drawing surfaces.
  let baking;
  function *relief(){
    const {asin,atan2,floor}=Math;
    const plate=blank(),n=plate.height=plate.width=640,half=n*.5;
    const b=plate.getContext('2d'),raw=atob(land);
    const mask=new Uint8Array(600*300),elev=new Uint8Array(n*n);
    for(let i=0;i<raw.length;i+=4){
      const j=raw.charCodeAt(i)+raw.charCodeAt(i+1)*256+raw.charCodeAt(i+2)*65536;
      mask.fill(1,j,j+raw.charCodeAt(i+3));
    }
    const ca=cos(34*deg),sa=sin(34*deg);
    const ink=b.createImageData(n,n),data=ink.data;
    const green=new Float32Array(1025),blue=new Float32Array(1025);
    for(let i=0;i<=1024;i++){
      green[i]=205*(i/1024)**1.57;
      blue[i]=192*(i/1024)**1.3;
    }
    for(let y=0;y<n;y++){
      if((y&31)===0)yield;
      const j=(y+.5)/half-1;
      for(let x=0;x<n;x++){
        const i=(x+.5)/half-1,z2=1-i*i-j*j;
        if(z2<=0)continue;
        const z=sqrt(z2),idx=y*n+x;
        const u=atan2(i,ca*z+sa*j)/deg+16;
        const v=asin(sa*z-ca*j)/deg;
        const cell=floor((90-v)/.6)*600+floor((180+u)/.6)%600;
        elev[idx]=mask[cell];
      }
    }
    for(let y=0;y<n;y++){
      if((y&31)===0)yield;
      const j=(y+.5)/half-1;
      for(let x=0;x<n;x++){
        const i=(x+.5)/half-1,z2=1-i*i-j*j;
        if(z2<=0)continue;
        const z=sqrt(z2),p=y*n+x,k=p*4;
        const isLand=elev[p],l=elev[p-2*n-2]||0,d=elev[p+n+1]||0;
        const light=sat(-.53*i-.55*j+.644*z);
        const rim=(1-z)*(1-z)*sqrt(1-z);
        let gloss=max(0,-.435*i-.35*j+.829*z);
        gloss*=gloss;gloss*=gloss;gloss*=gloss;gloss*=gloss;
        const shade=.14*(d-l)+.13*(isLand-l);
        const key=sat(.024+.71*light+.21*z+.42*rim+.21*gloss+shade);
        const color=isLand?key*.83:key;
        const w=55*rim+31*gloss;
        data[k]=27+238*color+w;
        data[k+1]=3+green[round(color*1024)]+w;
        data[k+2]=20+blue[round(color*1024)]+w;
        data[k+3]=255;
      }
    }
    b.putImageData(ink,0,0);
    metal=plate;
  }
  function castSurface(lazy=false){
    if(metal)return;
    if(!baking)baking=relief();
    if(lazy&&typeof setTimeout==='function'){
      for(let i=0;i<3;i++)if(baking.next().done)return;
      setTimeout(()=>castSurface(true),8);
    }else while(!baking.next().done){}
  }

  // The control curves are in the original 570 by 642 artwork coordinates.
  // Lift both edges of each shaft and head onto a unit sphere. The mesh is
  // then wound about a separate oblique axis, with a real back hemisphere.
  let ribbons;
  function buildRibbons(){
    if(ribbons)return;
    const descriptions=[
      // Tail, two Bezier handles, neck, projecting shoulder, tip handle and tip.
      [.56,.828,.00,1, [36,356, 23,225,139,155,222,94, 201,82,262,49,382,66],
        [55,367, 61,281,149,201,253,151, 262,186,327,98,382,66]],
      [.69,.724,.075,1, [86,478, 43,417,92,341,164,266, 149,245,192,235,240,226],
        [95,462, 84,419,133,341,185,297, 193,321,222,260,240,226]],
      // The lower return and the eastern arrow have asymmetric notches.
      // Give these tips their own curved outlines, preserving the cut-ins
      // in the original mark at the end of the rotation.
      [-.19,.982,.037,1, [158,388, 191,392,252,402,315,400],
        [156,430, 166,485,296,494,393,480]],
      [.63,.777,.006,-1, [361,78, 385,77,433,105,462,138],
        [361,89, 367,96,368,115,363,120]]
    ];
    const corners=[
      // [upper edge, lower edge] as cross sections of the arrow.
      [[315,400,393,480],[282,431,399,479],[318,430,422,476],
       [351,426,441,471],[381,405,453,456],[407,382,465,434],
       [424,405,474,407],[444,424,457,423],[450,425,450,425]],
      [[462,138,363,120],[450,203,409,134],[478,163,398,166],
       [494,189,381,198],[509,215,357,206],[518,240,325,210],
       [524,268,322,225],[494,276,287,231],[460,285,269,236],
       [431,306,263,246],[398,318,297,263],[369,322,326,275],
       [351,301,351,301]]
    ];
    function contourSample(index,side,i){
      const path=corners[index-2],n=path.length-1;
      const t=(i-48)*n/21,j=min(n-1,t|0),u=t-j;
      const a=path[j],b=path[j+1],k=side*2;
      return [lerp(a[k],b[k],u),lerp(a[k+1],b[k+1],u)];
    }
    const point=(a,i,n,index,side)=>{
      const t=i/n,u=1-t;
      const v=(d)=>{
        if(i<=n)return u*u*u*a[d]+3*u*u*t*a[d+2]+3*u*t*t*a[d+4]+t*t*t*a[d+6];
        if(index>1)return contourSample(index,side,i)[d];
        const k=(i-n-1)/20;
        return (1-k)**2*a[d+8]+2*k*(1-k)*a[d+10]+k*k*a[d+12];
      };
      const x=(v(0)-286)/248,y=(v(1)-307)/248;
      return [x,y,sqrt(max(.005,1.052-x*x-y*y))];
    };
    ribbons=descriptions.map(([ax,ay,lag,sign,a,b],index)=>{
      const len=Math.hypot(ax,ay);ax/=len;ay/=len;
      const rows=[];
      for(let i=0;i<=69;i++){
        const l=point(a,i,48,index,0),r=point(b,i,48,index,1);
        rows.push({l,r,depth:i/69});
      }
      return {ax,ay,lag,sign,rows,index};
    });
  }
  // Integrate a smoothly increasing velocity over each end of the turn.
  // A steady middle section keeps the heads from racing across the face.
  function ribbonProgress(m,lag){
    const first=-.065+lag,last=.813+lag*.34;
    const x=sat((m-first)/(last-first));
    const ramp=.235,d=min(x,1-x),u=d/ramp;
    const distance=d<ramp?ramp*u*u*u*(1-.5*u):d-ramp*.5;
    const part=distance/(1-ramp);
    return x<.5?part:1-part;
  }
  function wind(cam,cx,cy,r){
    buildRibbons();
    const sets=[];
    for(const {ax,ay,lag,sign,rows,index} of ribbons){
      const t=ribbonProgress(cam.m,lag);
      const approach=at(.02,.32,t);
      const weight=lerp(.014,1,at(.03,.80,t));
      const radius=1+.25*(1-at(.08,.93,t))+.084*(1-cam.release);
      const turn=sign*(-(1-t)*(4.10+index*.32)+(.04+index*.02)*(cam.orbit-2.39)*(1-approach));
      const edges=[],depths=[];
      for(const {l,r:right,depth} of rows){
        const twist=turn-sign*(1-t)*(.45+.65*approach)*(1-depth);
        const ct=cos(twist),st=sin(twist);
        const pair=[];
        for(let j=0;j<2;j++){
          const m=.5+weight*(j-.5);
          const x=lerp(l[0],right[0],m),y=lerp(l[1],right[1],m),z=lerp(l[2],right[2],m);
          const k=radius*lerp(1.024/max(.18,Math.hypot(x,y,z)),1,t);
          const along=ax*x+ay*y,across=ay*x-ax*y;
          const u=across*ct+z*st,v=z*ct-across*st;
          pair.push([cx+r*k*(along*ax+u*ay),cy+r*k*(along*ay-u*ax),v*k]);
        }
        edges.push(pair);depths.push((pair[0][2]+pair[1][2])*.5);
      }
      let first=0;
      for(let i=1;i<=edges.length;i++){
        if(i!==edges.length&&((depths[i]<0)===(depths[first]<0)))continue;
        const end=min(edges.length-1,i);
        if(end>first){
          const mid=(end+first)>>1;
          sets.push({edges,first,end,index,z:depths[mid],behind:depths[first]<0,
            strength:lerp(.28,1,approach)*cam.thread,weight,t});
        }
        first=i;
      }
    }
    sets.sort((a,b)=>a.z-b.z);
    return sets;
  }
  function paintBands(g,sets,cam,cx,cy,r,behind){
    const opacity=1-at(.7,1,cam.land);
    if(opacity<=0)return;
    for(const row of sets){
      if(row.behind!==behind)continue;
      const {edges,first,end,index,weight,t}=row;
      const power=row.strength*opacity*(behind?.68:1);
      if(power<.004)continue;
      const contour=(offset)=>{
        g.beginPath();
        for(let j=first;j<=end;j++)g.lineTo(edges[j][0][0],edges[j][0][1]+offset);
        for(let j=end;j>=first;j--)g.lineTo(edges[j][1][0],edges[j][1][1]+offset);
        g.closePath();
      };
      g.save();
      if(!behind&&weight>.09){
        g.save();g.beginPath();g.arc(cx,cy,r,0,PI*2);g.clip();
        g.fillStyle='#1b0210';
        for(let i=3;i>=1;i--){
          g.globalAlpha=power*(i===1?.35:.15)*weight;
          contour(r*i*.017);g.fill();
        }
        g.restore();
      }
      const light=cos(index*2.1+cam.orbit*2.3+t*3.7);
      const u=cx-r*(1.08-light*.195),v=cy-r*.42;
      const ink=g.createLinearGradient(u,v,u+r*2.08,v+r*.91);
      const satin=index<2?['#580124','#d60553','#ff5890','#ffcccf','#f74b86','#dd0053','#97002c','#ff4784','#6c0832']:
        ['#7d0331','#ff2966','#ff8fa6','#fff4de','#ff859f','#ff145c','#bb074a','#ff4f84','#810231'];
      const times=[0,.14,.25,.32,.39,.54,.715,.86,1];
      for(let i=0;i<times.length;i++)ink.addColorStop(times[i],satin[i]);
      g.globalAlpha=power;
      contour(r*.012*weight);g.fillStyle='#850728';g.fill();
      contour(0);g.fillStyle=ink;g.fill();
      g.lineWidth=max(.55,r*.0028);g.strokeStyle='#ff9da5ad';g.stroke();
      g.save();g.clip();
      const atX=cx+r*(2.9*t-1.84),glide=g.createLinearGradient(atX-r*.16,cy-r*.3,atX+r*.20,cy-r*.15);
      glide.addColorStop(0,'#fff2db00');glide.addColorStop(.52,'#fffeefd4');glide.addColorStop(1,'#ffdbca00');
      g.fillStyle=glide;g.globalAlpha=.62*power*(1-at(.62,1,t));g.fillRect(cx-r*1.8,cy-r*1.8,r*3.6,r*3.6);
      g.restore();
      g.beginPath();
      for(let j=first;j<=end;j++)g.lineTo(edges[j][0][0],edges[j][0][1]);
      g.lineWidth=max(.77,r*.0055);g.strokeStyle='#fff3dfa6';g.stroke();
      const tip=index===2?61:index===3?64:69;
      if(first<=tip&&tip<=end){
        const [tx,ty]=edges[tip][index===3?1:0],strength=(1-at(.47,.95,t));
        bloom(g,tx,ty,r*.20,r*.14,'#ff1553',strength);
        bloom(g,tx,ty,r*.064,r*.057,'#ffe6c1',strength);
        bloom(g,tx,ty,r*.33,1.9,'#ffd1a9',strength*.65);
      }
      g.restore();
    }
  }

  // Use the actual EDC mark as the texture on a shallow spherical cap.
  // The silver base and the saturated enamel catch different amounts of
  // the same moving light. Read pixels once, then reuse the colour buffer.
  let lens=null,truth=null,blended;
  // The finished seal turns from the site's pink into EDC's own colours.
  function colours(level){
    if(!truth||level<=0)return official;
    if(level>=1)return truth;
    if(!blended){blended=blank();blended.width=blended.height=524}
    const c=blended.getContext('2d');
    c.globalCompositeOperation='copy';c.globalAlpha=1;c.drawImage(official,0,0);
    c.globalCompositeOperation='source-atop';c.globalAlpha=level;c.drawImage(truth,0,0);
    return blended;
  }
  function tintLens(level){
    if(!lens.truth)level=0;
    if(lens.level===level)return;
    lens.level=level;
    if(level<=0){lens.rgba=lens.pink;return}
    if(level>=1){lens.rgba=lens.truth;return}
    const a=lens.pink,b=lens.truth,out=lens.mixed||(lens.mixed=new Uint32Array(a.length));
    const pair=0xff00ff,v=(level*256)|0,u=256-v;
    for(let i=0;i<a.length;i++){
      const p=a[i],q=b[i];
      out[i]=p|q?(((p&pair)*u+(q&pair)*v>>>8)&pair|((((p>>>8)&pair)*u+((q>>>8)&pair)*v>>>8)&pair)<<8):0;
    }
    lens.rgba=out;
  }
  function prepareSeal(radius,scale){
    if(!official||lens===false)return;
    // Bucket by the rendered diameter. Avoid large readbacks or texture
    // reallocations while the contact section is still moving into place.
    const n=min(384,max(176,32*Math.ceil(radius*scale*2.26/32)));
    if(lens){
      if(lens.n!==n){
        lens.output.width=lens.output.height=lens.n=n;
        lens.frame=lens.ctx.createImageData(n,n);
      }
      return;
    }
    try{
      const stamp=blank();stamp.width=stamp.height=524;
      const c=stamp.getContext('2d',{willReadFrequently:true});
      const output=blank();
      output.width=output.height=n;
      const ctx=output.getContext('2d');
      const frame=ctx.createImageData(n,n);
      // Sample a long softbox, a narrow strip light and a warm return.
      // A table keeps exponentials out of the per-frame inner loop.
      const spec=new Float32Array(1537);
      for(let i=0;i<spec.length;i++){
        const d=(i-768)/256;
        spec[i]=.34*exp(-d*d*27)+.48*exp(-d*d*245)+
          .19*exp(-(d-.29)*(d-.29)*263);
      }
      const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
      const read=pic=>{
        c.clearRect(0,0,524,524);c.drawImage(pic,0,0,524,524);
        const pixels=c.getImageData(0,0,524,524).data,rgba=new Uint32Array(pixels.buffer);
        if(!little)for(let i=0;i<rgba.length;i++){
          const j=4*i;
          rgba[i]=pixels[j]|pixels[j+1]<<8|pixels[j+2]<<16|pixels[j+3]<<24;
        }
        return rgba;
      };
      const pink=read(official);
      lens={rgba:pink,pink,truth:truth&&read(truth),level:0,output,ctx,frame,spec,n};
    }catch{lens=false}
  }
  function turnSeal(g,cx,cy,r,aim,gain,scale,level){
    prepareSeal(r,scale);
    const dx=aim.x*gain,dy=aim.y*gain,power=aim.light*gain;
    if(!lens){
      // Retain the official artwork if pixel readback is unavailable.
      g.save();g.translate(cx+r*.038*dx,cy+r*.032*dy);g.rotate(dx*.054);
      g.scale(cos(dx*.23),cos(dy*.21));
      g.drawImage(colours(level),-261*r/248,-261*r/248,524*r/248,524*r/248);
      g.restore();return;
    }
    tintLens(level);
    // every enamel takes the light once the blue, green, yellow and purple are back
    const gloss=.36*level;
    const {rgba:p,output,ctx,frame,spec,n}=lens,out=frame.data;
    const yaw=dx*.244,pitch=dy*.203,sy=sin(yaw),cyaw=cos(yaw);
    const sp=sin(pitch),cp=cos(pitch),pivot=.724;
    const ox=sy*cp*pivot,oy=sp*pivot;
    const phase=.94*dx+.46*dy-.092;
    const slope=.364-.238*dy+.06*dx;
    const span=2.28,step=span/n;
    // Inverse orthographic projection. Rotate the surface normals back
    // to logo space for bilinear sampling, keeping the silhouette stable.
    // Interpolate the projected texture coordinates over four adjacent
    // pixels. The slope changes slowly within a row. Use packed pairs of
    // colour channels for the two bilinear filters.
    const pair=0xff00ff;
    for(let y=0,at=0;y<n;y++){
      const v=(y+.5)*step-span*.5,b=v+oy;
      const radius=1.69-b*b,line=slope*v+.117*v*v-phase;
      const zenith=260.5+248*cp*b;
      const returnLight=v-dy*.81+.17*dx;
      let u=.5*step-span*.5,a=u+ox,z=sqrt(max(0,radius-a*a));
      let s=260.5+248*(cyaw*a-sy*z),t=zenith-248*sp*(sy*a+cyaw*z);
      for(let end=4;end<=n;end+=4){
        a=u+ox+4*step;z=sqrt(max(0,radius-a*a));
        const nextS=260.5+248*(cyaw*a-sy*z),nextT=zenith-248*sp*(sy*a+cyaw*z);
        const ds=(nextS-s)*.25,dt=(nextT-t)*.25;
        for(let x=end-4;x<end;x++,at+=4,u+=step,s+=ds,t+=dt){
          if(s<0||s>=523||t<0||t>=523){out[at+3]=0;continue}
          const i=s|0,j=t|0,k=j*524+i;
          const q0=p[k],q1=p[k+1],q2=p[k+524],q3=p[k+525];
          if(!(q0|q1|q2|q3)){out[at+3]=0;continue}
          const fx=((s-i)*256)|0,fy=((t-j)*256)|0;
          const r0=(((q0&pair)*(256-fx)+(q1&pair)*fx)>>>8)&pair;
          const r1=(((q2&pair)*(256-fx)+(q3&pair)*fx)>>>8)&pair;
          const g0=((((q0>>>8)&pair)*(256-fx)+((q1>>>8)&pair)*fx)>>>8)&pair;
          const g1=((((q2>>>8)&pair)*(256-fx)+((q3>>>8)&pair)*fx)>>>8)&pair;
          const rb=(r0*(256-fy)+r1*fy)>>>8,ga=(g0*(256-fy)+g1*fy)>>>8;
          const red=rb&255,green=ga&255,blue=rb>>>16;
          const enamel=max(gloss,sat((red-green-56)*.013));
          const key=spec[(768.5+256*(u+line))|0];
          const bounce=spec[(768.5+256*(returnLight-.31*u))|0];
          const specular=power*(key+.37*bounce)*(.045+.937*enamel);
          const diffuse=1+.077*(dx*u+dy*v);
          out[at]=red*diffuse+specular*(283-red*.92);
          out[at+1]=green*diffuse+specular*(248-green);
          out[at+2]=blue*diffuse+specular*(236-blue*.84);
          out[at+3]=ga>>>16;
        }
      }
    }
    ctx.putImageData(frame,0,0);
    g.save();
    g.translate(cx+dx*r*.024,cy+dy*r*.023);
    g.rotate(.062*dx-.017*dy);
    g.drawImage(output,-span*r*.5,-span*r*.5,span*r,span*r);
    g.restore();
  }

  // A moving specular reflection reveals the original logo a strip at
  // a time. Both sides of the highlight keep their own opaque finish.
  let polish;
  function resolveMark(g,cx,cy,r,progress,aim,gain,scale,level){
    if(aim&&gain>.0001&&progress>=1){
      g.globalAlpha=1;
      turnSeal(g,cx,cy,r,aim,gain,scale,level);
      return;
    }
    const k=r/248;
    const seal=colours(level);
    let face=seal;
    if(progress<1){
      if(!polish){polish=blank();polish.width=polish.height=524}
      const c=polish.getContext('2d');
      const x=lerp(-148,840,progress);
      c.clearRect(0,0,524,524);
      c.drawImage(seal,0,0,524,524);
      c.save();
      c.globalCompositeOperation='source-atop';
      const stripe=c.createLinearGradient(x-138,0,x+56,60);
      stripe.addColorStop(0,'#fff3e400');stripe.addColorStop(.45,'#fff8eb75');
      stripe.addColorStop(.61,'#ffd0c745');stripe.addColorStop(1,'#ffcacc00');
      c.fillStyle=stripe;c.fillRect(0,0,524,524);
      c.globalCompositeOperation='destination-in';
      const edge=c.createLinearGradient(x-60,0,x+60,37);
      edge.addColorStop(0,'#fff');edge.addColorStop(1,'#fff0');
      c.fillStyle=edge;c.fillRect(0,0,524,524);
      c.restore();
      face=polish;
    }
    g.globalAlpha=1;
    g.drawImage(face,cx-261*k,cy-261*k,524*k,524*k);
  }

  function globe(g,q,foot,job,steady){
    const w=width,h=height;
    const p=at(.62,.97,q),home=at(.799,.999,q);
    const ceiling=max(90,.101*h);
    const baseY=lerp(h*.516,(foot+ceiling)*.5,home);
    const endR=min(w*.409,(foot-ceiling)*.473);
    const cam=job.travel>0?orbitCamera(job,baseY,endR):null;
    const r=cam?cam.r:endR*31**(1-at(.60,.984,q));
    const cx=cam?cam.x:w*.5,cy=cam?cam.y:baseY;
    const land=cam?.land||0,route=cam?.route??1;
    if(cam&&cam.m>.31&&official&&lens===null)prepareSeal(job.journey.finalR,job.k);
    const bands=cam&&cam.thread>0&&land<1?wind(cam,cx,cy,r):null;
    const shine=cam?1-at(.27,.905,cam.m):1;
    const sky=at(.5,.63,q);
    g.save();g.globalAlpha=1;
    if(steady&&land===1){
      const margin=Math.ceil(1.32*r);
      g.beginPath();g.rect(cx-margin,cy-margin,margin*2,margin*2);g.clip();
    }
    g.fillStyle='#070609';g.fillRect(0,0,w,h);
    // The halo and the orbit rails sit behind the planet, never over the gallery.
    if(r<1.36*max(w,h)){
      specks(g,w,h,1-p+(cam?.orbit||0)*.33);
      bloom(g,cx,cy-r*.13,r*2.48,r*1.17,'#dd1056',.38);
      if(cam){
        bloom(g,cx,cy,w*.53,h*.47,'#63032b',.42*cam.backdrop);
        bloom(g,cx,cy,r*1.93,r*1.87,'#ff0a55',.31*cam.release);
      }
      g.save();g.translate(cx,cy);g.rotate(-.145-.24*sin(cam?.orbit||0));
      g.globalAlpha=shine*(1-.68*(cam?.thread||0));
      for(let i=0;i<4;i++){
        const a=r*(1.55+i*.45),b=r*(.34+i*.095);
        g.beginPath();g.ellipse(0,0,a,b,0,0,PI*2);
        g.strokeStyle=['#ff95ab3b','#ff85a925','#ff95ab36','#ff95ab20'][i];g.lineWidth=.95;g.stroke();
        for(let j=0;j<3;j++){
          const f=i*4.297+j*1.53+.7*p+(cam?.orbit||0)*(.64+i*.14);
          const x=cos(f)*a,y=sin(f)*b;
          g.fillStyle='#ffd9c6';g.fillRect(x-1,y-1,2,2);
          bloom(g,x,y,14,14,'#ff1655',.78);
        }
      }
      g.restore();
      const atm=g.createRadialGradient(cx,cy,r*.91,cx,cy,r*1.136);
      atm.addColorStop(0,'#40082400');atm.addColorStop(.35,'#ff1d69aa');
      atm.addColorStop(.401,'#ffc6c5e0');atm.addColorStop(.432,'#ff407b86');
      atm.addColorStop(.57,'#eb104335');atm.addColorStop(1,'#ff0f6900');
      g.globalAlpha=shine;g.fillStyle=atm;g.fillRect(0,0,w,h);g.globalAlpha=1;
    }
    if(bands)paintBands(g,bands,cam,cx,cy,r,true);
    if(land<1||!official){
    g.save();g.beginPath();g.arc(cx,cy,r*(1-.048*at(.64,1,land)),0,2*PI);g.clip();
    const ocean=g.createRadialGradient(cx,cy,0,cx,cy,r);
    ocean.addColorStop(0,'#08060d');ocean.addColorStop(.59,'#140b19');ocean.addColorStop(.86,'#380b21');
    ocean.addColorStop(.97,'#a41443');ocean.addColorStop(.998,'#ff88a2');ocean.addColorStop(1,'#ffebda');
    g.globalAlpha=sky;g.fillStyle=ocean;g.fillRect(0,0,w,h);
    if(q>.562&&q<.838){
      nightLights();
      const span=max(w,h)*3.44*exp(-1.62*at(.55,.837,q));
      g.globalAlpha=at(.562,.68,q)*(1-at(.718,.838,q))*.88;
      g.drawImage(region,cx-span*.5,cy-span*.5,span,span);
    }
    if(q>.69){
      mapEarth();
      const show=at(.69,.811,q),detail=at(920,1530,r);
      // Directly plot tiny points when close to the surface. Crossfade
      // to the cached hemisphere before its edge is on screen.
      if(detail<1&&(!cam||cam.grid<1)){
        g.globalAlpha=show*(1-detail)*(1-(cam?.grid||0));
        const x0=max(0,cx-r),y0=max(0,cy-r),dx=min(w,cx+r)-x0,dy=min(h,cy+r)-y0;
        g.drawImage(hemisphere,(x0-cx+r)*720/r,(y0-cy+r)*720/r,dx*720/r,dy*720/r,x0,y0,dx,dy);
      }
      if(detail>0){
        g.globalAlpha=show*detail;
        for(let i=0;i<3;i++){
          const points=near[i];
          g.fillStyle=['#d26989bd','#ff9caaee','#ffdfcf'][i];
          const size=[2.16,2.63,3.27][i];
          for(let j=0;j<points.length;j+=2){
            const x=cx+r*points[j],y=cy+r*points[j+1];
            if(x>=0&&x<w&&y>=0&&y<h)g.fillRect(x,y,size,size);
          }
        }
      }
    }
    if(cam){
      if(cam.shell>0){
        castSurface();
        g.globalAlpha=cam.shell;
        g.drawImage(metal,cx-r,cy-r,2*r,2*r);
      }
      rotatingMap(g,cam,cx,cy,r);
    }
    if(q<.805){
      nightLights();
      const s=max(w,h)*2.45*exp(-3.86*at(.528,.82,q));
      g.globalAlpha=at(.501,.609,q)*(1-at(.677,.805,q));
      g.drawImage(town,cx-s*.5,cy-s*.5,s,s);
    }
    g.restore();
    if(r<1.36*max(w,h)){
      g.globalAlpha=shine;
      bloom(g,cx-r*.23,cy-r*.974,r*.41,r*.16,'#ff7c7d',.66);
      bloom(g,cx-r*.23,cy-r*.974,r*.41,r*.016,'#ffd0b8',.88);
    }
    const tx=cx,ty=cy,on=at(.646,.733,q)*route;
    // The Ranchi light grows out of the receding campus, then the arcs
    // draw away from that point to reveal the rest of the hemisphere.
    if(q>.759&&route>0)for(let i=0;i<paths.length;i++){
      const path=paths[i],mix=at(.759+i*.011,.915+i*.009,q);
      if(mix===0)continue;
      g.globalAlpha=at(.759,.83,q)*route;g.beginPath();let x,y,z;
      for(let k=56;k>=56-Math.floor(56*mix);k--){
        const a=path[k];x=cx+a[0]*r;y=cy+a[1]*r;z=a[2];
        if(z>0)g.lineTo(x,y);
      }
      g.strokeStyle=i%3?'#ff96adbf':'#ffd8bcdd';g.lineWidth=i%3?.88:1.13;g.stroke();
      if(z>0){
        bloom(g,x,y,13,13,'#ff1164',.92);g.fillStyle='#ffeae3';g.fillRect(x-1.35,y-1.35,2.7,2.7);
      }
    }
    if(on>0){
      g.globalAlpha=on;
      bloom(g,tx,ty,74,54,'#ff105e',.97);bloom(g,tx,ty,26,26,'#ff6358',1);
      for(const s of [1,2,3]){
        g.beginPath();const radius=5+s*lerp(17,6.6,at(.646,.83,q));
        g.ellipse(tx,ty,radius,radius*.79,0,0,PI*2);g.strokeStyle=['','#fff4f5','#ff7198bf','#ff519167'][s];g.lineWidth=1.14;g.stroke();
      }
      g.beginPath();g.arc(tx,ty,3.45,0,2*PI);g.fillStyle='#fffde3';g.fill();
      const arm=min(w*.15,w*.5-117,116),lift=min(endR*.45,97),u=at(.676,.773,q);
      g.beginPath();g.moveTo(tx,ty);g.lineTo(tx+arm*.56*u,ty-lift*u);
      g.lineTo(tx+arm*u,ty-lift*u);g.strokeStyle='#fff0edce';g.lineWidth=1.17;g.stroke();
      g.globalAlpha=at(.714,.795,q)*route;
      g.font='bold '+(w<600?12:14)+'px "Clash Display", sans-serif';g.textAlign='center';g.textBaseline='middle';
      const text='RANCHI, IN',span=g.measureText(text).width+25,left=tx+arm*u;
      g.fillStyle='#140b15f5';g.beginPath();g.roundRect(left,ty-lift*u-15,span,30,5);g.fill();
      g.strokeStyle='#ff85aa99';g.stroke();g.fillStyle='#fff7ef';g.fillText(text,left+span*.5,ty-lift*u+.5);
    }
    if(bands)paintBands(g,bands,cam,cx,cy,r,false);
    }
    if(land>0&&official)resolveMark(g,cx,cy,r,land,job.aim,at(.941,.999,cam.m),job.k,job.colour||0);
    if(cam&&cam.alpha<1){
      g.globalAlpha=1-cam.alpha;g.fillStyle='#070609';g.fillRect(0,0,w,h);
    }
    if(q>.854&&(!cam||cam.backdrop<1)){
      g.globalAlpha=1-(cam?.backdrop||0);g.globalCompositeOperation='destination-out';
      const fade=g.createLinearGradient(0,lerp(h,cy+endR*.935,at(.854,.992,q)),0,h+1);
      fade.addColorStop(0,'#fff0');fade.addColorStop(.64,'#ffffffe7');fade.addColorStop(1,'#fff');
      g.fillStyle=fade;g.fillRect(0,0,w,h);
    }
    g.restore();
  }
  return {
    emblem(pic){official=pic;lens=null},
    colour(pic){truth=pic;lens=null},
    prepare(){nightLights();mapEarth();buildRibbons();castSurface(true)},
    draw(g,job,steady){width=job.W;height=job.H;globe(g,job.exit,job.foot,job,steady)}
  };
}
Object.assign(session, { makeWorld, makeReflection });
}
