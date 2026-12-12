// Barometer stream (firmware v5, 12 Dec): a fake Nano over a fake Web Bluetooth. With v4 firmware (no pressure characteristic) the page
// connects and exports as before, with an empty pressure_pa column; with v5 it subscribes to the pressure packets, shows the live
// height vs the start of the set, and fills pressure_pa in the raw CSV. Run from the repo root: node tools/tests/barotest.js
const { chromium } = require('playwright'); const fs = require('fs');
const parseCsv = t => { const [h, ...L] = t.trim().split('\n'); const H = h.split(','); return { H, rows: L.map(l => Object.fromEntries(l.split(',').map((v, i) => [H[i], v]))) }; };
(async () => {
  const b = await chromium.launch(); let fail = 0, n = 0;
  const ck = (ok, msg) => { n++; if (!ok) { fail++; console.log('  FAIL: ' + msg); } else console.log('  ok   ' + msg); };
  for (const fw of ['v4', 'v5', 'v5-nosensor']) {
    console.log(`-- firmware ${fw}`);
    const ctx = await b.newContext({ acceptDownloads: true });
    await ctx.addInitScript(fw => {
      const mk = uuid => { const L = []; return { uuid, L, addEventListener: (e, f) => L.push(f), startNotifications: async () => { window.__notif = (window.__notif || []).concat(uuid); }, stopNotifications: async () => {},
        writeValue: async v => { window.__cmds = (window.__cmds || []).concat([...new Uint8Array(v.buffer || v)]); }, fire(dv) { L.forEach(f => f({ target: { value: dv } })); } }; };
      const C = {}; ['4b420002', '4b420003', '4b420004'].concat(fw !== 'v4' ? ['4b420005'] : []).forEach(k => C[k] = mk(k));
      window.__C = C;
      const svc = { getCharacteristic: async u => { const c = C[u.slice(0, 8)]; if (!c) throw new DOMException('No Characteristics matching UUID', 'NotFoundError'); return c; } };
      const dev = { name: 'KB-Tracker', addEventListener() {}, gatt: { connected: false, connect: async () => { dev.gatt.connected = true; return { getPrimaryService: async () => svc }; }, disconnect() { dev.gatt.connected = false; } } };
      Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async () => dev } });
    }, fw);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    const downloads = []; page.on('download', d => downloads.push(d));
    await page.goto('file://' + process.cwd() + '/index.html#dev'); await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.click('#btnConnect'); await page.waitForTimeout(200);
    ck(/Connected/.test(await page.textContent('#status')), `${fw}: connects (${await page.textContent('#status')})`);
    await page.waitForTimeout(1200);
    if (fw === 'v5-nosensor') {
      await page.click('#btnRaw'); await page.waitForTimeout(200);
      await page.evaluate(() => { const b = new Uint8Array([1, 0, 0, 0, 0, 0x00]); __C['4b420005'].fire(new DataView(b.buffer)); });
      const h = await page.textContent('#baroInfo');
      await page.evaluate(() => { const b = new Uint8Array([9, 0, 0, 0, 0, 0x00, 2, 0x10, 0x68]); __C['4b420005'].fire(new DataView(b.buffer)); });
      const h2 = await page.textContent('#baroInfo');
      ck(/0x10 compass, 0x68 motion sensor\. Only the motion chips answer: this looks like the plain Nano 33 BLE Rev2/.test(h2), `v5-nosensor: bus list shown and the plain board named: "${h2.slice(-160)}"`);
      ck(/cannot find the pressure sensor \(it answered 0x00, expected 0xB1\)/.test(h) && await page.evaluate(() => baro.length === 0), `v5-nosensor: the Nano's 'sensor missing' packet is shown: "${h.slice(0, 90)}"`);
      ck(errs.length === 0, `v5-nosensor: no page errors ${errs.join(' | ')}`);
      await ctx.close(); continue;
    }
    const hint = await page.textContent('#baroInfo');
    ck(fw === 'v5' ? /found \(firmware v5\)/.test(hint) && /firmware v5: barometer/.test(await page.textContent('#status')) : /offers no pressure channel/.test(hint), `${fw}: barometer status explained before the set: "${hint.slice(0, 70)}"`);
    await page.click('#btnStart'); await page.waitForTimeout(300);
    const notif = await page.evaluate(() => window.__notif || []);
    ck(fw === 'v5' ? notif.includes('4b420005') : !notif.includes('4b420005'), `${fw}: pressure notifications ${fw === 'v5' ? 'started' : 'not asked for'} (${notif.join(' ')})`);
    // 4 s of data: raw at 100 Hz (bell still, 1 g), pressure at 50 Hz: floor for 2 s, then 7.08 Pa lower (60 cm up)
    const r = await page.evaluate(async fw => {
      const t0 = 1000, base = 101325, out = {};
      for (let k = 0; k < 40; k++) {   // 40 raw packets of 10 samples
        const dv = new DataView(new ArrayBuffer(6 + 13 * 10)); dv.setUint32(0, t0 + k * 100, true); dv.setUint8(4, k); dv.setUint8(5, 10);
        for (let i = 0; i < 10; i++) { const o = 6 + i * 13; dv.setUint8(o, i * 10); dv.setInt16(o + 1, 0, true); dv.setInt16(o + 3, 0, true); dv.setInt16(o + 5, 1000, true); }
        __C['4b420003'].fire(dv);
        if (fw === 'v5' && k % 1 === 0) {   // 5 pressure samples per 100 ms
          const pv = new DataView(new ArrayBuffer(5 + 4 * 5)); pv.setUint32(0, t0 + k * 100, true); pv.setUint8(4, 5);
          for (let i = 0; i < 5; i++) { const ms = k * 100 + i * 20, pa = base - (ms >= 2000 ? 0.6 * 11.8 : 0), c = Math.round(pa * 40.96), o = 5 + i * 4;
            pv.setUint8(o, i * 20); pv.setUint8(o + 1, c & 255); pv.setUint8(o + 2, (c >> 8) & 255); pv.setUint8(o + 3, (c >> 16) & 255); }
          __C['4b420005'].fire(pv);
        }
        await new Promise(r => setTimeout(r, 100));
      }
      out.info = $('baroInfo').textContent; out.nb = baro.length;
      return out;
    }, fw);
    if (fw === 'v5') {
      const m = r.info.match(/height ([+-]\d+) cm vs the start of the set/);
      ck(r.nb === 200, `v5: 200 pressure readings kept (${r.nb})`);
      ck(/Air pressure 1013\.\d\d hPa/.test(r.info) && m && Math.abs(+m[1] - 60) <= 3, `v5: live readout shows the 60 cm lift: "${r.info}"`);
    } else ck(/offers no pressure channel/.test(r.info) && !/Air pressure/.test(r.info) && r.nb === 0, `v4: no pressure readout, the reason shown instead`);
    await page.click('#btnStop'); await page.waitForTimeout(200);
    const k = downloads.length; await page.click('#btnRawCsv'); for (let i = 0; i < 30 && downloads.length === k; i++) await page.waitForTimeout(100);
    const R = parseCsv(fs.readFileSync(await downloads[k].path(), 'utf8'));
    ck(R.H[R.H.length - 1] === 'pressure_pa' && R.H.indexOf('description') === R.H.length - 2, `${fw}: raw CSV has pressure_pa as the last column, earlier columns unmoved`);
    const P = R.rows.map(x => x.pressure_pa);
    if (fw === 'v5') {
      const early = P.slice(20, 150).map(Number), late = P.slice(250, 390).map(Number);
      ck(P.filter(v => v === '').length <= 2 && early.every(v => Math.abs(v - 101325) < 0.05) && late.every(v => Math.abs(v - (101325 - 7.08)) < 0.05),
        `v5: pressure_pa filled on every row (empty ${P.filter(v => v === '').length}) and steps by 7.08 Pa at the lift`);
    } else ck(P.every(v => v === ''), 'v4: pressure_pa empty on every row');
    page.once('dialog', d => d.accept()); await page.evaluate(() => resetAll()); await page.waitForTimeout(100);
    ck(await page.evaluate(() => baro.length === 0 && raw.length === 0), `${fw}: Reset clears the pressure readings with the raw data`);
    ck(!errs.length, `${fw}: no page errors ${errs.join('; ')}`);
    await ctx.close();
  }
  console.log(`\n${n - fail}/${n} checks passed`); await b.close(); process.exit(fail ? 1 : 0);
})();
