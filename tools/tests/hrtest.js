// Heart-rate strap (12 Dec): optional second Bluetooth connection to a standard Heart Rate strap (Polar H10).
// A fake strap stands in for the H10 (navigator.bluetooth is replaced before the page loads; the Nano side uses the page's simulator).
// Checks: the parser (8- and 16-bit bpm, energy field skipped, RR in 1/1024 s, skin contact); the page works and exports unchanged
// without a strap (HR columns empty, no HR file); Connect HR / reading / drop and automatic reconnect / Disconnect, with one reading
// stored per notification after a reconnect; the set figures (avg, peak, end, 60 s drop, blank drop when the next set starts within
// 60 s, no-contact readings ignored) and both CSVs on a scripted session; the user view (Home card, BPM in the set HUD only with a
// strap, rest HR card, summary column, Export downloads the reps and HR files). Run from the repo root:
//   node tools/tests/hrtest.js
const { chromium } = require('playwright'); const fs = require('fs');
const parseCsv = t => { const [h, ...L] = t.trim().split('\n'); const H = h.split(','); return { H, rows: L.map(l => { const c = l.split(','); return Object.fromEntries(H.map((k, i) => [k, c[i]])); }) }; };

(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => {
    class FakeDev extends EventTarget {
      constructor() {
        super(); const dev = this; this.name = 'Polar H10 FAKE'; this.connects = 0; this.failConnect = false;
        this.chr = new EventTarget(); this.chr.startNotifications = async () => dev.chr;   // the same characteristic object on every connection, as Chrome does
        this.gatt = { connected: false,
          async connect() { if (dev.failConnect) throw new Error('out of range'); this.connected = true; dev.connects++;
            return { getPrimaryService: async u => { if (u !== 'heart_rate') throw new Error('no service'); return { getCharacteristic: async c => { if (c !== 'heart_rate_measurement') throw new Error('no chr'); return dev.chr; } }; } }; },
          disconnect() { if (!this.connected) return; this.connected = false; dev.dispatchEvent(new Event('gattserverdisconnected')); } };
      }
      send(bytes) { if (!this.gatt.connected) return; this.chr.value = new DataView(new Uint8Array(bytes).buffer); this.chr.dispatchEvent(new Event('characteristicvaluechanged')); }
      drop() { this.gatt.connected = false; this.dispatchEvent(new Event('gattserverdisconnected')); }
    }
    window.__fakeDev = new FakeDev();
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async o => {
      if (!JSON.stringify(o).includes('heart_rate')) throw new DOMException('No Nano in this test', 'NotFoundError'); return window.__fakeDev; } } });
  });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const downloads = []; page.on('download', d => downloads.push(d));
  const grab = async (n, fn) => { const k = downloads.length; await fn(); for (let i = 0; i < 40 && downloads.length < k + n; i++) await page.waitForTimeout(100);
    return Promise.all(downloads.slice(k).map(async d => ({ name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') }))); };
  let fail = 0, n = 0; const ck = (ok, msg) => { n++; if (!ok) { fail++; console.log('  FAIL: ' + msg); } else console.log('  ok   ' + msg); };
  const url = 'file://' + process.cwd() + '/index.html';
  const HRCOLS = ['hr_at_rep', 'set_hr_avg', 'set_hr_peak', 'set_hr_end', 'rest_hr_drop60'];

  // ---- parser
  await page.goto(url + '#dev'); await page.evaluate(() => localStorage.clear()); await page.reload();
  const P = await page.evaluate(() => [[0x00, 72], [0x16, 130, 0x00, 0x04, 0x20, 0x03], [0x19, 0x2C, 0x01, 0x10, 0x00, 0x00, 0x04], [0x04, 0], [0x10, 90]]
    .map(a => __hr.parseHR(new DataView(new Uint8Array(a).buffer))));
  ck(P[0].bpm === 72 && P[0].rr.length === 0 && P[0].contact === null, '8-bit bpm, no RR, contact not reported');
  ck(P[1].bpm === 130 && P[1].contact === 1 && P[1].rr.join() === '1000,781', 'RR in 1/1024 s converted to ms, skin contact read: ' + P[1].rr);
  ck(P[2].bpm === 300 && P[2].rr.join() === '1000', '16-bit bpm, energy field skipped');
  ck(P[3].contact === 0, 'no skin contact read');
  ck(P[4].bpm === 90 && P[4].rr.length === 0, 'RR flag with no RR bytes gives no intervals');

  // ---- no strap: page and exports unchanged
  ck(/Not connected \(optional\)/.test(await page.textContent('#hrStatus')), 'status says HR is optional and not connected');
  await page.evaluate(() => $('btnSim').onclick()); await page.click('#btnStart'); await page.waitForTimeout(4000); await page.click('#btnStop');
  let [rc] = await grab(1, () => page.click('#btnCsv')); let R = parseCsv(rc.text);
  { const d = R.H.indexOf('description');   // 12 Dec: press_twist_deg was appended after the HR columns
    ck(HRCOLS.every((c, i) => R.H[d + 1 + i] === c) && R.H[d + 6] === 'press_twist_deg' && d + 7 === R.H.length, 'reps CSV: HR columns after description, then press_twist_deg; earlier columns unmoved'); }
  ck(R.rows.length > 0 && R.rows.every(r => HRCOLS.every(c => r[c] === '')), 'without a strap the HR columns are empty (' + R.rows.length + ' rows)');
  const none = await grab(1, () => page.click('#btnHrCsv'));
  ck(none.length === 0 && /No heart-rate data/.test(await page.textContent('#status')), 'Export HR CSV with no strap downloads nothing and says why');

  // ---- connect, readings, drop and reconnect, disconnect
  await page.click('#btnHr'); await page.waitForTimeout(100);
  ck(await page.evaluate(() => __hr.state === 'on' && $('btnHr').textContent === 'Disconnect HR'), 'Connect HR connects the strap');
  ck(/Polar H10 FAKE · Connected, waiting/.test(await page.textContent('#hrStatus')), 'connected but no reading yet: asks for the strap to be worn');
  await page.evaluate(() => __fakeDev.send([0x16, 88, 0x00, 0x03]));
  ck((await page.textContent('#hrStatus')).endsWith('88 bpm') && (await page.textContent('#hrBpm')) === '88', 'a reading shows as bpm');
  await page.evaluate(() => __fakeDev.send([0x14, 0]));
  ck(/No skin contact/.test(await page.textContent('#hrStatus')) && (await page.textContent('#hrBpm')) === '88', 'no-contact reading flagged and not shown as the HR');
  await page.evaluate(() => __fakeDev.drop()); await page.waitForTimeout(50);
  ck(/reconnecting/.test(await page.textContent('#hrStatus')), 'a dropped strap shows reconnecting');
  await page.waitForTimeout(3400);
  ck(await page.evaluate(() => __hr.state === 'on' && __fakeDev.connects === 2), 'reconnected automatically');
  const before = await page.evaluate(() => __hr.hr.length); await page.evaluate(() => __fakeDev.send([0x00, 91]));
  ck(await page.evaluate(() => __hr.hr.length) === before + 1, 'after a reconnect one notification stores one reading');
  await page.evaluate(() => { __fakeDev.failConnect = true; __fakeDev.drop(); }); await page.waitForTimeout(6800);
  ck(await page.evaluate(() => __hr.state === 'lost' && __fakeDev.connects === 2), 'keeps trying while the strap is out of range');
  await page.evaluate(() => { __fakeDev.failConnect = false; }); await page.waitForTimeout(3400);
  ck(await page.evaluate(() => __hr.state === 'on' && __fakeDev.connects === 3), 'comes back when the strap is in range again');
  await page.click('#btnHr'); await page.waitForTimeout(3500);
  ck(await page.evaluate(() => __hr.state === 'off' && __fakeDev.connects === 3 && $('btnHr').textContent === 'Connect HR'), 'Disconnect HR stops it and does not reconnect');

  // ---- set figures and CSVs on a scripted session (one reading a second, page clock)
  const S = await page.evaluate(() => {
    const T = Date.now() - 3600e3, s1e = T + 30000, s2 = T + 120000, s2e = T + 150000;
    phases = [{ phase: 'work', set: 1, t0: T, t1: s1e }, { phase: 'rest', set: 1, t0: s1e, t1: s2 }, { phase: 'work', set: 2, t0: s2, t1: s2e }, { phase: 'rest', set: 2, t0: s2e, t1: T + 170000 }, { phase: 'work', set: 3, t0: T + 200000, t1: T + 230000 }];
    setMeta = { 1: { movement: 'swing', kg: 16, trueReps: null }, 2: { movement: 'press', kg: 12, trueReps: null }, 3: { movement: 'swing', kg: 16, trueReps: null } };
    curSet = 3; phase = 'idle'; hr = [];
    const bpmAt = t => t < T ? 95 : t <= s1e ? 100 + 2 * (t - T) / 1000 : t < s2 ? Math.max(110, 160 - 0.5 * (t - s1e) / 1000) : t <= s2e ? 120 + (t - s2) / 1000 : Math.max(100, 150 - (t - s2e) / 1000);
    for (let t = T - 10000; t <= T + 240000; t += 1000) {
      const v = Math.round(bpmAt(t)), rrv = Math.round(60000 / v * 1.024);
      __hr.onHR(new DataView(Uint8Array.of(0x16, v, rrv & 255, rrv >> 8).buffer), t);
      if (t === T + 15000) __hr.onHR(new DataView(Uint8Array.of(0x14, 220).buffer), t + 500);   // strap slipped: no contact, must be ignored
    }
    reps = [{ t: T + 10000, phase: 'work', set: 1, repInSet: 1, counted: true, devSet: 1, devTotal: 1, peak: 2.5, interval: 0, gyroPk: 290, sweep: 80, gyroLaunch: 200 },
            { t: T + 20400, phase: 'work', set: 1, repInSet: 2, counted: true, devSet: 1, devTotal: 2, peak: 2.6, interval: 1600, gyroPk: 290, sweep: 80, gyroLaunch: 200 }];
    const a = __hr.hrSet(1), b2 = __hr.hrSet(2), c3 = __hr.hrSet(3); render();
    return { a, b2, c3, n: __hr.hr.length, T, tbl: $('sets').innerText };
  });
  ck(S.a.avg === 130 && S.a.peak === 160 && S.a.end === 160, `set 1: avg ${S.a.avg}, peak ${S.a.peak} (no-contact 220 ignored), end ${S.a.end}`);
  ck(S.a.drop60 === 30, 'set 1: HR fell 30 bpm in the 60 s after the set (160 to 130): ' + S.a.drop60);
  ck(S.b2.drop60 === null && S.b2.peak === 150, 'set 2: next set started 50 s later, so no 60 s drop');
  ck(S.c3 && S.c3.drop60 === null, 'set 3: readings stop 10 s after it, so no 60 s drop');
  ck(/130 \/ 160/.test(S.tbl), 'diagnostic Sets table shows HR avg / peak');
  [rc] = await grab(1, () => page.click('#btnCsv')); R = parseCsv(rc.text);
  const r1 = R.rows.filter(r => r.set === '1'), r2 = R.rows.find(r => r.set === '2' && r.hr_at_rep !== undefined);
  ck(r1.length === 2 && r1[0].hr_at_rep === '120' && r1[1].hr_at_rep === '140', 'hr_at_rep is the reading at the rep (120, 140): ' + r1.map(r => r.hr_at_rep));
  ck(r1.every(r => r.set_hr_avg === '130' && r.set_hr_peak === '160' && r.set_hr_end === '160' && r.rest_hr_drop60 === '30'), 'set columns repeated on each rep row of the set');
  let [hc] = await grab(1, () => page.click('#btnHrCsv')); const HC = parseCsv(hc.text);
  ck(/^kb_hr_/.test(hc.name) && HC.H.join() === 't_epoch_ms,time,bpm,rr_ms,contact,phase,set,movement,bell_kg,session_name,description,baseline', 'HR CSV file and columns: ' + hc.name);
  ck(HC.rows.length === S.n && +HC.rows[10].t_epoch_ms === S.T && HC.rows[10].bpm === '100', 'one row per reading, on the page clock');
  ck(HC.rows[10].rr_ms === String(Math.round(Math.round(600 * 1.024) * 1000 / 1024)) && HC.rows.some(r => r.contact === '0' && r.bpm === '220'), 'RR in ms and the no-contact reading kept with contact 0');
  // ---- baseline (12 Dec): readings labelled 'baseline' with a number, strap check at the end
  const dv = (bpm, rr) => { const a = [rr.length ? 0x16 : 0x06, bpm]; rr.forEach(x => { const v = Math.round(x * 1.024); a.push(v & 255, v >> 8); }); return a; };
  ck(await page.evaluate(() => $('btnHrBase').disabled), 'Baseline HR is off without a connected strap');
  await page.click('#btnHr'); await page.waitForTimeout(300);
  const BL = await page.evaluate(async ({ good, poor }) => {
    const send = (rows, t0) => rows.forEach((b, i) => { const v = new DataView(new Uint8Array(b).buffer); __hr.onHR(v, t0 + i * 1000); });
    const out = {}; out.enabled = !$('btnHrBase').disabled;
    __hr.hrBaseStart(); out.label = $('btnHrBase').textContent; const t0 = Date.now();
    send(good, t0); __hr.hrBaseStop(); out.good = __hr.base; out.txt1 = $('hrBaseTxt').textContent;
    __hr.hrBaseStart(); send(poor, t0 + 30000); __hr.hrBaseStop(); out.poor = __hr.base; out.txt2 = $('hrBaseTxt').textContent;
    out.rows = __hr.hr.filter(h => h.phase === 'baseline').map(h => h.base);
    __hr.hrBaseStart(); setPhase('work'); out.stopsOnSet = __hr.base && __hr.base.n === 3; out.workDisabled = $('btnHrBase').disabled; setPhase('rest');
    out.q = __hr.hrQuality([]);
    return out;
  }, { good: Array.from({ length: 20 }, (_, i) => dv(58 + i % 5, [60000 / (58 + i % 5)])),            // 58-62 bpm, one clean beat a second
       poor: Array.from({ length: 20 }, (_, i) => dv(100, i % 3 === 0 ? [] : i % 3 === 1 ? [600] : [2600])) });   // beats missing and impossible gaps
  ck(BL.enabled && /Stop baseline \(2:00\)/.test(BL.label), 'Baseline HR: enabled with a strap outside a set; button turns into a 2 min countdown: ' + BL.label);
  ck(BL.good && BL.good.q.verdict === 'good' && BL.good.q.avg === 60 && /Baseline 1: 60 bpm \(58-62\) over 19 s · strap good$/.test(BL.txt1), 'clean readings: strap good: ' + BL.txt1);
  ck(BL.poor && BL.poor.q.verdict === 'poor' && /Baseline 2: 100 bpm .* strap poor \(\d+% of beats missing, \d+% beat gaps off/.test(BL.txt2), 'missed beats and odd gaps: strap poor: ' + BL.txt2);
  ck(BL.rows.length === 40 && BL.rows.filter(n => n === 1).length === 20 && BL.rows.filter(n => n === 2).length === 20, 'baseline readings labelled with their baseline number');
  ck(BL.stopsOnSet && BL.workDisabled && BL.q === null, 'starting a set ends a running baseline; button off during a set; under 10 readings gives no verdict');
  await page.click('#btnHr'); await page.waitForTimeout(100);   // disconnect again
  [hc] = await grab(1, () => page.click('#btnHrCsv')); const HB = parseCsv(hc.text).rows.filter(r => r.phase === 'baseline');
  ck(HB.length >= 40 && HB.every(r => r.set === '' && /^[123]$/.test(r.baseline)), 'HR CSV: baseline rows have phase baseline, no set, and the baseline number');
  await page.evaluate(() => { const d = $('sets'); d.innerHTML = ''; });
  page.once('dialog', d => d.accept()); await page.evaluate(() => resetAll());
  ck(await page.evaluate(() => __hr.hr.length === 0 && JSON.parse(localStorage.getItem('kb_hr')).length === 0), 'Reset clears the HR readings');

  // ---- user view
  await page.goto(url); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kbu_view', '"user"'); }); await page.goto(url);
  await page.evaluate(() => $('btnSim').onclick()); await page.waitForTimeout(300);
  ck((await page.textContent('#uHrTxt')) === 'Not connected' && (await page.textContent('#uHrConn')) === 'Connect', 'Home: heart rate card, not connected');
  await page.click('#uStart'); await page.click('#uMv [data-mv="swing"]'); await page.click('#uKg [data-kg="16"]'); await page.click('#uGo'); await page.waitForTimeout(3500);
  ck(!(await page.evaluate(() => !!$('uSetBpm'))) && !(await page.isVisible('#uRestHr')), 'without a strap: no BPM in the set HUD');
  await page.click('#uRest'); ck(!(await page.isVisible('#uRestHr')), 'without a strap: no rest HR card');
  await page.click('#uRestEnd'); await page.click('#uDone');
  await page.click('#uHrConn'); await page.waitForTimeout(100);
  await page.evaluate(() => { window.__beat = setInterval(() => __fakeDev.send([0x16, 100 + (phase === 'work' ? 40 : 0), 0x00, 0x03]), 300); });
  await page.waitForTimeout(1500);   // the Home card repaints about once a second
  ck((await page.textContent('#uHrTxt')) === '100 BPM' && (await page.textContent('#uHrSub')) === 'Polar H10 FAKE' && (await page.textContent('#uHrConn')) === 'Disconnect', 'Home: strap connected and showing bpm');
  await page.click('#uStart'); await page.click('#uGo'); await page.waitForTimeout(4000);
  ck(await page.evaluate(() => $('uSetBpm') && $('uSetBpm').textContent === '140' && getComputedStyle($('uSetHud')).gridTemplateColumns.split(' ').length === 4), 'set HUD has a fourth cell with the live bpm');
  await page.click('#uRest'); await page.waitForTimeout(1200);
  const rh = await page.evaluate(() => $('uRestHr').innerText.replace(/\s+/g, ' '));
  ck(/♥ NOW 100 SET PEAK 140 DROP IN 60 S −40/.test(rh), 'rest card: HR now, set peak, live drop so far: ' + rh);
  await page.click('#uRestEnd');
  ck(/♥ AVG\/PK/.test(await page.textContent('#uSumTable')) && /140\/140/.test(await page.textContent('#uSumTable')), 'summary table has an HR column');
  const ex = await grab(2, () => page.click('#uExport'));
  ck(ex.length === 2 && ex.some(d => /^kb_reps_/.test(d.name)) && ex.some(d => /^kb_hr_/.test(d.name)), 'Export downloads the reps CSV and the HR CSV: ' + ex.map(d => d.name));
  const rr = parseCsv(ex.find(d => /^kb_reps_/.test(d.name)).text).rows.filter(r => r.set === '2' && r.counted === '1');
  ck(rr.length > 1 && rr.slice(1).every(r => r.hr_at_rep === '140') && rr.every(r => r.set_hr_peak === '140'), 'reps CSV from the user view carries the HR (first rep comes before the first in-set reading): ' + rr.map(r => r.hr_at_rep + '/' + r.set_hr_peak).join(' '));
  await page.evaluate(() => clearInterval(window.__beat));

  console.log(`\n${n - fail}/${n} checks passed; page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
