// User view, Plan (complex) workouts, 21 Dec: build a plan with the on-screen controls, run real complex captures through the in-set,
// Rest and Summary screens, and check the counts equal the diagnostic view's (autoCounts) and the plan. Run from the repo root:
//   node tools/tests/uvplantest.js [screenshot-folder]
const { chromium } = require('playwright'); const fs = require('fs');
const SHOTS = process.argv[2];
function rowsOf(f, set) {
  const [h, ...L] = fs.readFileSync('data/raw/' + f, 'utf8').trim().split('\n'); const H = h.split(','); const ix = n => H.indexOf(n);
  return L.map(l => l.split(',')).map(c => ({ t: +c[ix('t_epoch_ms')], ms: +c[ix('ms')], phase: c[ix('phase')], set: +c[ix('set')],
    ax: +c[ix('ax')], ay: +c[ix('ay')], az: +c[ix('az')], gx: +c[ix('gx')], gy: +c[ix('gy')], gz: +c[ix('gz')] })).filter(r => r.phase === 'work' && r.set === set);
}
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 1.5, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  let fail = 0, n = 0; const ck = (ok, msg) => { n++; if (!ok) { fail++; console.log('  FAIL: ' + msg); } else console.log('  ok   ' + msg); };
  const shot = async name => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
  const vis = sel => page.$eval(sel, e => !!(e.offsetWidth || e.offsetHeight));
  const txt = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
  const url = 'file://' + process.cwd() + '/index.html';
  const F = 'kb_raw_12kg-complex-test_2026-12-18-14-30-44.csv';   // plan 1 clean, 2 presses, 3 squats x 2 rounds; sets 2-5 (R L R L): counts 2 / 4 / 6
  const replay = rows => page.evaluate(rows => {
    const shift = (raw.length ? raw[raw.length - 1].t + 500 : Date.now()) - rows[0].t;
    for (let i = 0; i < rows.length; i += 5) { rows.slice(i, i + 5).forEach(r => raw.push({ ...r, t: r.t + shift, phase: 'work', set: curSet })); if (i % 25 === 0) { updateAutoLive(); __uv.afterTick(); render(); } }
    for (let k = 0; k < 4; k++) { updateAutoLive(); __uv.afterTick(); render(); }
    return { live: { ...autoLive.n }, round: $('uCxRound').innerText, next: $('uCxNext').innerText, tiles: $('uCxTiles').innerText.replace(/\s+/g, ' '), planned: $('uCxStrip').children.length, filled: $('uCxStrip').querySelectorAll('span:not(.pl)').length };
  }, rows);

  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.evaluate(() => $('btnSim').onclick()); await page.waitForTimeout(500);
  await page.click('#uStart');
  ck(await vis('#uMv [data-mv="complex"]') && !(await vis('#uPlan')), 'the Plan tile is on the Next set screen; the plan card is hidden for other movements');
  await page.click('#uMv [data-mv="complex"]'); await page.click('#uKg [data-kg="12"]');
  ck(await vis('#uPlan') && /1 clean, 1 press, 1 squat x 5 rounds/i.test(await txt('#uPlanSum')), 'choosing Plan shows the plan (default): ' + await txt('#uPlanSum'));
  ck(!(await vis('#uPlanSteps')), 'the editor starts closed');
  await shot('p1setup');
  // edit with the on-screen controls: step 2 + 1 (2 presses), step 3 + 2 (3 squats), rounds 5 -> 2
  await page.click('#uPlanEdit'); ck(await vis('#uPlanSteps'), 'Edit opens the step editor');
  await page.click('[data-pp="1"]'); await page.click('[data-pp="2"]'); await page.click('[data-pp="2"]');
  for (let i = 0; i < 3; i++) await page.click('#uRdM');
  await shot('p2edit');
  ck(/1 clean, 2 presses, 3 squats x 2 rounds/i.test(await txt('#uPlanSum')) && /2 cleans, 4 presses, 6 squats in all/i.test(await txt('#uPlanTot')), 'the steppers build the plan: ' + await txt('#uPlanSum') + ' · ' + await txt('#uPlanTot'));
  await page.selectOption('[data-psel="2"]', 'G'); ck(/3 goblet squats/i.test(await txt('#uPlanSum')), 'a step\'s movement can be changed (goblet squats)');
  await page.selectOption('[data-psel="2"]', 'S'); await page.click('#uPlanAdd'); ck(/1 squat/.test(await txt('#uPlanSteps').catch(() => '')) || (await page.$$('#uPlanSteps .uprow')).length === 4, 'Add step adds a row');
  await page.click('[data-pdel="3"]');
  ck((await page.$$('#uPlanSteps .uprow')).length === 3, 'a step can be removed');
  const diagPlan = await page.evaluate(() => $('cxSummary').textContent);
  ck(/1 clean, 2 presses, 3 squats x 2 rounds/.test(diagPlan), 'the diagnostic view sees the same plan: ' + diagPlan);
  await page.click('#uPlanEdit');

  // ---- set 1: replay a real set
  const truth = { 2: [2, 4, 6], 3: [2, 4, 6], 4: [2, 4, 5], 5: [2, 4, 6] };
  await page.click('#uGo');
  ck(await vis('#uCx') && !(await vis('#uSingle')) && !(await vis('#uAuto')), 'the set screen shows the plan block instead of the single count');
  ck(/^SET 01 . PLAN . 12 KG/.test(await txt('#uSetLabel')), 'set label: ' + await txt('#uSetLabel'));
  const r1 = await replay(rowsOf(F, 2));
  ck(r1.planned === 12 && r1.filled === r1.live.cleans + r1.live.presses + r1.live.squats, `plan strip: ${r1.planned} planned reps, ${r1.filled} filled = the live counts`);
  ck([r1.live.cleans, r1.live.presses, r1.live.squats].join() === truth[2].join(), `set 1 live counts ${r1.live.cleans} / ${r1.live.presses} / ${r1.live.squats} = truth 2 / 4 / 6 (${r1.round} · ${r1.next})`);
  ck(/CLEANS 02\/2 PRESSES 04\/4 SQUATS 06\/6/.test(r1.tiles.toUpperCase().replace(/\s+/g, ' ')) || /02\/2.*04\/4.*06\/6/.test(r1.tiles), 'tiles read count / planned: ' + r1.tiles);
  await shot('p3set');
  await page.click('#uRest');
  const rest = await page.evaluate(() => ({ hud: $('uDoneHud').innerText.replace(/\s+/g, ' '), note: $('uDoneShort').innerText, fix: $('uFixOpen').style.display, strip: $('uDoneStrip').children.length, sub: $('uDoneSub').innerText }));
  ck(/CLEANS 2 \/ 2/.test(rest.hud) && /PRESSES 4 \/ 4/.test(rest.hud) && /SQUATS 6 \/ 6/.test(rest.hud) && /KG 144/.test(rest.hud), 'Rest shows counts against the plan: ' + rest.hud);
  ck(/plan done/i.test(rest.note) && rest.fix === 'none' && rest.strip === 12, `Rest note "${rest.note}", no Fix button, ${rest.strip} reps in the strip`);
  await shot('p4rest');
  // ---- set 2 same plan, then stop after one round (the plan has 2 rounds)
  await page.click('#uRestGo'); const r2 = await replay(rowsOf(F, 3));
  ck([r2.live.cleans, r2.live.presses, r2.live.squats].join() === truth[3].join(), `set 2 live counts ${r2.live.cleans} / ${r2.live.presses} / ${r2.live.squats}`);
  await page.click('#uRest');
  await page.click('#uRestEnd');
  const sum = await page.evaluate(() => ({ cards: [...$('uSumCards').children].map(c => c.innerText.replace(/\s+/g, ' ')), rows: [...$('uSumTable').querySelectorAll('tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ')), foot: $('uSumFoot').innerText, kg: $('uSumKg').innerText }));
  ck(sum.cards.length === 3 && /CLEANS 4/.test(sum.cards[0]) && /PRESS 8/.test(sum.cards[1]) && /SQUATS 12/.test(sum.cards[2]), 'summary cards add the two sets: ' + sum.cards.map(c => c.slice(0, 14)).join(' | '));
  ck(sum.rows.length === 6 && sum.rows.every(r => /·P/.test(r)) && /counted against your plan/i.test(sum.foot), 'summary table: one row per movement per set, marked ·P: ' + sum.rows[0]);
  ck(+sum.kg === 12 * 24, 'total kg = 24 reps x 12 kg = ' + sum.kg);
  await shot('p5summary');
  await page.click('#uDone');
  // ---- recent plans and persistence
  await page.evaluate(() => { cxPlan = { steps: [['C', 5], ['S', 5]], rounds: 3 }; cxSave(); });
  await page.click('#uStart'); await page.click('#uMv [data-mv="complex"]');
  const recent = await page.evaluate(() => ({ chips: [...$('uPlanChips').children].map(c => c.innerText), vis: $('uPlanRecent').style.display }));
  ck(recent.chips.length === 1 && /1 clean, 2 presses, 3 squats x 2 rounds/i.test(recent.chips[0]), 'the plan that was run is kept as a recent plan: ' + recent.chips.join(' | '));
  await page.click('#uPlanChips button'); ck(/1 clean, 2 presses, 3 squats x 2 rounds/i.test(await txt('#uPlanSum')), 'tapping a recent plan loads it');
  // ---- Pulse look
  await page.click('#uCancel'); await page.click('#uStyle [data-st="fit"]'); await page.click('#uStart'); await page.click('#uMv [data-mv="complex"]'); await page.click('#uPlanEdit');
  await shot('p6pulse');
  console.log(`\n${n - fail}/${n} checks passed; page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  await b.close(); process.exit(fail || errs.length ? 1 : 0);
})();
