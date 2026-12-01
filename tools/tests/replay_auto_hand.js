// One capture through the page in Auto mode, set by set: live counts at the end of the set, final counts, and every labelled rep in
// time order with its hand (S swing, C clean, P press; * short). Run from the repo root: node tools/tests/replay_auto_hand.js <file> [set ...]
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
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; autoLive = { set: 0, hist: [], n: { swings: 0, cleans: 0, presses: 0 } };
      $('move').value = 'auto'; setPhase('work'); const t0 = work[0].t;
      for (let i = 0; i < work.length; i += 25) { work.slice(i, i + 25).forEach(q => raw.push({ ...q, phase: 'work', set: curSet })); updateAutoLive(); }
      const live = { ...autoLive.n }; setPhase('rest'); const A = setMeta[1].auto;
      const ev = [...A.swings.map(x => [x.t, 'S' + (x.short ? '*' : '')]), ...A.cleans.map(x => [x.t, 'C' + (x.hand || '?')]), ...A.presses.map(x => [x.t, 'P' + (x.hand || '?')])].sort((a, c) => a[0] - c[0]);
      return { live, n: [A.swings.length, A.cleans.length, A.presses.length], seq: ev.map(e => e[1]).join(' '), tl: ev.map(e => ((e[0] - t0) / 1000).toFixed(1) + e[1]).join(' ') };
    }, { work });
    console.log(`set ${s}: final ${r.n.join(' / ')} (swings / cleans / presses), live ${r.live.swings} / ${r.live.cleans} / ${r.live.presses}\n   ${r.seq}\n   ${r.tl}`);
  }
  console.log('page errors:', errs.length ? errs : 'none'); await b.close();
})();
