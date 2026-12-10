const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n')));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  const R = {};
  const tapAll = `window.tapAll = async (n, ms) => { const w = t => new Promise(r => setTimeout(r, t)); let c = 0; const t0 = Date.now(); while (c < n && Date.now() - t0 < (ms||30000)) { const s = A.session; if (s && s.status === 'running' && s.prompt && !s.prompt.resolved && s.prompt.phase === 'tap') { const before = s.segState[s.segIdx].n; for (const t of s.prompt.targets.slice()) s.tap(t.s, t.f); if (s.segState[s.segIdx].n > before) c++; } await w(100); } return c; };`;
  await page.evaluate(tapAll);
  // 20 prompt mode
  R.count = await page.evaluate(async () => {
    A.settings.input = 'self'; Object.assign(A.free, { drill: 'find', degs: ['3'], unit: 'C', quality: 'major', minutes: -20 });
    A.startSession(A.freeCfg());
    const t0 = Date.now(); let seen = [];
    while (!A.result && Date.now() - t0 < 90000) { const s = A.session; if (s && s.status === 'running' && s.prompt && !s.prompt.resolved) { for (const t of s.prompt.targets.slice()) s.tap(t.s, t.f); } await new Promise(r => setTimeout(r, 80)); const tt = document.querySelector('#timer'); if (tt && seen[seen.length-1] !== tt.textContent) seen.push(tt.textContent); }
    return { done: !!A.result, n: CT.log.all().length, timerSeq: seen.slice(0, 4).concat(seen.slice(-2)) };
  });
  // pause / resume
  R.pause = await page.evaluate(async () => {
    A.result = null; A.endSession && A.endSession();
    CT.log.replace([]); Object.assign(A.free, { minutes: 5 }); A.startSession(A.freeCfg());
    await tapAll(4); const s = A.session; const nBefore = s.segState[0].n, usedBefore = s.segState[0].usedMs;
    s.pause(); await new Promise(r => setTimeout(r, 1500));
    const usedPaused = s.segState[0].usedMs; const overlay = !!document.querySelector('.ov');
    await s.resume(); await new Promise(r => setTimeout(r, 1500));
    const c = await tapAll(2);
    return { nBefore, frozen: Math.abs(usedPaused - usedBefore) < 300, overlay, after: s.segState[0].n, resumedTaps: c, active: !!CT.activeStore.get() };
  });
  // pause then reload -> resume card -> restore
  await page.evaluate(() => { A.session.pause(); });
  await page.reload(); await page.waitForTimeout(500);
  R.card = await page.evaluate(() => ({ text: (document.body.innerText.match(/Session paused[^\n]*/) || [null])[0], btn: !!document.querySelector('[data-act=resume-active]') }));
  await page.evaluate(tapAll);
  R.restore = await page.evaluate(async () => {
    document.querySelector('[data-act=resume-active]').click();
    await new Promise(r => setTimeout(r, 300));
    const s = A.session; const before = s.segState[0].n; await s.resume(); await new Promise(r => setTimeout(r, 1500));
    const c = await tapAll(3); return { before, after: s.segState[0].n, taps: c, status: s.status };
  });
  // cancel with save
  R.save = await page.evaluate(async () => {
    const s = A.session; s.pause(); const logN = CT.log.all().length;
    document.querySelector('[data-act=s-save]').click(); await new Promise(r => setTimeout(r, 300));
    const ss = CT.sessionsStore.all(); return { logN, afterLog: CT.log.all().length, sessions: ss.length, status: ss[ss.length-1] && ss[ss.length-1].status, active: !!CT.activeStore.get() };
  });
  // discard
  R.discard = await page.evaluate(async () => {
    CT.log.replace([]); Object.assign(A.free, { minutes: 5 }); A.startSession(A.freeCfg()); await tapAll(3);
    const sid = A.session.id; A.session.pause(); const logN = CT.log.all().length;
    document.querySelector('[data-act=s-discard]').click(); await new Promise(r => setTimeout(r, 300));
    return { logN, afterLog: CT.log.all().length, hasSess: CT.sessionsStore.all().some(x => x.id === sid), active: !!CT.activeStore.get() };
  });
  // finish now, then redo and replay
  R.finish = await page.evaluate(async () => {
    CT.log.replace([]); Object.assign(A.free, { minutes: 5 }); A.startSession(A.freeCfg()); await tapAll(5);
    A.session.pause(); document.querySelector('[data-act=s-finish]').click(); await new Promise(r => setTimeout(r, 500));
    const got = !!A.result; const firstPrompts = CT.log.all().map(r => r.k + ':' + r.q).slice(0, 5);
    document.querySelector('[data-act=res-replay]') && document.querySelector('[data-act=res-replay]').click(); await new Promise(r => setTimeout(r, 400));
    const s = A.session; const replay = !!(s && s.segState[0].replay); const n = replay ? s.segState[0].prompts.length : null;
    const c = await tapAll(5); const log2 = CT.log.all().filter(r => r.s === s.id).map(r => r.k + ':' + r.q).slice(0, 5);
    return { got, firstPrompts, replay, n, c, log2 };
  });
  // calibration sheet
  R.cal = await page.evaluate(async () => {
    A.session && A.endSession(); A.result = null; A.render();
    const tab = [...document.querySelectorAll('[data-act]')].map(e => e.dataset.act).filter(a => /cal|tab|nav/.test(a));
    return { acts: [...new Set(tab)] };
  });
  console.log(JSON.stringify(R, null, 1));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
