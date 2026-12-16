// every hump and squat-dip candidate in the 16 Dec Auto files, with cleans, for labelling
const { chromium } = require('playwright'); const fs = require('fs');
const FILES=['kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv','kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv'];
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana.html#dev');const out=[];
for(const f of FILES){const rows=parse(f);const sets=[...new Set(rows.filter(r=>r.phase==='work').map(r=>r.set))];
 for(const s of sets){const work=rows.filter(r=>r.set===s&&r.phase==='work');
  const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const z=OHP.heightTrace(S);const L=OHP.labelSet(S);
   const H=window.__H.map(h=>({k:h.k,t:h.t,feat:!!h.feat,press:!!h.press,squat:!!h.squat,swing:!!(h.swingLike&&!h.press),fl:h.fl,rot:h.rot,nx:h.nx,
     ...OHP.pressFeat(S,z,h.k),p:OHP.pressProb(S,z,h.k),z:z[h.k]}));
   return {cl:L.cleans.map(c=>c.t),H,end:S.t[S.t.length-1]};},{work});
  out.push({f,s,...r});}}
fs.writeFileSync('/tmp/ml2/auto_humps.json',JSON.stringify(out));await b.close();console.log('sets',out.length);})();
