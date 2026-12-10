const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms));
    Object.assign(A.free, { drill: 'find', task: 'tR3', unit: 'ALL', quality: 'major', minutes: -10 }); A.startSession(A.freeCfg());
    await w(4500); const s = A.session, p = s.prompt; const out = {};
    const th = p.targets.find(t => t.deg === '3'); s.tap(th.s, th.f); out.wrongAfterEarly3 = p.wrong; out.foundAfterEarly3 = p.found.size; out.text1 = s.view.text;
    p.targets.filter(t => t.deg === 'R').forEach(t => s.tap(t.s, t.f)); out.text2 = s.view.text; out.phaseIdx = p.phaseIdx;
    await w(300); window.__shot = 1; 
    p.targets.filter(t => t.deg === '3').forEach(t => s.tap(t.s, t.f)); await w(200);
    out.recs = CT.log.all().map(r => [r.g, r.c, r.e, r.n].join(','));
    out.resolved = p.resolved; out.rootsOnBoard = !!document.querySelector('svg circle[stroke="#f6b73c"]');
    return out;
  });
  console.log(JSON.stringify(r));
  await page.evaluate(() => { A.endSession(); Object.assign(A.free, { task: 'tR35', minutes: -10 }); A.startSession(A.freeCfg()); });
  await page.waitForTimeout(4500);
  await page.evaluate(() => { const s = A.session, p = s.prompt; p.targets.filter(t => t.deg === 'R').forEach(t => s.tap(t.s, t.f)); const th = p.targets.find(t => t.deg === '5'); s.tap(th.s, th.f); });
  await page.waitForTimeout(500); await page.screenshot({ path: '/tmp/screen_pair.png' });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
