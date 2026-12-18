// Replays every capture through the PAGE in Auto-detect mode and compares swings / cleans / presses with the truth table
// (tools/tests/truth_all.json, written from tools/analysis/all_truth.py). Run from the repo root: node tools/tests/autotest.js
const { chromium } = require('playwright'); const fs = require('fs');
const TRUTH = JSON.parse(fs.readFileSync('tools/tests/truth_all.json', 'utf8'));   // [swings, presses, cleans] (squats 0)
// 15 Dec: squats in Auto. Racked squat sets (from squattest, back face) and the 15 Dec mixed press / squat files: [swings, presses, cleans, squats]
if (!process.env.NO_SQUATS) {
  const sq = fs.readFileSync('tools/tests/squattest.js', 'utf8'), C = {}; for (const m of sq.matchAll(/\b([A-G]) = '([^']+)'/g)) C[m[1]] = m[2];
  for (const m of sq.matchAll(/\[([A-G]), (\d+), (\d+), '([^']+)'\]/g)) { if (/front/.test(m[4])) continue; const f = C[m[1]];
    (TRUTH[f] = TRUTH[f] || {})[m[2]] = [0, /press/.test(m[4]) ? 5 : (/push press/.test(m[4]) ? 5 : 0), null, +m[3]]; }
  const A = 'kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-29-50.csv', B = 'kb_raw_ohp-12kg-test-with-squats_2026-12-15-14-57-51.csv', D = 'kb_raw_ohp-12kg-test-with-squats_2026-12-15-20-38-49.csv';
  [[A, 1, 10, 0], [A, 2, 10, 0], [A, 3, 6, 6], [A, 4, 6, 6], [A, 5, 6, 6], [A, 6, 6, 6], [A, 7, 5, 4], [A, 8, 5, 4], [A, 9, 5, 4], [A, 10, 2, 6],
   [B, 1, 1, 0], [B, 2, 1, 0], [B, 3, 2, 0], [B, 4, 10, 0], [B, 5, 10, 0], [B, 6, 0, 5], [B, 7, 0, 5], [B, 8, 5, 5], [B, 9, 5, 5],
   [D, 1, 15, 0], [D, 2, 10, 0], [D, 3, 0, 10], [D, 4, 0, 10], [D, 5, 6, 6], [D, 6, 6, 6], [D, 7, 10, 10], [D, 8, 10, 10]]
    .forEach(([f, st, pr, sqn]) => { (TRUTH[f] = TRUTH[f] || {})[st] = [0, pr, null, sqn]; });
  // 16 Dec 10:24, Auto clean, squat, press (blind for squats in Auto): [swings, presses, cleans, squats]; set 1 as the page showed it (James: correct)
  Object.assign(TRUTH['kb_raw_12kg-auto-test_2026-12-18-12-38-24.csv'] = {}, { 1: [0, 8, 8, 8], 2: [0, 8, 8, 8], 3: [0, 8, 8, 8] });   // 18 Dec 12:38, (C, P, S) x 8
  // 18 Dec 12:28, Auto clean / press / squat cycles both orders, both hands; sets 7 and 8: 1C then 5 squats with a pause at the bottom
  Object.assign(TRUTH['kb_raw_12kg-auto-test_2026-12-18-12-28-02.csv'] = {}, { 1: [0, 6, 6, 6], 2: [0, 6, 6, 6], 3: [0, 6, 6, 6], 4: [0, 6, 6, 6], 5: [0, 6, 6, 6], 6: [0, 6, 6, 6], 7: [0, 0, 1, 5], 8: [0, 0, 1, 5], 9: [0, 5, 5, 5], 10: [0, 6, 6, 6] });
  // 16 Dec 11:39, third file (blind for the v2 model; set 8 cable caught, left out)
  Object.assign(TRUTH['kb_raw_12kg-auto-test_2026-12-16-11-39-58.csv'] = {}, { 1: [0, 10, 10, 10], 2: [0, 8, 8, 8], 3: [0, 7, 7, 7], 4: [0, 5, 5, 5], 5: [0, 0, 1, 10], 6: [0, 0, 1, 10], 7: [0, 10, 1, 0], 9: [0, 10, 1, 0] });
  // 16 Dec 11:08, Auto clean / squat / press, second file (set 9: order not kept, left out)
  Object.assign(TRUTH['kb_raw_12kg-auto-test_2026-12-16-11-08-39.csv'] = {}, { 1: [0, 0, 1, 10], 2: [0, 0, 1, 10], 3: [0, 10, 1, 0], 4: [0, 10, 1, 0], 5: [0, 5, 5, 5], 6: [0, 5, 5, 5], 7: [0, 5, 10, 5], 8: [0, 5, 10, 5], 10: [0, 4, 4, 4], 11: [0, 4, 4, 4], 12: [0, 4, 4, 4], 13: [0, 5, 5, 5] });
  Object.assign(TRUTH['kb_raw_12kg-auto-test_2026-12-16-10-24-35.csv'] = {}, { 1: [0, 1, 1, 1], 2: [0, 4, 5, 4], 3: [0, 4, 5, 4], 4: [0, 5, 6, 5], 5: [0, 6, 6, 6], 6: [0, 5, 5, 5], 7: [0, 5, 5, 5], 8: [0, 5, 1, 5], 9: [0, 6, 1, 6] });
}
function parse(f) {
  const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
  return L.map(l => l.split(',')).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')],
    ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] }));
}
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + process.cwd() + '/index.html#dev'); await page.evaluate(() => localStorage.clear()); await page.reload();
  const K = ['swings', 'presses', 'cleans', 'squats']; const ok = { swings: 0, presses: 0, cleans: 0, squats: 0 }, tot = { swings: 0, presses: 0, cleans: 0, squats: 0 }, liveOk = { swings: 0, presses: 0, cleans: 0, squats: 0 };
  let ahead = 0, drops = 0;
  for (const [f, sets] of Object.entries(TRUTH)) {
    if (f.startsWith('kb_raw_2026-11-11-13-05-20')) continue;   // 28 Hz capture from before batching
    const rows = parse(f);
    for (const [s, tr] of Object.entries(sets)) {
      const work = rows.filter(r => r.set === +s && r.phase === 'work');
      const res = await page.evaluate(({ work }) => {
        reps = []; raw = []; phases = []; setMeta = {}; curSet = 0; phase = 'idle'; autoLive = { set: 0, hist: [], n: { swings: 0, cleans: 0, presses: 0, squats: 0 } };
        $('move').value = 'auto'; setPhase('work'); const seen = [];
        for (let i = 0; i < work.length; i += 25) { work.slice(i, i + 25).forEach(r => raw.push({ ...r, phase: 'work', set: curSet })); updateAutoLive(); seen.push({ ...autoLive.n }); }
        setPhase('rest'); render();
        return { seen, final: autoCounts(curSet), card: $('repsInSet').textContent, note: $('repsShort').textContent, short: autoShort(curSet) };
      }, { work });
      const truth = { swings: tr[0], presses: tr[1], cleans: tr[2], squats: tr[3] ?? 0 }; const bad = [];
      K.forEach(k => {
        if (truth[k] == null) return; tot[k]++;
        if (res.final[k] === truth[k]) ok[k]++; else bad.push(`${k} ${res.final[k]}/${truth[k]}`);
        const last = res.seen[res.seen.length - 1][k]; if (last === truth[k]) liveOk[k]++;
        if (Math.max(...res.seen.map(x => x[k])) > res.final[k]) ahead++;
        drops += res.seen.filter((x, i) => i && x[k] < res.seen[i - 1][k]).length;
      });
      console.log(`${f.slice(7, -4).padEnd(42)} set ${s}: card "${res.card}"  truth ${tr[0] ?? '?'} / ${tr[2] ?? '?'} / ${tr[1] ?? '?'} / ${tr[3] ?? 0}  short ${res.short} ${bad.length ? '<-- ' + bad.join(', ') : ''}`);
    }
  }
  console.log(`\nFINAL exact: swings ${ok.swings}/${tot.swings}, cleans ${ok.cleans}/${tot.cleans}, presses ${ok.presses}/${tot.presses}, squats ${ok.squats}/${tot.squats}`);
  console.log(`LIVE right when Rest pressed: swings ${liveOk.swings}/${tot.swings}, cleans ${liveOk.cleans}/${tot.cleans}, presses ${liveOk.presses}/${tot.presses}, squats ${liveOk.squats}/${tot.squats}; live ever above final in ${ahead} counts; live drops ${drops}; page errors: ${errs.length ? errs : 'none'}`);
  await b.close();
})();
