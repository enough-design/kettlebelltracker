// One capture through the page in Press mode, set by set: live count (0.25 s steps), final count and the hand read for each press.
// Run from the repo root: node tools/tests/replay_press_hand.js <file in data/raw> [set ...]
const { chromium } = require('playwright'); const fs = require('fs');
const [f, ...only] = process.argv.slice(2);
const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
const rows = L.map(l => l.split(',')).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')], ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] }));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/index.html#dev');
  for (const s of [...new Set(rows.filter(r => r.phase === 'work').map(r => r.set))]) {
    if (only.length && !only.includes(String(s))) continue;
    const work = rows.filter(r => r.set === s && r.phase === 'work');
    const r = await p.evaluate(({ work }) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; pressLive = { set: 0, hist: [], n: 0 }; $('move').value = 'press'; setPhase('work');
      const t0 = work[0].t, inc = [];
      for (let i = 0; i < work.length; i += 12) { work.slice(i, i + 12).forEach(q => raw.push({ ...q, phase: 'work', set: curSet })); const n0 = pressLive.n; updatePressLive(); if (pressLive.n > n0) inc.push(((raw[raw.length - 1].t - t0) / 1000).toFixed(1)); }
      const live = pressLive.n; setPhase('rest');
      const P = (setMeta[1].press && setMeta[1].press.reps) || [];
      return { live, final: P.length, hands: P.map(x => x.hand || '?').join(''), times: P.map(x => ((x.t - t0) / 1000).toFixed(1)).join(' '), inc: inc.join(' ') };
    }, { work });
    console.log(`set ${s}: live ${r.live}, final ${r.final}, hands ${r.hands}\n   final at ${r.times}\n   live at  ${r.inc}`);
  }
  console.log('page errors:', errs.length ? errs : 'none'); await b.close();
})();
