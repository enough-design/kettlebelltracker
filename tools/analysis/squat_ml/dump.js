// squat candidates (every dip of the height trace) with features, for all labelled sets
const { chromium } = require('playwright'); const fs = require('fs');
const sqsrc = fs.readFileSync('tools/tests/squattest.js','utf8'); const C={}; for (const m of sqsrc.matchAll(/\b([A-G]) = '([^']+)'/g)) C[m[1]] = m[2];
const jobs=[];   // [file, set, squats, kind]
for (const m of sqsrc.matchAll(/\[([A-G]), (\d+), (\d+), '([^']+)'\]/g)) if (!/front/.test(m[4])) jobs.push([C[m[1]], +m[2], +m[3], 'sqmode']);
const ps = fs.readFileSync('tools/tests/presstest.js','utf8'); const PT = eval('(' + ps.slice(ps.indexOf('{', ps.indexOf('const TRUTH')), ps.indexOf('\n};', ps.indexOf('const TRUTH')) + 2) + ')');
const MIX = {'kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-29-50.csv':{1:0,2:0,3:6,4:6,5:6,6:6,7:4,8:4,9:4,10:6},'kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-57-51.csv':{1:0,2:0,3:0,4:0,5:0,6:5,7:5,8:5,9:5},'kb_raw_ohp-12kg-test-with-squats_2026-12-15-20-38-49.csv':{1:0,2:0,3:10,4:10,5:6,6:6,7:10,8:10}};
for (const [f,sets] of Object.entries(PT)) for (const s of Object.keys(sets)) { if (MIX[f]) continue; if (jobs.some(j=>j[0]===f&&j[1]===+s)) continue; jobs.push([f,+s,0,'press']); }
for (const [f,sets] of Object.entries(MIX)) for (const [s,n] of Object.entries(sets)) jobs.push([f,+s,n,'pressmix']);
const TA=JSON.parse(fs.readFileSync('tools/tests/truth_all.json','utf8'));
for (const [f,sets] of Object.entries(TA)) { if (f.startsWith('kb_raw_2026-11-11-13-05-20')) continue; for (const s of Object.keys(sets)) if (!jobs.some(j=>j[0]===f&&j[1]===+s)) jobs.push([f,+s,0,'autoold']); }
const AUTO={'kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv':[1,2,3,4,5,6,7,8,9],'kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv':[1,2,3,4,5,6,7,8,10,11,12,13],'kb_raw_12kg-auto-test_2026-12-16-11-39-58.csv':[1,2,3,4,5,6,7,9]};
for (const [f,sets] of Object.entries(AUTO)) for (const s of sets) jobs.push([f,s,null,'auto']);
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana.html#dev');const cache={};const out=[];
 for(const [f,s,n,kind] of jobs){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');if(!work.length)continue;
  const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const z=OHP.heightTrace(S);const L=OHP.labelSet(S);const FS=OHP.FS,t=S.t,nn=z.length,D=Math.PI/180;
   const av=OHP.vertAcc(S);const P=L.presses.map(x=>x.k);const CL=L.cleans.map(c=>c.t);
   const bursts=[];for(let i=0;i<nn;i++)if(S.gm[i]>=300)bursts.push(t[i]);
   const neg=Array.from(z,v=>-v);const dips=OHP.findPeaks(neg,{prominence:0.12,distance:20}).idx;
   const mx=(a,b)=>{let m=-1e9;for(let j=Math.max(0,a);j<Math.min(nn,b);j++)m=Math.max(m,z[j]);return m;};
   const twistAbout=(i0,i1)=>{let g=[0,0,0];for(let i=Math.max(0,i0-3);i<=Math.min(nn-1,i0+3);i++){g[0]+=S.ax[i];g[1]+=S.ay[i];g[2]+=S.az[i];}const L2=Math.hypot(...g)||1;g=g.map(v=>v/L2);
     let q=[1,0,0,0],best=0;for(let i=Math.max(0,i0);i<Math.min(nn-1,i1);i++){const dt=t[i+1]-t[i],wx=S.gx[i]*D,wy=S.gy[i]*D,wz=S.gz[i]*D,w=Math.hypot(wx,wy,wz);if(w*dt>1e-9){const h=w*dt/2,c=Math.cos(h),sn=Math.sin(h)/w,d=[c,wx*sn,wy*sn,wz*sn];
       q=[q[0]*d[0]-q[1]*d[1]-q[2]*d[2]-q[3]*d[3],q[0]*d[1]+q[1]*d[0]+q[2]*d[3]-q[3]*d[2],q[0]*d[2]-q[1]*d[3]+q[2]*d[0]+q[3]*d[1],q[0]*d[3]+q[1]*d[2]-q[2]*d[1]+q[3]*d[0]];const m=Math.hypot(...q);q=q.map(v=>v/m);}
       let a=2*Math.atan2(q[1]*g[0]+q[2]*g[1]+q[3]*g[2],q[0])/D;a=((a+540)%360)-180;best=Math.max(best,Math.abs(a));}return best;};
   const slowest=(a,b)=>{a=Math.max(1,Math.round(a));b=Math.min(nn-2,Math.round(b));let m=-1,v=1e9;for(let j=a;j<b;j++){const d=Math.abs(z[j+1]-z[j-1]);if(d<v){v=d;m=j;}}return m;};
   const rackFeat=(k,pb,pa)=>{const c0=CL.filter(c=>c<t[k]-0.5).pop(),c1=CL.find(c=>c>t[k]);
     let a=k-3*FS;if(pb!=null)a=Math.max(a,pb+0.3*FS);if(c0!=null)a=Math.max(a,k-(t[k]-c0-1.0)*FS);
     let b=k+3*FS;if(pa!=null)b=Math.min(b,pa-0.3*FS);if(c1!=null)b=Math.min(b,k+(c1-t[k]-0.3)*FS);
     const mB=slowest(a,k-0.3*FS),mA=slowest(k+0.3*FS,b);let lo=z[k];for(let j=Math.max(0,k-Math.round(1.2*FS));j<Math.min(nn,k+Math.round(1.2*FS));j++)lo=Math.min(lo,z[j]);
     const rB=mB<0?0:z[mB]-z[k],rA=mA<0?0:z[mA]-z[k];return {rackB:rB,rackA:rA,rackMin:Math.min(rB,rA),rackMax:Math.max(rB,rA),lowerNear:z[k]-lo};};
   const RS=L.squats.map(q=>q.t);
   return {cl:CL,end:t[nn-1],dips:dips.map(k=>{const W=s=>Math.round(s*FS);
     const dL1=mx(k-W(1),k)-z[k],dR1=mx(k,k+W(1))-z[k],dL2=mx(k-W(2),k)-z[k],dR2=mx(k,k+W(2))-z[k],dL3=mx(k-W(3),k)-z[k],dR3=mx(k,k+W(3))-z[k];
     const half=z[k]+0.5*Math.min(dL2,dR2);let a=k,b2=k;while(a>0&&z[a]<half&&k-a<W(3))a--;while(b2<nn-1&&z[b2]<half&&b2-k<W(3))b2++;
     let gs=0,gm=0,gs5=0,c5=0,avUp=-9,avDn=9;for(let j=Math.max(0,k-W(1));j<Math.min(nn,k+W(1));j++){gs+=S.gm[j];gm=Math.max(gm,S.gm[j]);if(Math.abs(j-k)<=W(0.5)){gs5+=S.gm[j];c5++;}}
     for(let j=Math.max(0,k-W(0.7));j<Math.min(nn,k+W(0.7));j++){avUp=Math.max(avUp,av[j]);avDn=Math.min(avDn,av[j]);}
     const bb=bursts.filter(x=>x<t[k]).pop(),ba=bursts.find(x=>x>t[k]);const pb=P.filter(x=>x<k).pop(),pa=P.find(x=>x>k);
     return {t:t[k],z:z[k],dL1,dR1,dL2,dR2,dL3,dR3,d1:Math.min(dL1,dR1),d2:Math.min(dL2,dR2),d3:Math.min(dL3,dR3),width:t[b2]-t[a],
       gMean:gs/(2*W(1)),gMax:gm,gMean5:gs5/(c5||1),avUp,avDn,twist:twistAbout(k-W(1.2),k+W(1.2)),
       sinceBurst:bb==null?5:Math.min(5,t[k]-bb),toBurst:ba==null?5:Math.min(5,ba-t[k]),
       sincePress:pb==null?5:Math.min(5,t[k]-t[pb]),toPress:pa==null?5:Math.min(5,t[pa]-t[k]),
       belowPressB:pb==null?0:z[pb]-z[k],belowPressA:pa==null?0:z[pa]-z[k],toEnd:t[nn-1]-t[k],sinceStart:t[k]-t[0],rule:RS.some(q=>Math.abs(q-t[k])<0.05)?1:0,...rackFeat(k,pb,pa)};})};},{work});
  out.push({f,s,n,kind,...r});}
 fs.writeFileSync('/tmp/sq/cands.json',JSON.stringify(out));await b.close();console.log('sets',out.length,'dips',out.reduce((a,e)=>a+e.dips.length,0));})();
