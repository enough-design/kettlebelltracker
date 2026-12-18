// Complex mode (18 Dec): every recorded set with a known plan, replayed live (25 samples at a time) and at Rest.
// Plans from James's set notes. The counts should match the plan; the progress line should read 'plan done' at Rest.
const { chromium } = require('playwright'); const fs = require('fs');
const P=(steps,rounds=1)=>({steps,rounds});
const A='kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv',B='kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv',C='kb_raw_12kg-auto-test_2026-12-16-11-39-58.csv',D='kb_raw_12kg-auto-test_2026-12-18-12-28-02.csv',E='kb_raw_12kg-auto-test_2026-12-18-12-38-24.csv';
const CSP=[['C',1],['S',1],['P',1]], CPS=[['C',1],['P',1],['S',1]];
const JOBS=[[A,1,P(CSP)],[A,4,P([['C',6],['S',5],['P',5]])],[A,5,P([['C',6],['S',6],['P',6]])],[A,6,P(CSP,5)],[A,7,P(CSP,5)],[A,8,P([['C',1],['S',5],['P',5]])],[A,9,P([['C',1],['S',2],['P',2],['S',2],['P',2],['S',2],['P',2]])],
 [B,1,P([['C',1],['S',10]])],[B,2,P([['C',1],['S',10]])],[B,3,P([['C',1],['P',10]])],[B,4,P([['C',1],['P',10]])],[B,5,P(CSP,5)],[B,6,P(CSP,5)],[B,7,P([['C',10],['S',5],['P',5]])],[B,8,P([['C',10],['S',5],['P',5]])],[B,10,P(CPS,4)],[B,11,P(CPS,4)],[B,12,P(CPS,4)],[B,13,P(CPS,5)],
 [C,1,P(CPS,10)],[C,2,P(CPS,8)],[C,3,P(CSP,7)],[C,4,P(CSP,5)],[C,5,P([['C',1],['S',10]])],[C,6,P([['C',1],['S',10]])],[C,7,P([['C',1],['P',10]])],[C,9,P([['C',1],['P',10]])],
 [D,1,P(CPS,6)],[D,2,P(CPS,6)],[D,3,P(CPS,6)],[D,4,P(CPS,6)],[D,5,P(CSP,6)],[D,6,P(CSP,6)],[D,7,P([['C',1],['S',5]])],[D,8,P([['C',1],['S',5]])],[D,9,P(CSP,5)],[D,10,P(CSP,6)],
 [E,1,P(CPS,8)],[E,2,P(CPS,8)],[E,3,P(CPS,8)]];

function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]}));}
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/index.html#dev'); await page.evaluate(() => localStorage.clear()); await page.reload();
  // editor: choose Complex, plan 1 clean, 4 presses, 5 squats x 2 rounds through the controls
  await page.selectOption('#move', 'complex'); await page.waitForTimeout(100);
  const ed = await page.evaluate(() => { cxPlan = { steps: [['C', 1]], rounds: 1 }; cxRenderEditor(); return $('cxEdit').style.display; });
  await page.click('#cxAdd'); await page.click('#cxAdd');
  await page.selectOption('[data-cxm="1"]', 'P'); await page.fill('[data-cxn="1"]', '4'); await page.dispatchEvent('[data-cxn="1"]', 'change');
  await page.fill('[data-cxn="2"]', '5'); await page.dispatchEvent('[data-cxn="2"]', 'change'); await page.fill('#cxRounds', '2'); await page.dispatchEvent('#cxRounds', 'change');
  const summ = await page.textContent('#cxSummary'); const saved = await page.evaluate(() => localStorage.getItem('kb_complex'));
  let checks = 0, fails = 0; const ck = (c, m) => { checks++; if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
  ck(ed === '' && /1 clean, 4 presses, 5 squats x 2 rounds: 2 cleans, 8 presses, 10 squats/.test(summ) && /"rounds":2/.test(saved), `editor builds and saves the plan: "${summ}"`);
  const ok = { C: 0, P: 0, S: 0 }, lok = { C: 0, P: 0, S: 0 }; let done = 0;
  for (const [f, s, plan] of JOBS) {
    const work = parse(f).filter(r => r.set === s && r.phase === 'work');
    const res = await page.evaluate(({ work, plan }) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; autoLive = { set: 0, hist: [], n: { swings: 0, cleans: 0, presses: 0, squats: 0 } };
      cxPlan = plan; $('move').value = 'complex'; setPhase('work'); render(); const mid = $('repsShort').textContent;
      for (let i = 0; i < work.length; i += 25) { work.slice(i, i + 25).forEach(r => raw.push({ ...r, phase: 'work', set: curSet })); updateAutoLive(); }
      const live = { ...autoLive.n }; render(); const liveNote = $('repsShort').textContent;
      setPhase('rest'); render();
      return { live, liveNote, final: autoCounts(curSet), card: $('repsInSet').textContent, note: $('repsShort').textContent, mid };
    }, { work, plan });
    const tr = { C: 0, P: 0, S: 0 }; plan.steps.forEach(([m, n]) => tr[m] += n * plan.rounds);
    const fin = { C: res.final.cleans, P: res.final.presses, S: res.final.squats }, lv = { C: res.live.cleans, P: res.live.presses, S: res.live.squats };
    const bad = Object.keys(tr).filter(k => fin[k] !== tr[k]).map(k => `${k} ${fin[k]}/${tr[k]}`);
    Object.keys(tr).forEach(k => { ok[k] += fin[k] === tr[k]; lok[k] += lv[k] === tr[k]; }); done += /plan done/.test(res.note);
    console.log(`${f.slice(-23, -4)} set ${s}: card "${res.card}" truth ${tr.C} / ${tr.P} / ${tr.S}  live ${lv.C}/${lv.P}/${lv.S}  "${res.note}" ${bad.length ? '<-- ' + bad.join(', ') : ''}`);
  }
  console.log(`\nFINAL exact (${JOBS.length} sets): cleans ${ok.C}, presses ${ok.P}, squats ${ok.S}; LIVE at Rest: cleans ${lok.C}, presses ${lok.P}, squats ${lok.S}; 'plan done' shown ${done}`);
  ck(ok.C === JOBS.length && ok.P >= JOBS.length - 1 && ok.S >= JOBS.length - 2, 'final counts match the plan (cleans all, presses and squats at most 1 / 2 sets off)');
  ck(errs.length === 0, 'no page errors ' + errs.join(' | '));
  console.log(`${checks - fails}/${checks} checks passed`);
  await b.close();
})();
