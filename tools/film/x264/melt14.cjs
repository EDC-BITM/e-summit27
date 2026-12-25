// dissolve the end of the rise into the loop: node melt.cjs wide|tall   (originals kept in rise-raw14/)
const s=require('sharp'),fs=require('fs');
const K=process.argv[2],N=8,n=(a,i)=>K+'-'+a+'-'+String(i).padStart(4,'0')+'.webp';fs.mkdirSync('rise-raw14',{recursive:true});
const px=f=>s(f).removeAlpha().raw().toBuffer({resolveWithObject:true});
(async()=>{await Promise.all([...Array(N).keys()].map(async j=>{const i=62-N+j,raw='rise-raw14/'+n('rise',i);if(!fs.existsSync(raw))fs.copyFileSync('final14/'+n('rise',i),raw);
const x=(j+1)/(N+1),w=x*x*(3-2*x),[a,b]=await Promise.all([px(raw),px('final14/'+n('loop',i+130))]);const o=Buffer.alloc(a.data.length);for(let k=0;k<o.length;k++)o[k]=Math.round(a.data[k]*(1-w)+b.data[k]*w);
await s(o,{raw:{width:a.info.width,height:a.info.height,channels:3}}).webp({lossless:true,effort:1}).toFile('final14/'+n('rise',i));}));
const g=f=>s('final14/'+f).removeAlpha().resize(960).raw().toBuffer(),L=[];for(let i=52;i<62;i++)L.push(n('rise',i));L.push(n('loop',0),n('loop',1),n('loop',2));let p=await g(L[0]);const out=[];for(const f of L.slice(1)){const q=await g(f);let t=0;for(let k=0;k<q.length;k++)t+=Math.abs(q[k]-p[k]);out.push(f.slice(5,-5)+' '+(t/q.length).toFixed(2));p=q}console.log(out.join(' | '))})()
