const { chromium } = require('playwright'); const fs = require('fs');
const FILES={20:'data/raw/kb_raw_20kg-2hc_2026-12-19-21-46-17.csv',12:'data/raw/kb_raw_12kg-2hc_2026-12-19-22-40-43.csv',s12:'data/raw/kb_raw_12kg-swings-into-gs_2026-12-21-15-27-16.csv',s20:'data/raw/kb_raw_20kg-swings-into-gs_2026-12-21-15-34-29.csv'};
function parse(f){const [h,...L]=fs.readFileSync(f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async()=>{const b=await chromium.launch();const page=await b.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));await page.goto('file://'+process.cwd()+'/index.html#dev');
const RR={}; for (const k in FILES) RR[k]=parse(FILES[k]);
// Two-hand cleans and goblet squats (19 Dec 21:46, 20 kg). Truth from James's notes: sets 1, 2, 4 one 2-hand clean then 5 goblet squats;
// set 3 five 2-hand dead cleans (bell on the floor each rep); sets 5, 6 ten 2-hand swings straight into 5 goblet squats (no clean).
// 19 Dec 22:40 (12 kg): sets 1, 2 one 2-hand clean then 5 goblet squats; set 3 2-hand dead cleans (James lost count, 8-10; the page and the
// trace show 10); set 4 ten dead cleans; set 5 five 2-hand cleans from the hang (bell never on the floor); sets 7, 9 ten swings into 5 goblet
// squats (sets 6 and 8 lost the connection, left out).
const TRUTH={20:{1:[0,1,5],2:[0,1,5],3:[0,5,0],4:[0,1,5],5:[10,0,5],6:[10,0,5]},12:{1:[0,1,5],2:[0,1,5],3:[0,10,0],4:[0,10,0],5:[0,5,0],7:[10,0,5],9:[10,0,5]},
  // 21 Dec: ten swings into goblet squats, 12 kg (sets 1, 2: 8 squats; 3-5: 5) and 20 kg (5 squats)
  s12:{1:[10,0,8],2:[10,0,8],3:[10,0,5],4:[10,0,5],5:[10,0,5]}, s20:{1:[10,0,5],2:[10,0,5],3:[10,0,5],4:[10,0,5],5:[10,0,5]}}; let ok=0,n=0;
const jobs=[[20,1,'auto'],[20,2,'auto'],[20,3,'auto'],[20,4,'auto'],[20,5,'auto'],[20,6,'auto'],[20,1,'complex',[['H',1],['S',5]],1],[20,2,'complex',[['H',1],['S',5]],1],[20,4,'complex',[['H',1],['S',5]],1],[20,3,'complex',[['H',1]],5],
  [12,1,'auto'],[12,2,'auto'],[12,3,'auto'],[12,4,'auto'],[12,5,'auto'],[12,7,'auto'],[12,9,'auto'],[12,1,'complex',[['H',1],['S',5]],1],
  ...[1,2,3,4,5].map(S=>['s12',S,'auto']), ...[1,2,3,4,5].map(S=>['s20',S,'auto']),
  // complex mode with swing (W) and goblet squat (G) steps (21 Dec)
  [12,1,'complex',[['H',1],['G',5]],1],[20,1,'complex',[['H',1],['G',5]],1],
  [20,5,'complex',[['W',10],['G',5]],1],[20,6,'complex',[['W',10],['G',5]],1],[12,7,'complex',[['W',10],['G',5]],1],[12,9,'complex',[['W',10],['G',5]],1],
  ['s12',1,'complex',[['W',10],['G',8]],1],['s12',2,'complex',[['W',10],['G',8]],1],...[3,4,5].map(S=>['s12',S,'complex',[['W',10],['G',5]],1]),...[1,2,3,4,5].map(S=>['s20',S,'complex',[['W',10],['G',5]],1]),[12,2,'complex',[['H',1],['S',5]],1],[12,4,'complex',[['H',1]],10],[12,5,'complex',[['H',1]],5]];
for(const [kg,S,mode,steps,rounds] of jobs){const R=RR[kg];const work=R.filter(r=>r.set===S&&r.phase==='work');
const r=await page.evaluate(({work,mode,steps,rounds})=>{reps=[];raw=[];phases=[];setMeta={};curSet=0;phase='idle';autoLive={set:0,hist:[],n:{swings:0,cleans:0,cleans2:0,presses:0,squats:0,goblets:0}};
if(steps) cxPlan={steps,rounds}; $('move').value=mode;setPhase('work');for(let i=0;i<work.length;i+=25){work.slice(i,i+25).forEach(r=>raw.push({...r,phase:'work',set:curSet}));updateAutoLive();}
const live={...autoLive.n};setPhase('rest');render();return {live,final:autoCounts(curSet),card:$('repsInSet').textContent,note:$('repsShort').textContent};},{work,mode,steps,rounds});
const tr=TRUTH[kg][S], c=r.final, hasW=steps&&steps.some(x=>x[0]==='W'), hasG=steps&&steps.some(x=>x[0]==='G'), want=mode==='auto'||hasW?[tr[0],tr[1],tr[2]]:[0,tr[1],tr[2]], got=[mode==='auto'||hasW?c.swings:0,c.cleans2,hasG?c.goblets:c.squats], g=got.join()===want.join()&&c.cleans===0&&c.presses===0&&(!hasG||!c.squats); n++; ok+=g;
console.log(`${g?'ok  ':'MISS'} ${kg} kg set ${S} ${mode}${steps?' '+JSON.stringify(steps)+'x'+rounds:''}: card "${r.card}" | ${r.note.slice(0,110)} | live ${JSON.stringify(r.live)}`);}
console.log(`${ok}/${n} sets right (swings / 2-hand cleans / squats; no one-hand cleans or presses)`+(errs.length?' PAGE ERRORS '+errs:''));await b.close();})();
