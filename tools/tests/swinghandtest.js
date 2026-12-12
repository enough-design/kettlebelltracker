// Swing hand (12 Dec): replays every labelled swing set whose hand and face were noted through the page, in Swings mode (real firmware
// rep packets from the harness + the raw stream, controlled clock, as shortflagtest) and in Auto (finalizeAuto on the set's raw data),
// and checks the hand read for every swing (R, L or 2H for two hands) and the face (front / back) read for every set.
// Mixed sets ('RL10': 10 right, 10 left, ... switching at the top of every 10th swing) accept either hand on the swing at a switch and the
// one after it. The face memory is reset to 'back' before every set, so each set has to find its own face.
// Pass: no swing read as the wrong hand (one allowed per mode: 12 Dec 12:22 set 2 swing 4), one-hand swings read as two-hand under 6%,
// two-hand swings read as two-hand 95% or more, every set's face right. Run from the repo root: node tools/tests/swinghandtest.js
const { chromium } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
execSync('g++ -std=c++17 -I tools/stubs -I firmware/kb_tracker tools/harness2.cpp -o /tmp/kb_harness2', { stdio: 'inherit' });
const LAT = 100;
// file, set, face (B back, F front), hands
const CASES = [
  ['kb_raw_12kg-swing-trace_2026-11-15-10-39-17.csv', 1, 'B', '2H'], ['kb_raw_12kg-swing-trace_2026-11-15-10-39-17.csv', 2, 'F', '2H'],
  ...[[1, 'F'], [2, 'B'], [3, 'B'], [4, 'F'], [5, 'B']].map(([s, f]) => ['kb_raw_12kg-swing-trace_2026-11-15-10-59-51.csv', s, f, '2H']),
  ['kb_raw_12kg-swing-halfvfullvbackvfront_2026-11-15-11-16-16.csv', 1, 'F', '2H'], ['kb_raw_12kg-swing-halfvfullvbackvfront_2026-11-15-11-16-16.csv', 4, 'B', '2H'],
  ['kb_raw_20kg-test_2026-12-04-11-30-05.csv', 1, 'F', '2H'], ['kb_raw_20kg-test_2026-12-04-11-30-05.csv', 2, 'F', '2H'],
  ['kb_raw_20kg-test_2026-12-04-11-30-05.csv', 3, 'B', '2H'], ['kb_raw_20kg-test_2026-12-04-11-30-05.csv', 4, 'B', '2H'],
  ...[[9, 'R'], [10, 'L'], [11, 'R'], [12, 'L']].map(([s, h]) => ['kb_raw_20kg-test_2026-12-04-11-30-05.csv', s, 'B', h]),
  ...[[1, '2H'], [2, 'R'], [3, 'L'], [5, 'R'], [6, 'L'], [7, 'R'], [8, 'L'], [9, 'RL10'], [10, 'RL10']].map(([s, h]) => ['kb_raw_2hs-and-single-hs_2026-12-11-16-48-50.csv', s, 'B', h]),
  ...[[1, 'R'], [2, 'L'], [3, 'R'], [4, 'L'], [5, 'RL10'], [6, 'RL10']].map(([s, h]) => ['kb_raw_2hs-and-single-hs_2026-12-12-11-50-39.csv', s, 'B', h]),
  ...[[1, '2H'], [2, 'R'], [3, 'L'], [4, 'RL10']].map(([s, h]) => ['kb_raw_2hs-and-single-hs_2026-12-12-11-59-31.csv', s, 'B', h]),
  ...[[1, '2H'], [2, 'R'], [3, 'L'], [4, 'R'], [5, 'L']].map(([s, h]) => ['kb_raw_2hs-and-single-hs_2026-12-12-12-22-25.csv', s, 'F', h]),
  ...[[1, '2H'], [2, 'R'], [3, 'L'], [4, '2H']].map(([s, h]) => ['kb_raw_2hs-and-single-hs_2026-12-12-12-53-03.csv', s, 'B', h]),   // first live test in the page: all right
];
// expected hand of swing i (1-based); null = either (a switch)
const want = (pat, i) => {
  if (pat !== 'RL10') return pat;
  if (i > 10 && (i % 10 === 0 || i % 10 === 1)) return null;
  if (i === 10) return null;
  return Math.floor((i - 1) / 10) % 2 === 0 ? 'R' : 'L';
};
function load(f) {
  const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
  let seg = 0, prev = null;
  return { header: h, rows: L.map(l => { const c = l.split(','); const ms = +c[ix('ms')]; if (prev != null && ms < prev - 1000) seg++; prev = ms;
    return { line: l, seg, t: +c[ix('t_epoch_ms')], ms, phase: c[ix('phase')], set: +c[ix('set')], ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] }; }) };
}
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/index.html#dev');
  const cache = {}, harness = {}, tot = { sw: { wrong: 0, one: 0, one2: 0, two: 0, two2: 0, face: 0, sets: 0 }, au: { wrong: 0, one: 0, one2: 0, two: 0, two2: 0, face: 0, sets: 0, count: 0 } };
  for (const [f, s, face, pat] of CASES) {
    const F = cache[f] || (cache[f] = load(f)); const work = F.rows.filter(r => r.set === s && r.phase === 'work'); const seg = work[0].seg;
    const key = f + '|' + seg;
    if (!harness[key]) {   // the firmware replay per Nano session (a restart starts its ms clock again)
      fs.writeFileSync('/tmp/kb_seg.csv', F.header + '\n' + F.rows.filter(r => r.seg === seg).map(r => r.line).join('\n') + '\n');
      execSync('/tmp/kb_harness2 dumprepsat /tmp/kb_seg.csv /tmp/kb_reps.csv', { stdio: 'ignore' });
      const segRows = F.rows.filter(r => r.seg === seg), byMs = new Map(segRows.map(r => [r.ms, r.t]));
      harness[key] = fs.readFileSync('/tmp/kb_reps.csv', 'utf8').trim().split('\n').map(l => l.split(',').map(Number)).map(r => ({ r, te: byMs.get(r[0]) })).filter(x => x.te != null);
    }
    const rp = harness[key].filter(x => x.te >= work[0].t && x.te <= work[work.length - 1].t);
    const res = await page.evaluate(({ work, rp, LAT }) => {
      const realNow = Date.now;
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; swingFaceMemo = -1; let clock = work[0].t; Date.now = () => clock;
      $('move').value = 'swing'; $('kg').value = '12'; setPhase('work');
      const ev = []; work.forEach(q => ev.push([q.t + LAT, 0, q])); rp.forEach(x => ev.push([x.te + LAT, 1, x.r])); ev.sort((a, c) => a[0] - c[0] || a[1] - c[1]);
      let n = 0;
      for (const [t, k, q] of ev) {
        clock = t;
        if (k === 0) raw.push({ t, ms: q.ms, phase: 'work', set: curSet, movement: 'swing', bell_kg: 12, ax: q.ax, ay: q.ay, az: q.az, gx: q.gx, gy: q.gy, gz: q.gz });
        else { n++; addRep({ devSet: q[1], devTotal: n, peak: q[4] / 1000, devInterval: q[5], gyroPk: q[6] / 10, sweep: q[7] / 10, gyroLaunch: q[8] / 10 }); }
      }
      const mine = reps.filter(r => r.counted && r.set === curSet);
      const sw = { hands: mine.map(swingRepHand), face: swingSetFace(curSet), label: handLabel(curSet) };
      // Auto on the same raw data
      reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; swingFaceMemo = -1; clock = work[0].t;
      $('move').value = 'auto'; setPhase('work');
      work.forEach(q => raw.push({ t: q.t, ms: q.ms, phase: 'work', set: curSet, ax: q.ax, ay: q.ay, az: q.az, gx: q.gx, gy: q.gy, gz: q.gz }));
      clock = work[work.length - 1].t + 1000; setPhase('rest');
      const au = { hands: setMeta[1].auto.swings.map(r => r.hand), face: swingFaceMemo, label: handLabel(1), cleans: setMeta[1].auto.cleans.length, presses: setMeta[1].auto.presses.length };
      Date.now = realNow;
      return { sw, au };
    }, { work, rp, LAT });
    const line = [];
    for (const [mode, r] of [['sw', res.sw], ['au', res.au]]) {
      const T = tot[mode], wf = face === 'F' ? 1 : -1; T.sets++;
      if (r.face === wf) T.face++;
      let wrong = 0, one2 = 0;
      r.hands.forEach((h, i) => { const w = want(pat, i + 1); if (w == null) return;
        if (w === '2H') { T.two++; if (h === '2H') T.two2++; } else { T.one++; if (h === '2H') { T.one2++; one2++; } else if (h !== w) { T.wrong++; wrong++; } } });
      const str = r.hands.map(h => h === '2H' ? '2' : h || '?').join('');
      line.push(`${mode === 'sw' ? 'Swings' : 'Auto'} ${str}${r.face === wf ? '' : ' FACE WRONG'}${wrong ? ' wrong ' + wrong : ''}${mode === 'au' && (r.cleans || r.presses) ? ` (+${r.cleans} cl ${r.presses} pr)` : ''} [${r.label}]`);
    }
    console.log(`${f.slice(7, 40).padEnd(33)} set ${String(s).padStart(2)} ${face} ${pat.padEnd(4)} | ${line.join(' | ')}`);
  }
  let fail = 0;
  for (const [mode, T] of Object.entries(tot)) {
    const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';
    const ok = T.wrong <= 1 && T.one2 / T.one < 0.06 && T.two2 / T.two >= 0.95 && T.face === T.sets;
    if (!ok) fail++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${mode === 'sw' ? 'Swings mode' : 'Auto       '}: one-hand swings ${T.one}, wrong hand ${T.wrong}, read as two-hand ${T.one2} (${pct(T.one2, T.one)}); two-hand swings ${T.two}, read two-hand ${T.two2} (${pct(T.two2, T.two)}); face right ${T.face}/${T.sets} sets`);
  }
  console.log('page errors:', errs.length ? errs : 'none');
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
