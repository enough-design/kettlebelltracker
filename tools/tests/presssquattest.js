// Press vs racked squat (12 Dec, twist rule): presses counted by Press mode and Auto in every labelled squat set. Before the rule: 132 (Press mode) / 149 (Auto) in the 33 squat-only sets; with it 12 / 24. Mixed 15:40 sets 3-4 (5 presses each): 5 and 6. Run from the repo root.
const { chromium } = require('playwright'); const fs = require('fs');
const sq = fs.readFileSync('tools/tests/squattest.js','utf8');
const consts = {}; for (const m of sq.matchAll(/\b([A-G]) = '([^']+)'/g)) consts[m[1]] = m[2];
const SQ = [...sq.matchAll(/\[([A-G]), (\d+), (\d+), '([^']+)'\]/g)].map(m => [consts[m[1]], +m[2], +m[3], m[4]]);
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/index.html#dev');const cache={};let tot={};
for(const [f,s,tr,what] of SQ){const rows=cache[f]||(cache[f]=parse(f));const work=rows.filter(r=>r.set===s&&r.phase==='work');
 const r=await p.evaluate(({work})=>{raw=work.map(q=>({...q,phase:'work',set:1}));const S=pressSamples(1);const L=OHP.labelSet(S);return [OHP.finalReps(S).length,L.presses.length,L.squatLike.length];},{work});
 console.log(what.padEnd(22),s,'press mode',r[0],' auto presses',r[1],' auto squat-like',r[2]);}
await b.close();})();
