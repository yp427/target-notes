const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack||'').split('\n').slice(0,5).join('\n')));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(300);
  const R = {};
  // generic helper installed in page
  await page.evaluate(() => {
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    window.startFree = async (patch, secs, extra) => {
      Object.assign(A.free, patch);
      const cfg = A.freeCfg(); cfg.segments[0].sec = secs; Object.assign(cfg, extra || {});
      A.startSession(cfg);
      await wait(900);
    };
    window.inject = (midi) => A.session.onNote({ t: A.ctx.currentTime, midi, pc: ((midi % 12) + 12) % 12, cents: 0, rms: 0.1 });
    window.pcMidi = (pc, base) => { let m = (base || 60); while (((m % 12) + 12) % 12 !== pc) m++; return m; };
    window.waitDone = async (ms) => { const t0 = Date.now(); while (!A.result && Date.now() - t0 < ms) await wait(200); return !!A.result; };
    window.lastLog = (n) => CT.log.all().slice(-n);
  });
  // 1. name
  await page.evaluate(() => { A.settings.input = 'self'; });
  R.name = await page.evaluate(async () => {
    await startFree({ drill: 'name', unit: 'C', quality: 'major' }, 12);
    for (let i = 0; i < 4; i++) { const p = A.session.prompt; if (!p) { await wait(600); continue; } A.session.answer(i === 1 ? (p.tone.deg === 'R' ? '5' : 'R') : p.tone.deg); await wait(1500); }
    const recs = lastLog(4); A.session.cancel(false); A.endSession();
    return recs.map(r => [r.d, r.c, r.ms]);
  });
  // 2. build
  R.build = await page.evaluate(async () => {
    await startFree({ drill: 'build', unit: 'E', quality: 'minor' }, 20);
    const p = A.session.prompt; const n = p.targets.length;
    for (const t of p.targets) { A.session.tap(t.s, t.f); await wait(60); }
    await wait(300); const r = lastLog(1)[0]; A.session.cancel(false); A.endSession();
    return { n, rec: r && [r.d, r.c, r.n, r.e, r.q] };
  });
  // 3. call with mic mode (injected)
  await page.evaluate(() => { A.settings.input = 'mic'; });
  R.call = await page.evaluate(async () => {
    await startFree({ drill: 'call', unit: 'A', quality: 'mix', degs: ['R','3','5'] }, 20);
    const out = [];
    for (let i = 0; i < 4; i++) {
      await wait(250); const p = A.session.prompt; if (!p) { await wait(600); continue; }
      if (i === 1) { inject(pcMidi((p.targetPCs[0] + 1) % 12, 55)); await wait(100); }
      inject(pcMidi(p.targetPCs[0], 52)); await wait(1300);
    }
    const recs = lastLog(4).map(r => [r.d, r.g, r.c, r.ms, r.e, r.i]); const mic = A.session.inputMode; A.session.cancel(false); A.endSession();
    return { recs, mic };
  });
  // 4. 7th (opt-in) and Mixed position on a guitar drill
  R.seventh = await page.evaluate(async () => {
    await startFree({ drill: 'call', unit: 'ALL', quality: 'minor', degs: ['7'] }, 20);
    const out = [];
    for (let i = 0; i < 3; i++) {
      await wait(250); const p = A.session.prompt; if (!p) { await wait(600); continue; }
      out.push({ u: p.pl.unit, pc: p.targetPCs[0], want: (p.pl.key + 10) % 12, n: p.targets.length, label: CT.degLabel(p.deg, p.pl.q) });
      inject(pcMidi(p.targetPCs[0], 52)); await wait(1300);
    }
    const recs = lastLog(3).map(r => [r.d, r.g, r.c]); A.session.cancel(false); A.endSession(); return { out, recs };
  });
  // 5. sweep: strict octave, top note played once at the turn
  R.sweep = await page.evaluate(async () => {
    A.settings.strictOctave = true;
    await startFree({ drill: 'sweep', unit: 'D', quality: 'major', degs: ['3'] }, 20);
    await wait(250); const p = A.session.prompt; const up = p.expected.slice(), down = up.slice(0, -1).reverse();
    for (const m of up) { inject(m); await wait(180); }
    await wait(300); const mid = [A.session.view.text, A.session.prompt.dirIdx, A.session.view.dir];
    inject(up[up.length - 1]); await wait(180); // re-struck top note: not an error
    for (const m of down) { inject(m); await wait(180); }
    await wait(300); const recs = lastLog(2).map(r => [r.d, r.dir, r.c, r.n, r.e]); const fb = A.session.view.feedback && A.session.view.feedback.text;
    A.session.cancel(false); A.endSession(); A.settings.strictOctave = false; return { notes: up.length, mid, recs, fb };
  });
  // 6. sweep timeout: a stalled sweep ends as a miss after 14 s
  R.sweepTimeout = await page.evaluate(async () => {
    await startFree({ drill: 'sweep', unit: 'E', quality: 'major', degs: ['5'] }, 20);
    await wait(250); const p = A.session.prompt; inject(p.expected[0]);
    await wait(13000); const before = p.resolved; await wait(1600);
    const r = lastLog(1)[0]; const fb = A.session.view.feedback && A.session.view.feedback.text; A.session.cancel(false); A.endSession();
    return { before, after: p.resolved, rec: [r.d, r.c, r.ms], fb };
  });
  console.log(JSON.stringify(R, null, 1));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
