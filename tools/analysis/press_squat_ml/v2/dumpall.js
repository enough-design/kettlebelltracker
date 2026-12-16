// features for every press candidate: old Press-mode sets (P / S / M kinds, as /tmp/ml/dump.js) and the 16 Dec Auto files (all humps)
const { chromium } = require('playwright'); const fs = require('fs');
const old = JSON.parse(fs.readFileSync('/tmp/ml/feats.json','utf8')).map(e => [e.f, e.s, e.kind, e.truth]);
const AUTO=['kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv','kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv'];
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
const FEAT=`(S,z,k)=>{const f=OHP.pressFeat(S,z,k);const FS=OHP.FS,n=z.length;let a=5,b=5;for(let j=k-1;j>=Math.max(0,k-5*FS);j--)if(S.gm[j]>=300){a=S.t[k]-S.t[j];break;}for(let j=k;j<Math.min(n,k+5*FS);j++)if(S.gm[j]>=300){b=S.t[j]-S.t[k];break;}return {...f,sinceBurst:a,toBurst:b,p:OHP.pressProb(S,z,k)};}`;
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana.html#dev');const cache={};const out=[];
 for(const [f,s,kind,tr] of old){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');
  const r=await p.evaluate(({work,FEAT})=>{const F=eval(FEAT);raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);window.__noSquat=true;const R=OHP.finalReps(S);window.__noSquat=false;const z=OHP.heightTrace(S);
   return R.map(x=>({t:x.t,...F(S,z,x.k)}));},{work,FEAT});
  out.push({src:'press',f,s,kind,truth:tr,reps:r});}
 for(const f of AUTO){const rows=parse(f);for(const s of [...new Set(rows.filter(r=>r.phase==='work').map(r=>r.set))]){const work=rows.filter(r=>r.set===s&&r.phase==='work');
  const r=await p.evaluate(({work,FEAT})=>{const F=eval(FEAT);raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const z=OHP.heightTrace(S);OHP.labelSet(S);
   return window.__H.map(h=>({t:h.t,feat:!!h.feat,press:!!h.press,squat:!!h.squat,...F(S,z,h.k)}));},{work,FEAT});
  out.push({src:'auto',f,s,reps:r});}}
 fs.writeFileSync('/tmp/ml2/all.json',JSON.stringify(out));await b.close();console.log('sets',out.length);})();
