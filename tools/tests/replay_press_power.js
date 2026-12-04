// Press power per set, as the page computes it (pressMetrics: m g h90 / t_up, interior reps only, short reps left out).
// Run from the repo root: node tools/tests/replay_press_power.js <file in data/raw> [set ...]
const { chromium } = require('playwright'); const fs = require('fs');
const [f, ...only] = process.argv.slice(2);
const parse = l => { const o = []; let q = false, c = ''; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = parse(h); const ix = n => H.indexOf(n);
const rows = L.map(parse).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')], ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')], kg: +c[ix('bell_kg')], desc: c[ix('set_description')] }));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/index.html#dev');
  for (const s of [...new Set(rows.filter(r => r.phase === 'work').map(r => r.set))]) {
    if (only.length && !only.includes(String(s))) continue;
    const work = rows.filter(r => r.set === s && r.phase === 'work'), kg = work[0].kg;
    const r = await p.evaluate(({ work, kg }) => {
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; pressLive = { set: 0, hist: [], n: 0 }; $('move').value = 'press'; setPhase('work');
      for (let i = 0; i < work.length; i += 12) { work.slice(i, i + 12).forEach(q => raw.push({ ...q, phase: 'work', set: curSet })); updatePressLive(); }
      setPhase('rest');
      const P = (setMeta[1].press && setMeta[1].press.reps) || [];
      const m = P.map((x, i, a) => (i === 0 || i === a.length - 1 || x.short) ? null : pressMetrics(x, kg)).filter(Boolean);
      return { n: P.length, hands: P.map(x => x.hand || '?').join(''), P: m.map(x => x.P), T: m.map(x => x.T), h: m.map(x => x.E / (kg * 9.81)) };
    }, { work, kg });
    const st = a => { const n = a.length, m = a.reduce((x, y) => x + y, 0) / n, sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, n - 1)); return [m, sd]; };
    const [pm, ps] = st(r.P), [tm] = st(r.T), [hm] = st(r.h);
    console.log(JSON.stringify({ set: s, kg, desc: work[0].desc.trim(), reps: r.n, hands: r.hands, nP: r.P.length, W: +pm.toFixed(0), sdW: +ps.toFixed(0), cv: +(ps / pm * 100).toFixed(0), tUp: +tm.toFixed(2), h90cm: +(hm * 100).toFixed(0) }));
  }
  if (errs.length) console.log('page errors:', errs); await b.close();
})();
