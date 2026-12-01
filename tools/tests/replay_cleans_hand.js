// One capture through the page in Cleans mode, set by set: live count (5-sample packets), final count, and the hand read for each clean.
// Run from the repo root: node tools/tests/replay_cleans_hand.js <file in data/raw>
const { chromium } = require('playwright'); const fs = require('fs');
const f = process.argv[2];
const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
const rows = L.map(l => l.split(',')).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')], ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] }));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/index.html#dev');
  for (const s of [...new Set(rows.filter(r => r.phase === 'work').map(r => r.set))]) {
    const work = rows.filter(r => r.set === s && r.phase === 'work');
    const r = await p.evaluate(({ work }) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; $('move').value = 'clean'; setPhase('work');
      const t0 = work[0].t, inc = [];
      for (let i = 0; i < work.length; i += 5) { work.slice(i, i + 5).forEach(q => raw.push({ ...q, phase: 'work', set: curSet })); const n0 = cleanFast.n; updateCleanFast(); if (cleanFast.n > n0) inc.push(((raw[raw.length - 1].t - t0) / 1000).toFixed(1)); }
      const live = cleanFast.n; setPhase('rest');
      const m = setMeta[1], C = (m.auto && m.auto.cleans) || [];
      return { live, final: C.length, hands: C.map(c => c.hand || '?').join(''), times: C.map(c => ((c.t - t0) / 1000).toFixed(1)).join(' '), label: m.handDetected || m.handLabel || '', inc: inc.join(' ') };
    }, { work });
    console.log(`set ${s}: live ${r.live}, final ${r.final}, hands ${r.hands}${r.label ? ' (label ' + r.label + ')' : ''}\n   final at ${r.times}\n   live at  ${r.inc}`);
  }
  console.log('page errors:', errs.length ? errs : 'none'); await b.close();
})();
