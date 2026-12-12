// 12 Dec: features of real squats vs rack adjustments / pre-put-down dips (rotation, |a| range, tilt, local travel) for every candidate dip. No single feature or simple combination separates them on this data (see checklist F1a). Writes /tmp/an/sqfeat.json.
const { chromium } = require('playwright'); const fs = require('fs');
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
const T='kb_raw_racked-squat-randl_2026-12-12-13-20-13.csv',A='kb_raw_12kg-test_2026-12-04-14-59-17.csv',B='kb_raw_20kg-test_2026-12-04-12-05-44.csv',C='kb_raw_20kg-test_2026-12-04-15-06-32.csv';
// [file,set,falseTimes] ; true = final reps not in falseTimes; extra false = listed times not in final
const CASES=[[A,4,[]],[A,5,[]],[A,6,[]],[A,7,[]],[A,8,[]],[A,9,[]],[A,10,[]],[B,5,[]],[B,6,[]],[B,7,[]],[B,8,[]],[C,1,[]],[C,2,[]],
 [T,1,[]],[T,2,[8.7]],[T,3,[10.1,11.3,13.4,16.3]],[T,4,[]],[T,5,[11.5,38.1]],[T,6,[11.5]],[T,7,[9.2,16.7,20.9,27.4,31.3,35.9,38.2,40]]];
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/index.html#dev');const cache={};const out=[];
for(const [f,s,fl] of CASES){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');
 const r=await p.evaluate(({work,fl})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const R=OHP.squatReps(S);
  const times=[...R.map(x=>x.t)];fl.forEach(x=>{if(!times.some(y=>Math.abs(y-x)<0.5))times.push(x);});
  const n=S.t.length, idx=t=>{let i=0;while(i<n-1&&S.t[i]<t)i++;return i;};
  const unit=i=>{const a=Math.hypot(S.ax[i],S.ay[i],S.az[i])||1;return [S.ax[i]/a,S.ay[i]/a,S.az[i]/a];};
  const meanDir=(i0,i1)=>{let v=[0,0,0];for(let i=Math.max(0,i0);i<Math.min(n,i1);i++){const u=unit(i);v=v.map((q,j)=>q+u[j]);}const L=Math.hypot(...v)||1;return v.map(q=>q/L);};
  const ang=(u,v)=>Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1]+u[2]*v[2])))*180/Math.PI;
  return times.map(t=>{const k=idx(t);let rot=0,gmax=0,amax=0,amin=9;for(let i=idx(t-1);i<idx(t+1);i++){rot+=S.gm[i]*(S.t[i+1]-S.t[i]);gmax=Math.max(gmax,S.gm[i]);const a=Math.hypot(S.ax[i],S.ay[i],S.az[i]);amax=Math.max(amax,a);amin=Math.min(amin,a);}
   const d0=meanDir(idx(t-1.2),idx(t-0.8)),d1=meanDir(idx(t-0.2),idx(t+0.2)),d2=meanDir(idx(t+0.8),idx(t+1.2));
   const dep=R.find(x=>Math.abs(x.t-t)<0.5);
   const travel=(W)=>{const i0=idx(t-W),i1=idx(t+W);const g=meanDir(i0,i1);let v=0,x=0;const V=[],X=[],TT=[];
     for(let i=i0;i<i1;i++){const dt=S.t[i+1]-S.t[i];const av=(S.ax[i]*g[0]+S.ay[i]*g[1]+S.az[i]*g[2]-1)*9.81;v+=av*dt;V.push(v);TT.push(S.t[i]);}
     const T0=TT[0],T1=TT[TT.length-1];const vEnd=V[V.length-1];x=0;let xmin=0,xmax=0;
     for(let j=0;j<V.length;j++){const vc=V[j]-vEnd*(TT[j]-T0)/(T1-T0);const dt=j?TT[j]-TT[j-1]:0;x+=vc*dt;xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);}
     return Math.round((xmax-xmin)*100);};
   return {trav1:travel(1.0),trav15:travel(1.5),t:+t.toFixed(1),fake:fl.some(x=>Math.abs(x-t)<0.5),rot:Math.round(rot),gmax:Math.round(gmax),amax:+amax.toFixed(2),amin:+amin.toFixed(2),tilt:Math.round(Math.max(ang(d0,d1),ang(d1,d2),ang(d0,d2))),depth:dep?Math.round(dep.depth*100):null};});},{work,fl});
 r.forEach(x=>out.push({f:f.slice(-23,-4),s,...x}));}
fs.writeFileSync('/tmp/an/sqfeat.json',JSON.stringify(out));await b.close();})();
