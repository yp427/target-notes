// Timed, note-weighted scoring for Screen (tap) prompts.
// Full credit within max(1, n + offset) s, half up to 1 s later, nothing after; score = note points / notes asked for.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const SHOTS = process.env.SHOTS || '';
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(400);
  await page.evaluate(() => {
    window.w = ms => new Promise(r => setTimeout(r, ms));
    window.setOff = o => { A.settings.screenTime = o; CT.saveSettings(A.settings); };
    window.live = async () => { for (let i = 0; i < 200; i++) { const s = A.session; if (s && s.status === 'running' && s.prompt && !s.prompt.resolved) return s; await w(30); } return null; };
    // finish the current prompt as if `ms` had passed since it appeared; wrong = wrong taps first
    window.finishAt = async (ms, wrong) => {
      const s = await live(), p = s.prompt;
      for (let i = 0; i < (wrong || 0); i++) { const c = p.pl.tones.find(t => !p.targets.some(x => x.s === t.s && x.f === t.f)) || { s: 0, f: 30 }; s.tap(c.s, c.f + (c.f > 20 ? i : 0)); }
      p.t0 = performance.now() - ms;
      while (!p.resolved) { const need = p.kind === 'task' ? p.targets.filter(t => t.deg === p.order[p.phaseIdx]) : p.targets; for (const t of need) s.tap(t.s, t.f); }
      return { n: p.nNotes, allow: p.allowMs, fb: s.view.feedback && { tier: s.view.feedback.cr.tier, pts: s.view.feedback.cr.pts, text: s.view.feedback.text } };
    };
    window.endNow = async () => { for (let i = 0; i < 300 && !A.result; i++) await w(30); return A.result; };
  });

  // 1. allowance and credit rules
  const u = await page.evaluate(() => ({
    a2: CT.screenAllowMs(2, 1), a3: CT.screenAllowMs(3, 1), a4: CT.screenAllowMs(4, 1),
    m1n1: CT.screenAllowMs(1, -1), m1n2: CT.screenAllowMs(2, -1), z1: CT.screenAllowMs(1, 0), p4: CT.screenAllowMs(4, 4), bad: CT.screenAllowMs(3, 9),
    c: [3000, 3010, 4000, 4001, 9000].map(ms => CT.timeCredit(ms, 3000))
  }));
  ok(u.a2 === 3000 && u.a3 === 4000 && u.a4 === 5000, 'default allowance is n+1 s (2 notes 3 s, 3 notes 4 s, 4 notes 5 s)');
  ok(u.m1n1 === 1000 && u.m1n2 === 1000 && u.z1 === 1000, 'floor: allowance never below 1 s (n=1 at -1 gives 1 s)');
  ok(u.p4 === 8000 && u.bad === 4000, '+4 gives n+4 s; an unknown offset falls back to +1');
  ok(JSON.stringify(u.c) === JSON.stringify([1, 0.5, 0.5, 0, 0]), 'credit: on time 1, 0.01 to 1.0 s late 0.5, later 0: ' + JSON.stringify(u.c));

  // 2. in-session full, half and zero credit on "Find all roots"
  const r = await page.evaluate(async () => {
    setOff(1); A.result = null; A.startScreen(10, 'tR');
    const out = [];
    out.push(await finishAt(0)); await w(700);
    let s = await live(); const al = s.prompt.allowMs; out.push(await finishAt(al - 50)); await w(700);
    s = await live(); out.push(await finishAt(s.prompt.allowMs + 500)); await w(900);
    s = await live(); out.push(await finishAt(s.prompt.allowMs + 980)); await w(900);
    s = await live(); out.push(await finishAt(s.prompt.allowMs + 1100)); await w(900);
    s = await live(); out.push(await finishAt(0, 1)); await w(900);
    return out;
  });
  ok(r.every(x => x.allow === (x.n + 1) * 1000), 'prompt allowance = (roots + 1) s: ' + r.map(x => x.n + '>' + x.allow).join(' '));
  ok(r[0].fb.tier === 'full' && r[0].fb.pts === r[0].n, 'fast finish earns full points (' + r[0].fb.text + ')');
  ok(r[1].fb.tier === 'full' && r[1].fb.pts === r[1].n, 'finish just inside n+1 s earns full points (' + r[1].fb.text + ')');
  ok(r[2].fb.tier === 'half' && r[2].fb.pts === r[2].n / 2, '0.5 s late earns half (' + r[2].fb.text + ')');
  ok(r[3].fb.tier === 'half' && r[3].fb.pts === r[3].n / 2, '0.98 s late still earns half (' + r[3].fb.text + ')');
  ok(r[4].fb.tier === 'zero' && r[4].fb.pts === 0, '1.1 s late earns nothing (' + r[4].fb.text + ')');
  ok(r[5].fb.tier === 'full' && r[5].fb.pts === r[5].n - 1, 'a wrong tap costs one note point (' + r[5].fb.text + ')');
  if (SHOTS) {
    await page.evaluate(async () => { const s = await live(); s.prompt.t0 = performance.now() - s.prompt.allowMs * 0.45; });
    await page.waitForTimeout(120); await page.screenshot({ path: SHOTS + '/prompt-countdown.png' });
    await page.evaluate(async () => { const s = await live(); s.prompt.t0 = performance.now() - s.prompt.allowMs - 400; });
    await page.waitForTimeout(120); await page.screenshot({ path: SHOTS + '/prompt-half-second.png' });
    await page.evaluate(async () => { await finishAt(A.session.prompt.allowMs + 400); });
    await page.waitForTimeout(150); await page.screenshot({ path: SHOTS + '/feedback-half.png' });
    await page.evaluate(async () => { await w(900); await finishAt(0); });
    await page.waitForTimeout(150); await page.screenshot({ path: SHOTS + '/feedback-full.png' });
    await page.evaluate(async () => { await w(900); await finishAt(9000); });
    await page.waitForTimeout(150); await page.screenshot({ path: SHOTS + '/feedback-zero.png' });
  }
  await page.evaluate(() => { if (A.session) A.session.cancel(false); A.session = null; A.result = null; A.render(); });

  // 3. weighting: small prompts full, big prompts zero. Score is note points over notes, not prompts right over prompts.
  const wt = await page.evaluate(async () => {
    setOff(1); A.result = null; A.startScreen(12, 'tR');
    const ps = [];
    for (let i = 0; i < 12; i++) { const s = await live(); const n = s.prompt.nNotes; const x = await finishAt(n <= 2 ? 0 : 20000); ps.push([x.n, x.fb.pts]); if (i < 11) await w(700); }
    const R = await endNow(); const main = R.results[0];
    return { ps, acc: main.ev.acc, pts: main.ev.pts, tot: main.ev.tot, timed: main.ev.timed, credits: main.credits, pass: main.ev.pass };
  });
  const sumN = wt.ps.reduce((a, p) => a + p[0], 0), sumP = wt.ps.reduce((a, p) => a + p[1], 0), byPrompt = wt.ps.filter(p => p[1] > 0).length / wt.ps.length;
  ok(wt.timed && wt.tot === sumN && Math.abs(wt.pts - sumP) < 1e-9, 'session total is the sum of n across prompts (' + wt.pts + '/' + wt.tot + ')');
  ok(Math.abs(wt.acc - sumP / sumN) < 1e-9, 'score = points / notes = ' + (sumP / sumN).toFixed(3) + ' (prompt ratio would be ' + byPrompt.toFixed(3) + ')');
  ok(wt.ps.some(p => p[0] > 2) && wt.ps.some(p => p[0] <= 2) ? Math.abs(wt.acc - byPrompt) > 0.01 : true, 'mixed-size prompts weigh by note count');
  ok(wt.credits && wt.credits.full + wt.credits.half + wt.credits.zero === 12, 'results keep a full/half/zero tally ' + JSON.stringify(wt.credits));
  ok(wt.pass === (wt.acc >= 0.9), 'mastery bar runs on the weighted score');
  const ev2 = await page.evaluate(() => {
    const recs = [{ d: 'find', g: 'R', n: 2, e: 0, pts: 2, ms: 1000, k: 0, q: 'M', qn: 1 }, { d: 'find', g: 'R', n: 4, e: 0, pts: 0, ms: 9000, k: 2, q: 'M', qn: 2, to: 1 }];
    const ev = CT.evalSegment(CT.stepDef('tR'), recs, A.settings);
    return { acc: ev.acc, pts: ev.pts, tot: ev.tot };
  });
  ok(Math.abs(ev2.acc - 2 / 6) < 1e-9, 'a 2-note hit and a 4-note miss score 2/6, not 1/2');
  if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: SHOTS + '/results.png' }); }
  await page.evaluate(() => { A.result = null; A.render(); });

  // 4. timeout ends the prompt on its own, with the floor at offset -1
  const to = await page.evaluate(async () => {
    setOff(-1); A.result = null; A.startScreen(10, 'tR');
    const s = await live(), p = s.prompt, n = p.nNotes, al = p.allowMs, t = performance.now();
    while (!p.resolved && performance.now() - t < 9000) await w(25);
    const took = performance.now() - p.t0;
    const rec = CT.log.all().filter(r => r.s === s.id).slice(-1)[0];
    const fb = s.view.feedback; s.cancel(false); A.session = null;
    return { n, al, took, tier: fb && fb.cr && fb.cr.tier, rec };
  });
  ok(to.al === Math.max(1, to.n - 1) * 1000, 'offset -1 allowance = max(1, n-1) s: n=' + to.n + ' ' + to.al + ' ms');
  ok(to.tier === 'zero' && to.took >= to.al + 1000 && to.took < to.al + 1500, 'untouched prompt ends at allowance + 1 s with zero (' + Math.round(to.took) + ' ms)');
  ok(to.rec && to.rec.to === 1 && to.rec.pts === 0 && to.rec.n === to.n, 'timed-out prompt is logged as 0 of n');
  // name prompt (n = 1) through the session class directly, so the floor case runs without the Open screen UI
  const nm2 = await page.evaluate(async () => {
    setOff(-1);
    const env = { getSettings: () => A.settings, ctx: null, mic: null, onChange: () => {}, onDone: () => {} };
    const s = new CT.Session({ kind: 'free', title: 'Name', input: 'self', gated: false, segments: [{ unitId: 'C', stepKey: null, spec: { kind: 'name', mode: 'screen', degs: ['R', '3', '5'] }, sec: 36000, count: 8, role: 'main' }] }, env);
    await s.start(); for (let i = 0; i < 200 && !(s.prompt && !s.prompt.resolved); i++) await w(30); const p = s.prompt; const al = p.allowMs;
    p.t0 = performance.now() - 1500; s.answer(p.tone.deg);
    const fb = s.view.feedback.cr; s.cancel(false);
    return { al, n: p.nNotes, tier: fb.tier, pts: fb.pts };
  });
  ok(nm2.n === 1 && nm2.al === 1000, 'name prompt: n=1 at offset -1 floors to 1 s');
  ok(nm2.tier === 'half' && nm2.pts === 0.5, 'name prompt answered at 1.5 s earns half (' + nm2.pts + ')');

  // 5. setting: segmented buttons, revert arrow, export/import
  await page.evaluate(() => { setOff(1); A.result = null; A.session = null; A.pathway = 'screen'; A.tab = 'settings'; A.render(); });
  await page.waitForTimeout(200);
  const opts = await page.$$eval('[data-k="screenTime"]', b => b.map(x => x.textContent));
  ok(JSON.stringify(opts) === JSON.stringify(['−1', '0', '+1', '+2', '+3', '+4']), 'setting offers −1, 0, +1 … +4: ' + opts.join(' '));
  ok(await page.$eval('[data-k="screenTime"].on', b => b.dataset.v) === '1', 'default is +1');
  ok(!(await page.$('.shead[data-g="screen"] .revert')), 'no revert arrow at the default');
  const offs = [];
  for (const o of [-1, 0, 2, 3, 4]) {
    await page.click(`[data-k="screenTime"][data-v="${o}"]`); await page.waitForTimeout(80);
    const got = await page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('ct1.settings')).screenTime; A.tab = 'practice'; A.startScreen(10, 'tR'); const ss = await live(); const r = { s, n: ss.prompt.nNotes, al: ss.prompt.allowMs }; ss.cancel(false); A.session = null; A.tab = 'settings'; A.render(); return r; });
    offs.push(got); await page.waitForTimeout(80);
    ok(got.s === o && got.al === Math.max(1, got.n + o) * 1000, `offset ${o > 0 ? '+' : ''}${o}: saved and a ${got.n}-root prompt gets ${got.al} ms`);
  }
  ok(!!(await page.$('.shead[data-g="screen"] .revert')), 'revert arrow shows when changed');
  if (SHOTS) { const el = await page.$('.shead[data-g="screen"]'); await el.scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('#view').scrollBy(0, -20)); await page.waitForTimeout(100); await page.screenshot({ path: SHOTS + '/settings.png' }); }
  const ex = await page.evaluate(() => JSON.parse(CT.exportAll()).settings.screenTime);
  ok(ex === 4, 'export carries the offset');
  await page.click('.shead[data-g="screen"] .revert'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => A.settings.screenTime) === 1, 'revert sets it back to +1');
  const im = await page.evaluate(() => { const o = JSON.parse(CT.exportAll()); o.settings.screenTime = -1; CT.importAll(JSON.stringify(o)); return CT.settings().screenTime; });
  ok(im === -1, 'import restores the offset');

  // 6. old untimed history stays readable
  const old = await page.evaluate(() => {
    const recs = [{ d: 'find', g: 'R', n: 3, e: 1, ms: 4000, k: 0, q: 'M', qn: 1, t: Date.now() }];
    const ev = CT.evalSegment(CT.stepDef('tR'), recs, A.settings);
    return { acc: ev.acc, timed: !!ev.timed, stat: CT.accOf(recs) };
  });
  ok(old.acc === 0.75 && !old.timed && old.stat === 0.75, 'untimed records keep their old scoring (3 taps, 1 miss = 75%)');

  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await browser.close(); process.exit(fails || errs.length ? 1 : 0);
})();
