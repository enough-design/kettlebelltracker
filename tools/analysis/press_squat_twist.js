// Run from the repo root: node tools/analysis/press_squat_twist.js (writes /tmp/pqfeat2.json). 12 Dec result: twist about the vertical axis, rack -> top, squats 0-16 deg (128 humps), presses median 50 deg; rule squat if twist < 17 and max twist over the hump < 20: 3 / 387 presses lost (all 12 Nov 22:57 set 3), 0 / 128 squats read as press, mixed sets 15:40 3-4 all right. ZUPT travel: too few still moments (78 / 356 presses), noisy: no.
// 12 Dec: press vs squat cues on every hump the Press-mode final finds. (1) twist about the vertical axis from the low point before
// the hump to its top, and tilt, from gyro orientation tracking; (2) vertical travel from the last still moment before the hump
// (velocity zeroed at both still moments, orientation tracked), its first move direction and how far above the start the top is.
const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('tools/tests/presstest.js','utf8'); const TRUTH = eval('(' + src.slice(src.indexOf('{', src.indexOf('const TRUTH')), src.indexOf('\n};', src.indexOf('const TRUTH')) + 2) + ')');
const sq = fs.readFileSync('tools/tests/squattest.js','utf8');
const consts = {}; for (const m of sq.matchAll(/\b([A-G]) = '([^']+)'/g)) consts[m[1]] = m[2];
const SQ = [...sq.matchAll(/\[([A-G]), (\d+), (\d+), '([^']+)'\]/g)].map(m => [consts[m[1]], +m[2], +m[3], m[4]]);
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/index.html#dev');const cache={};const out=[];
 const jobs=[];for(const [f,sets] of Object.entries(TRUTH))for(const [s,tr] of Object.entries(sets))jobs.push([f,+s,tr,'press']);
 for(const [f,s,tr,what] of SQ) if(!/front/.test(what)) jobs.push([f,s,tr,/press/.test(what)?(/sq/.test(what)?'mixed '+what:'press(sq file) '+what):'squat '+what]);
 for(const [f,s,tr,kind] of jobs){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');if(!work.length)continue;
  const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const R=OHP.finalReps(S);const z=OHP.heightTrace(S);const n=S.t.length,FS=OHP.FS,D=Math.PI/180;
   const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
   const rot=(q,v)=>{const p=qmul(qmul(q,[0,...v]),[q[0],-q[1],-q[2],-q[3]]);return [p[1],p[2],p[3]];};
   const step=(q,i)=>{const dt=S.t[i+1]-S.t[i],w=[S.gx[i]*D,S.gy[i]*D,S.gz[i]*D],th=Math.hypot(...w)*dt;if(th<1e-9)return q;const s=Math.sin(th/2)/Math.hypot(...w)/dt;const d=[Math.cos(th/2),w[0]*dt*s,w[1]*dt*s,w[2]*dt*s];const r=qmul(q,d);const L=Math.hypot(...r);return r.map(x=>x/L);};
   const gdir=(i0,i1)=>{let v=[0,0,0];for(let i=Math.max(0,i0);i<=Math.min(n-1,i1);i++){v[0]+=S.ax[i];v[1]+=S.ay[i];v[2]+=S.az[i];}const L=Math.hypot(...v);return v.map(x=>x/L);};
   const still=i=>S.gm[i]<25&&Math.abs(Math.hypot(S.ax[i],S.ay[i],S.az[i])-1)<0.06;
   const stillRun=(i,dir)=>{ // nearest index going dir from i that starts/ends a still run of >=0.2 s
     let c=0;for(let j=i;j>=0&&j<n;j+=dir){c=still(j)?c+1:0;if(c>=10)return j-dir*5;}return -1;};
   return R.map(x=>{const k=x.k;let li=k;for(let j=Math.max(0,k-2*FS);j<k;j++)if(z[j]<z[li])li=j;
     // (1) twist about vertical and tilt, low point -> top
     const g0=gdir(li-3,li+3);let q=[1,0,0,0];for(let i=li;i<k;i++)q=step(q,i);
     const vdot=q[1]*g0[0]+q[2]*g0[1]+q[3]*g0[2];const twist=Math.abs(2*Math.atan2(vdot,q[0])/D);const tw=((twist+180)%360)-180;
     const gk=rot(q,[0,0,0]);const tot=2*Math.acos(Math.min(1,Math.abs(q[0])))/D;
     const tilt=Math.sqrt(Math.max(0,tot*tot-tw*tw));
     // (2) ZUPT travel: still moment before (within 4 s) to still moment after (within 4 s)
     let a0=stillRun(k,-1),a1=stillRun(k,1);let zt=null;
     if(a0>=0&&a1>=0&&k-a0<4*FS&&a1-k<4*FS){const g=gdir(a0-5,a0);let q=[1,0,0,0];const V=[0];
       for(let i=a0;i<a1;i++){const a=rot(q,[S.ax[i],S.ay[i],S.az[i]]);const av=(a[0]*g[0]+a[1]*g[1]+a[2]*g[2]-1)*9.81;V.push(V[V.length-1]+av*(S.t[i+1]-S.t[i]));q=step(q,i);}
       const T=S.t[a1]-S.t[a0],vE=V[V.length-1];let X=[0];for(let j=1;j<V.length;j++){const i=a0+j;const vc=V[j]-vE*(S.t[i]-S.t[a0])/T;X.push(X[j-1]+vc*(S.t[i]-S.t[i-1]));}
       const xk=X[k-a0];let first=0;for(const x of X){if(Math.abs(x)>0.05){first=Math.sign(x);break;}}
       zt={top:Math.round(xk*100),max:Math.round(Math.max(...X)*100),min:Math.round(Math.min(...X)*100),first,span:+T.toFixed(1),end:Math.round(X[X.length-1]*100)};}
     let ri=k;for(let j=k;j<Math.min(n,k+2*FS);j++)if(z[j]<z[ri])ri=j;let q2=[1,0,0,0],mx=0;for(let i=li;i<ri;i++){q2=step(q2,i);const vd=q2[1]*g0[0]+q2[2]*g0[1]+q2[3]*g0[2];let a=2*Math.atan2(vd,q2[0])/D;a=((a+540)%360)-180;if(Math.abs(a)>Math.abs(mx))mx=a;}
     const gt=gdir(k-3,k+3),gl=gdir(li-3,li+3);
     return {t:+x.t.toFixed(1),twist:Math.round(tw),tw2:Math.round(mx),tilt:Math.round(tilt),zt};});},{work});
  out.push({f,s,truth:tr,kind,n:r.length,reps:r});}
 fs.writeFileSync('/tmp/pqfeat2.json',JSON.stringify(out));await b.close();})();
