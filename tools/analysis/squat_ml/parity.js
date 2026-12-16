const { chromium } = require('playwright'); const fs = require('fs');
const f=process.argv[2], s=+process.argv[3];
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana2.html#dev');
 const work=parse(f).filter(r=>r.set===s&&r.phase==='work');
 const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const z=OHP.heightTrace(S);const L=OHP.labelSet(S);
  const c=OHP.squatCands(S,z,L.presses.map(x=>x.k),L.cleans.map(x=>x.t));return {c:c.map(x=>({t:+x.t.toFixed(2),p:+x.p.toFixed(3),d3:+x.d3.toFixed(3),rackB:+x.rackB.toFixed(3),nNear:x.nNear})),sq:L.squats.map(x=>+x.t.toFixed(1))};},{work});
 console.log(JSON.stringify(r));await b.close();})();
