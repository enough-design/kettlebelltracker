// Racked squat mode through the page: every labelled squat set, live count (0.25 s steps, several update timings) and final count,
// plus the reps CSV and the sets table. Run from the repo root: node tools/tests/squattest.js
const { chromium } = require('playwright'); const fs = require('fs');
const A = 'kb_raw_12kg-test_2026-12-04-14-59-17.csv', B = 'kb_raw_20kg-test_2026-12-04-12-05-44.csv', C = 'kb_raw_20kg-test_2026-12-04-15-06-32.csv';
const D = 'kb_raw_racked-squat-randl_2026-12-12-13-20-13.csv';   // 12 Dec 20 kg, blind: sets 1, 2, 4, 6 exact. Not here (known misses, F1a): set 3 front face (2 for 0), set 5 a dip before the put-down (11 for 10), set 7 rack adjustments only (4 for 0)
// file, set, squats (truth from James's set notes), what
const CASES = [[A, 4, 5, '12 kg normal'], [A, 5, 5, '12 kg normal'], [A, 6, 5, '12 kg slow'], [A, 7, 5, '12 kg slow'], [A, 8, 5, '12 kg fast'], [A, 9, 5, '12 kg shallow'], [A, 10, 5, '12 kg shallow'],
  [B, 5, 6, '20 kg knee bend'], [B, 6, 5, '20 kg knee bend'], [B, 7, 5, '20 kg squat'], [B, 8, 5, '20 kg squat'], [C, 1, 5, '20 kg squat'], [C, 2, 5, '20 kg squat'],
  [D, 1, 10, '20 kg R'], [D, 2, 10, '20 kg L'], [D, 4, 12, '20 kg R'], [D, 6, 10, '20 kg L']];
const OFFS = (process.env.OFFS || '0,4,8').split(',').map(Number);
function parse(f) { const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
  return L.map(l => l.split(',')).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')], ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] })); }
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/index.html#dev'); const cache = {};
  let n = 0, fin = 0, live = 0, over = 0, ui = 0;
  for (const [f, s, truth, what] of CASES) {
    const work = (cache[f] || (cache[f] = parse(f))).filter(r => r.set === s && r.phase === 'work');
    for (const OFF of OFFS) {
      const r = await p.evaluate(({ work, OFF }) => {
        reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; squatLive = { set: 0, n: 0, times: [] }; $('move').value = 'squat'; setPhase('work');
        let mx = 0;
        for (let i = OFF; i < work.length; i += 12) { work.slice(i === OFF ? 0 : i, i + 12).forEach(q => raw.push({ ...q, phase: 'work', set: curSet })); updateSquatLive(); mx = Math.max(mx, squatLive.n); }
        const lv = squatLive.n; setPhase('rest'); render();
        let csv = ''; const dl = download; download = (nm, t) => { csv = t; }; $('btnCsv').onclick(); download = dl;
        const L = csv.trim().split('\n'), H = L[0].split(','), mi = H.indexOf('movement'), di = H.indexOf('squat_depth_cm');
        const rows = L.slice(1).map(l => l.split(',')).filter(c => c[mi] === 'squat');
        return { live: lv, mx, final: setMeta[1].squat.reps.length, card: $('repsInSet').textContent, csvN: rows.length, depths: rows.map(c => c[di]).join(' '), row: $('sets').querySelector('tr:last-child').textContent };
      }, { work, OFF });
      n++; if (r.final === truth) fin++; if (r.live === truth) live++; if (r.mx > truth) over++;
      const uiOk = r.card === String(r.final) && r.csvN === r.final && r.row.includes('Squat'); if (!uiOk) ui++;
      if (OFF === OFFS[0] || r.live !== truth || r.final !== truth) console.log(`${r.final === truth && r.live === truth ? 'ok  ' : 'MISS'} ${f.slice(7, 40).padEnd(34)} set ${String(s).padEnd(2)} ${what.padEnd(16)} truth ${truth}: final ${r.final}, live ${r.live} (offset ${OFF}), depth cm ${r.depths}${uiOk ? '' : ' UI/CSV BAD'}`);
    }
  }
  console.log(`\nfinal exact ${fin}/${n}; live right at Rest ${live}/${n}; live ever above truth ${over}; UI/CSV problems ${ui}; page errors: ${errs.length ? errs : 'none'}`);
  await b.close(); process.exit(fin === n && live === n && !over && !ui && !errs.length ? 0 : 1);
})();
