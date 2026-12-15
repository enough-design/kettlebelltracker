// per-hump features for press vs squat (15 Dec). Candidates = Press-mode final reps with the squat rule OFF.
const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('tools/tests/presstest.js','utf8'); const TRUTH = eval('(' + src.slice(src.indexOf('{', src.indexOf('const TRUTH')), src.indexOf('\n};', src.indexOf('const TRUTH')) + 2) + ')');
const sq = fs.readFileSync('tools/tests/squattest.js','utf8'); const consts = {}; for (const m of sq.matchAll(/\b([A-G]) = '([^']+)'/g)) consts[m[1]] = m[2];
const SQ = [...sq.matchAll(/\[([A-G]), (\d+), (\d+), '([^']+)'\]/g)].map(m => [consts[m[1]], +m[2], +m[3], m[4]]);
const A='kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-29-50.csv', B='kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-57-51.csv', C='kb_raw_racked-squat-randl_2026-12-12-15-40-28.csv';
const jobs=[]; // [file,set,kind,truthPresses]
for (const [f,sets] of Object.entries(TRUTH)) for (const [s,tr] of Object.entries(sets)) {
  let kind='P';
  if (f===A && +s>=3) kind='M'; if (f===B && +s>=6) kind = (+s<=7?'S':'M');
  jobs.push([f,+s,kind,tr]); }
for (const [f,s,tr,what] of SQ) { if (/front/.test(what)) continue; if (/press/.test(what)) { if (f===C && (s===3||s===4)) jobs.push([f,s,'M',5]); continue; } jobs.push([f,s,'S',0]); }
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana.html#dev');const cache={};const out=[];
 for(const [f,s,kind,tr] of jobs){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');if(!work.length)continue;
  const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const n=S.t.length,FS=OHP.FS,D=Math.PI/180;
   window.__noSquat=true;const R=OHP.finalReps(S);window.__noSquat=false;const z=OHP.heightTrace(S);
   const curSquat=R.map(x=>OHP.squatLike(S,z,x.k));
   // ---- idea 1: gyro-fused gravity (complementary filter), vertical accel, height with zero velocity at turning points ----
   let g=[0,0,0];for(let i=0;i<Math.min(n,25);i++){g[0]+=S.ax[i];g[1]+=S.ay[i];g[2]+=S.az[i];}let L=Math.hypot(...g);g=g.map(v=>v/L);
   const av=new Float64Array(n);
   for(let i=0;i<n;i++){const a=[S.ax[i],S.ay[i],S.az[i]],am=Math.hypot(...a);
     if(i>0){const dt=S.t[i]-S.t[i-1],w=[S.gx[i]*D,S.gy[i]*D,S.gz[i]*D];  // body-frame gravity rotates by -w
       const c=[w[1]*g[2]-w[2]*g[1],w[2]*g[0]-w[0]*g[2],w[0]*g[1]-w[1]*g[0]];g=[g[0]-c[0]*dt,g[1]-c[1]*dt,g[2]-c[2]*dt];}
     if(Math.abs(am-1)<0.15&&S.gm[i]<120){const be=0.02;g=g.map((v,j)=>v*(1-be)+be*a[j]/am);}
     L=Math.hypot(...g);g=g.map(v=>v/L);av[i]=((a[0]*g[0]+a[1]*g[1]+a[2]*g[2])-1)*9.81;}
   // turning points: local extrema of z (prominence 0.08 m within +-1 s) plus still moments
   const tp=[0];for(let i=1;i<n-1;i++){const isMax=z[i]>=z[i-1]&&z[i]>z[i+1],isMin=z[i]<=z[i-1]&&z[i]<z[i+1];if(!isMax&&!isMin)continue;
     let ok=true;for(let j=Math.max(0,i-FS);j<=Math.min(n-1,i+FS);j++){if(isMax&&z[j]>z[i])ok=false;if(isMin&&z[j]<z[i])ok=false;}if(ok&&i-tp[tp.length-1]>8)tp.push(i);}
   tp.push(n-1);
   const h=new Float64Array(n);for(let q=0;q<tp.length-1;q++){const a0=tp[q],a1=tp[q+1];const V=[0];for(let i=a0;i<a1;i++)V.push(V[V.length-1]+av[i]*(S.t[i+1]-S.t[i]));
     const T=S.t[a1]-S.t[a0]||1,vE=V[V.length-1];for(let i=a0+1;i<=a1;i++){const vc=V[i-a0]-vE*(S.t[i]-S.t[a0])/T;h[i]=h[i-1]+vc*(S.t[i]-S.t[i-1]);}}
   // reference: the rack after the clean = height at the first quiet moment (gm < 60) 1-4 s after the last clean-sized burst before the first rep
   let cl=-1;const k0=R.length?R[0].k:n-1;for(let i=0;i<k0;i++)if(S.gm[i]>=300)cl=i;
   let ref=cl>=0?cl+FS:0;for(let i=ref;i<Math.min(k0,ref+3*FS);i++){if(S.gm[i]<60){ref=i;break;}}
   const end=S.t[n-1];
   const feats=R.map((x,ix)=>{const k=x.k;let li=k,ri=k;for(let j=Math.max(0,k-2*FS);j<k;j++)if(z[j]<z[li])li=j;for(let j=k;j<Math.min(n,k+2*FS);j++)if(z[j]<z[ri])ri=j;
     const w=OHP.pressTwist(S,z,k);const rng=z[k]-Math.min(z[li],z[ri])||1e-3;let top=0,bot=0,gsum=0,gmax=0,ax=[0,0,0];
     for(let j=li;j<=ri;j++){if(z[j]>z[k]-0.15*rng)top++;if(z[j]<Math.min(z[li],z[ri])+0.15*rng)bot++;gsum+=S.gm[j];gmax=Math.max(gmax,S.gm[j]);ax[0]+=Math.abs(S.gx[j]);ax[1]+=Math.abs(S.gy[j]);ax[2]+=Math.abs(S.gz[j]);}
     const m=ri-li+1;let avUp=0,avDn=0;for(let j=li;j<=ri;j++){avUp=Math.max(avUp,av[j]);avDn=Math.min(avDn,av[j]);}
     // context dwell: over +-3 s, fraction of time the trace is near this hump's top level vs its low level
     let cTop=0,cBot=0,cN=0;for(let j=Math.max(0,k-3*FS);j<Math.min(n,k+3*FS);j++){cN++;if(z[j]>z[k]-0.25*rng)cTop++;if(z[j]<z[li]+0.25*rng)cBot++;}
     let lo=Infinity,hi=-Infinity;for(let j=li;j<=ri;j++){lo=Math.min(lo,h[j]);hi=Math.max(hi,h[j]);}
     return {t:x.t,twist:w.twist,twMax:w.twMax,rise:z[k]-z[li],fall:z[k]-z[ri],durUp:S.t[k]-S.t[li],durDn:S.t[ri]-S.t[k],dwellTop:top/m,dwellBot:bot/m,ctxTop:cTop/cN,ctxBot:cBot/cN,
       gMean:gsum/m,gMax:gmax,gx:ax[0]/m,gy:ax[1]/m,gz:ax[2]/m,avUp,avDn,hTop:h[k]-h[ref],hLow:h[li]-h[ref],hLo2:lo-h[ref],hHi:hi-h[ref],hRise:h[k]-h[li],
       sinceRef:S.t[k]-S.t[ref],toEnd:end-S.t[k],idx:ix,nReps:R.length,cur:curSquat[ix]?1:0};});
   return feats;},{work});
  out.push({f,s,kind,truth:tr,reps:r});}
 fs.writeFileSync('/tmp/ml/feats.json',JSON.stringify(out));await b.close();console.log('sets',out.length,'humps',out.reduce((a,e)=>a+e.reps.length,0));})();
