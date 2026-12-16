const { chromium } = require('playwright'); const fs = require('fs');
const lab=JSON.parse(fs.readFileSync('/tmp/ml2/auto_lab.json','utf8'));
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/_ana.html#dev');const cache={};const bad=[];
 const keys=[...new Set(lab.map(x=>x.f+'|'+x.s))];
 for(const key of keys){const [f,s]=key.split('|');const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===+s&&r.phase==='work');
  const H=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);OHP.labelSet(S);return window.__H.map(h=>({t:h.t,feat:!!h.feat,press:!!h.press,squat:!!h.squat,swing:!!h.swingLike,rot:Math.round(h.rot),pre:Math.round(h.pre),mv:Math.round(h.mv),nx:Math.round(h.nx)}));},{work});
  for(const x of lab.filter(x=>x.f===f&&x.s===+s)){const h=H.find(h=>Math.abs(h.t-x.t)<0.05);if(!h)continue;if(!!x.y!==h.press)bad.push({set:f.slice(-12,-4)+' s'+s,t:+x.t.toFixed(1),y:x.y,...h});}}
 console.log('real presses not counted:');bad.filter(x=>x.y).forEach(x=>console.log(' ',JSON.stringify(x)));
 console.log('counted but not presses:');bad.filter(x=>!x.y).forEach(x=>console.log(' ',JSON.stringify(x)));await b.close();})();
