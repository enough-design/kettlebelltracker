// Auto sets (18 Dec): every recorded raw file replayed through the page's live detector (autoSetFeed), 25 samples at a time.
// Truth = James's Start / Rest presses. A truth set is 'found' when exactly one auto set overlaps it; 'split' when more than one;
// 'missed' when none. An auto set that overlaps no truth set is 'extra'. Known non-sets: 4 Dec 11:30 sets 7-8 (hard put-downs, no swings).
const { chromium } = require('playwright'); const fs = require('fs');
const NOT_SETS = { 'kb_raw_20kg-test_2026-12-04-11-30-05.csv': [7, 8], 'kb_raw_12kg-auto-test_2026-11-15-12-13-23.csv': [8], 'kb_raw_12kg-swings_2026-11-13-15-47-38.csv': [3], 'kb_raw_12kg-complex-test_2026-12-18-14-30-44.csv': [1] };   // 14:30 set 1: Start pressed with the bell on the floor (0.2 s), not a set   // bell banged on the floor, no reps
const VAR = process.env.AS ? JSON.parse(process.env.AS) : null;
function parse(f){const [h,...L]=fs.readFileSync('data/raw/'+f,'utf8').trim().split('\n');const H=h.split(',');const ix=n=>H.indexOf(n);return L.map(l=>l.split(',')).map(c=>({t:+c[ix('t_epoch_ms')],ms:+c[ix('ms')],phase:c[ix('phase')],set:+c[ix('set')],ax:+c[ix('ax')],ay:+c[ix('ay')],az:+c[ix('az')],gx:+c[ix('gx')],gy:+c[ix('gy')],gz:+c[ix('gz')]})).filter(r=>!isNaN(r.ax));}
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext()).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/index.html#dev'); await page.evaluate(() => localStorage.clear()); await page.reload();
  const files = fs.readdirSync('data/raw').filter(f => f.startsWith('kb_raw') && f.endsWith('.csv')).sort();
  const tot = { sets: 0, found: 0, split: 0, missed: 0, extra: 0, endLag: [] };
  for (const f of files) {
    const R = parse(f); if (!R.length) continue;
    const skip = NOT_SETS[f] || [];
    const W = []; R.forEach(r => { if (r.phase !== 'work' || skip.includes(r.set)) return; const w = W.find(x => x.s === r.set); if (w) w.b = r.t; else W.push({ s: r.set, a: r.t, b: r.t }); });
    if (!W.length) continue;
    const S = await page.evaluate(([rows, VAR]) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'rest'; $('move').value = 'auto';
      if (VAR) Object.assign(AS, VAR); autoSetOn = true; autoSet = { still: null, onset: null, floorSeen: true, startedAt: 0, lifted: false };
      for (let i = 0; i < rows.length; i += 25) { const c = rows.slice(i, i + 25); c.forEach(r => { raw.push({ t: r.t, ms: r.ms, phase, set: curSet, ax: r.ax, ay: r.ay, az: r.az, gx: r.gx, gy: r.gy, gz: r.gz }); autoSetFeed(raw[raw.length - 1]); }); }
      if (phase === 'work') setPhase('rest');
      const out = []; raw.forEach(r => { if (r.phase !== 'work') return; const o = out.find(x => x.s === r.set); if (o) o.b = r.t; else out.push({ s: r.set, a: r.t, b: r.t }); });
      return out;
    }, [R, VAR]);
    const ov = (x, y) => Math.min(x.b, y.b) - Math.max(x.a, y.a) > 0;
    const lines = [];
    W.forEach(w => { const n = S.filter(s => ov(s, w)); tot.sets++; if (n.length === 1) { tot.found++; tot.endLag.push((w.b - n[0].b) / 1000); } else if (n.length) { tot.split++; lines.push(`split set ${w.s} into ${n.length}`); } else { tot.missed++; lines.push(`missed set ${w.s}`); } });
    S.forEach(s => { if (!W.some(w => ov(s, w))) { tot.extra++; lines.push(`extra at ${((s.a - R[0].t) / 1000).toFixed(1)} s, ${((s.b - s.a) / 1000).toFixed(1)} s long`); } });
    const merged = S.filter(s => W.filter(w => ov(s, w)).length > 1); merged.forEach(s => lines.push(`one auto set covers ${W.filter(w => ov(s, w)).map(w => w.s).join('+')}`));
    console.log(`${f.replace('kb_raw_', '')}: ${W.length} sets, ${S.length} auto` + (lines.length ? ' · ' + lines.join('; ') : ''));
  }
  // 18 Dec 14:30 as James did it: Auto sets ticked, Start pressed with the bell on the floor 4.7 s in, then complex 1C 2P 3S x 2 per set
  // (R, L, R, L). The Start must not end at once; then 4 sets (cleans 2, presses 4 each); no set 0 row in the sets table.
  { const f = 'kb_raw_12kg-complex-test_2026-12-18-14-30-44.csv', R = parse(f);
    const r = await page.evaluate((rows) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; $('move').value = 'complex'; cxPlan = { steps: [['C', 1], ['P', 2], ['S', 3]], rounds: 2 };
      autoSetOn = true; autoSet = { still: null, onset: null, floorSeen: true, startedAt: 0, lifted: false }; setPhase('rest');
      let pressed = false;
      for (let i = 0; i < rows.length; i += 25) { rows.slice(i, i + 25).forEach(r => {
        if (!pressed && r.t - rows[0].t >= 4700) { pressed = true; $('btnStart').onclick(); }
        raw.push({ t: r.t, ms: r.ms, phase, set: curSet, ax: r.ax, ay: r.ay, az: r.az, gx: r.gx, gy: r.gy, gz: r.gz }); autoSetFeed(raw[raw.length - 1]); }); }
      if (phase === 'work') setPhase('rest');
      render(); const rowsTxt = [...$('sets').querySelectorAll('tr')].map(tr => tr.textContent.trim().slice(0, 12));
      const out = []; for (let s = 1; s <= curSet; s++) { const w = raw.filter(q => q.set === s && q.phase === 'work'); out.push({ s, a: (w[0].t - rows[0].t) / 1000, b: (w[w.length - 1].t - rows[0].t) / 1000, c: autoCounts(s) }); }
      return { out, rowsTxt };
    }, R);
    const okSets = r.out.length === 4 && r.out[0].a < 5 && r.out[0].b > 45 && r.out.every(x => x.c && x.c.cleans === 2 && x.c.presses === 4);   // squats: set 3 (L) counts 5 of 6, see complextest
    console.log(`\n14:30 with Start pressed: ${r.out.map(x => `set ${x.s} ${x.a.toFixed(1)}-${x.b.toFixed(1)} s ${x.c ? x.c.cleans + '/' + x.c.presses + '/' + x.c.squats : '-'}`).join('; ')}`);
    console.log((okSets ? 'ok   ' : 'FAIL ') + 'Start not ended at once; 4 sets, cleans and presses right in each; ' + (r.rowsTxt.some(t => /^0\b/.test(t)) ? 'FAIL set 0 row shown' : 'no set 0 row'));
  }
  tot.endLag.sort((a, b) => a - b);
  console.log(`\nTOTAL sets ${tot.sets}: found once ${tot.found}, split ${tot.split}, missed ${tot.missed}, extra ${tot.extra}; set end before Rest press: median ${tot.endLag[tot.endLag.length >> 1].toFixed(2)} s`);
  if (errs.length) console.log('PAGE ERRORS', errs);
  await b.close();
})();
