const { chromium } = require('playwright'); const fs = require('fs');
const f='data/raw/kb_raw_12kg-snatch_2026-12-21-15-43-52.csv';
function parse(f){const [h,...L]=fs.readFileSync(f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const page=await b.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));await page.goto('file://'+process.cwd()+'/index.html#dev');
// Snatches (21 Dec 15:43, 12 kg): sets 1-4 right x 5, sets 5-6 left x 5. Complex plan '5 snatches' must count 5 with the right hand,
// live and at Rest. Auto does not count snatches (they show as cleans).
const R=parse(f); let ok=0,n=0;
const R2=parse('data/raw/kb_raw_12kg-snatch_2026-12-21-16-24-17.csv');
for(const S of [1,2,3,4,5,6]) for(const [mode,steps] of [['complex',[['N',5]]]]){const work=R.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate(({work,mode,steps})=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
if(steps)cxPlan={steps,rounds:1};$('move').value=mode;setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;return {card:$('repsInSet').textContent,note:$('repsShort').textContent.slice(0,70),hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:`${live.snatches}/${live.cleans}`};},{work,mode,steps});
const g=r.card==='5'&&r.hands===(S<5?'RRRRR':'LLLLL')&&r.live.startsWith('5/'); n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} set ${S} ${mode}: card "${r.card}" ${r.note} | hands ${r.hands} | live snatches/cleans ${r.live}`);}
// 21 Dec 16:24: plan 5 one-hand swings, 5 snatches, 5 cleans; sets 1-3 right, 4-6 left (set 6: 10 swings done, the plan's 5 counted)
for(const S of [1,2,3,4,5,6]){const work=R2.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate((work)=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
cxPlan={steps:[['W',5],['N',5],['C',5]],rounds:1};$('move').value='complex';setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;return {card:$('repsInSet').textContent,lab:$('repsShort').textContent.split(' · ')[0],hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:[live.swings,live.snatches,live.cleans].join(' / ')};},work);
const g=r.card==='5 / 5 / 5'&&r.lab==='swings / snatches / cleans'&&r.hands===(S<4?'RRRRR':'LLLLL')&&r.live==='5 / 5 / 5'; n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} 16:24 set ${S}: card "${r.card}" ${r.lab} | snatch hands ${r.hands} | live ${r.live}`);}
// 21 Dec 16:45 (20 kg, right, plan '5 snatches'): sets 1 and 3 with a pause in the rack between snatches, sets 2 and 4 without. Set 1:
// James lost count ('maybe 5') and confirmed no clean before the first snatch; 6 flips at snatch speed (665-825 deg/s), so 6 snatches
// (replayed here with a plan of 6; with the recorded plan of 5 the page counts the plan's 5).
const R3=parse('data/raw/kb_raw_20kg-snatch_2026-12-21-16-45-22.csv');
for(const S of [1,2,3,4]){const work=R3.filter(r=>r.set===S&&r.phase==='work'), NS=S===1?6:5;
const r=await page.evaluate(({work,NS})=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
cxPlan={steps:[['N',NS]],rounds:1};$('move').value='complex';setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;return {card:$('repsInSet').textContent,hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:live.snatches};},{work,NS});
const g=r.card===String(NS)&&r.hands==='R'.repeat(NS)&&r.live===NS; n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} 20 kg 16:45 set ${S}: card "${r.card}" | hands ${r.hands} | live ${r.live}`);}
// 21 Dec 17:01 (20 kg, right): plan 5 cleans, 5 snatches x 3 sets (no rack pause noted)
const R4=parse('data/raw/kb_raw_20kg-clean-and-snatch_2026-12-21-17-01-05.csv');
for(const S of [1,2,3]){const work=R4.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate((work)=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
cxPlan={steps:[['C',5],['N',5]],rounds:1};$('move').value='complex';setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;return {card:$('repsInSet').textContent,hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:live.cleans+' / '+live.snatches};},work);
const g=r.card==='5 / 5'&&r.hands==='RRRRR'&&r.live==='5 / 5'; n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} 20 kg 17:01 set ${S}: card "${r.card}" | snatch hands ${r.hands} | live ${r.live}`);}
// 21 Dec 17:11 (20 kg, right): plan clean, snatch alternating x 3 (as six one-rep steps). Set 3: James may have lost count; the page sees
// clean, snatch, clean, snatch, clean (flip speeds fit), left out until confirmed. Only 6 of 11 snatches pass the snatch rise rule here;
// the plan's order places the rest.
const R5=parse('data/raw/kb_raw_20kg-clean-and-snatch_2026-12-21-17-11-36.csv');
for(const S of [1,2,4]){const work=R5.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate((work)=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
cxPlan={steps:[['C',1],['N',1],['C',1],['N',1],['C',1],['N',1]],rounds:1};$('move').value='complex';setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;return {card:$('repsInSet').textContent,hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:live.cleans+' / '+live.snatches};},work);
const g=r.card==='3 / 3'&&r.hands==='RRR'&&r.live==='3 / 3'; n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} 20 kg 17:11 set ${S}: card "${r.card}" | snatch hands ${r.hands} | live ${r.live}`);}
// 21 Dec 17:32 (20 kg, right): snatch into press x 3 (one-rep steps snatch, press, ...), 2 sets. The presses must be the rises after the
// snatch tops (set 1 about 14.7, 22.5, 32.0 s; set 2 20.5, 28.7, 38.2 s), not the snatch tops (about 1.2 s after each flip).
const R6=parse('data/raw/kb_raw_20kg-clean-and-snatch_2026-12-21-17-32-24.csv');
for(const S of [1,2]){const work=R6.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate((work)=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,snatches:0,presses:0,squats:0,goblets:0}};
cxPlan={steps:[['N',1],['P',1],['N',1],['P',1],['N',1],['P',1]],rounds:1};$('move').value='complex';setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();const a=setMeta[curSet].auto;
const gap=a.presses.map(p=>Math.min(...a.snatches.map(x=>p.t-x.t).filter(d=>d>0))/1000);
return {card:$('repsInSet').textContent,hands:(a.snatches||[]).map(x=>x.hand[0]).join(''),live:live.snatches+' / '+live.presses,gap};},work);
const g=r.card==='3 / 3'&&r.hands==='RRR'&&r.live==='3 / 3'&&r.gap.every(d=>d>2.5); n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} 20 kg 17:32 set ${S}: card "${r.card}" | snatch hands ${r.hands} | live ${r.live} | press after its snatch ${r.gap.map(d=>d.toFixed(1)).join(', ')} s`);}
console.log(`${ok}/${n} snatch sets right`+(errs.length?' PAGE ERRORS '+errs:''));await b.close();})();
