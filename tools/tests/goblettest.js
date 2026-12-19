const { chromium } = require('playwright'); const fs = require('fs');
const f='data/raw/kb_raw_20kg-2hc_2026-12-19-21-46-17.csv';
function parse(f){const [h,...L]=fs.readFileSync(f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const page=await b.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));await page.goto('file://'+process.cwd()+'/index.html#dev');
const R=parse(f);
// Two-hand cleans and goblet squats (19 Dec 21:46, 20 kg). Truth from James's notes: sets 1, 2, 4 one 2-hand clean then 5 goblet squats;
// set 3 five 2-hand dead cleans (bell on the floor each rep); sets 5, 6 ten 2-hand swings straight into 5 goblet squats (no clean).
const TRUTH={1:[0,1,5],2:[0,1,5],3:[0,5,0],4:[0,1,5],5:[10,0,5],6:[10,0,5]}; let ok=0,n=0;
const jobs=[[1,'auto'],[2,'auto'],[3,'auto'],[4,'auto'],[5,'auto'],[6,'auto'],[1,'complex',[['H',1],['S',5]],1],[2,'complex',[['H',1],['S',5]],1],[4,'complex',[['H',1],['S',5]],1],[3,'complex',[['H',1]],5]];
for(const [S,mode,steps,rounds] of jobs){const work=R.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate(({work,mode,steps,rounds})=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,presses:0,squats:0}};
if(steps) cxPlan={steps,rounds}; $('move').value=mode;setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();return {live,final:autoCounts(curSet),card:$('repsInSet').textContent,note:$('repsShort').textContent};},{work,mode,steps,rounds});
const tr=TRUTH[S], c=r.final, want=mode==='auto'?[tr[0],tr[1],tr[2]]:[0,tr[1],tr[2]], got=[mode==='auto'?c.swings:0,c.cleans2,c.squats], g=got.join()===want.join()&&c.cleans===0&&c.presses===0; n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} set ${S} ${mode}${steps?' '+JSON.stringify(steps)+'x'+rounds:''}: card "${r.card}" | ${r.note.slice(0,110)} | live ${JSON.stringify(r.live)}`);}
console.log(`${ok}/${n} sets right (swings / 2-hand cleans / squats; no one-hand cleans or presses)`+(errs.length?' PAGE ERRORS '+errs:''));await b.close();})();
