const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300);
  await page.click('[data-act="pick-path"][data-v="guitar"]'); await page.click('[data-act="tab"][data-v="free"]');
  await page.click('[data-act="free-set"][data-k="drill"][data-v="land"]'); await page.waitForTimeout(100);
  await page.click('.so-sum'); await page.waitForTimeout(100);
  const box = page.locator('[data-act="so-bpm-box"]'); const def = await box.inputValue();
  await box.fill('147'); await box.press('Enter'); await page.waitForTimeout(100);
  await page.screenshot({ path: '/tmp/free_bpm.png' });
  const r = { def, slider: await page.locator('[data-act="so-bpm"]').inputValue(), cfgTempo: await page.evaluate(() => A.freeCfg().tempo) };
  await page.click('[data-act="close-sheet"]');
  await page.evaluate(() => { A.settings.input = 'self'; }); await page.click('[data-act="free-start"]'); await page.waitForTimeout(800);
  r.liveTempo = await page.evaluate(() => A.session.land && A.session.land.tempo);
  await page.evaluate(() => A.session.pause()); await page.waitForTimeout(100); await page.click('[data-act="s-discard"]'); await page.waitForTimeout(200);
  r.afterDiscard = await page.evaluate(() => A.tab); r.title = await page.evaluate(() => document.querySelector('h1').textContent);
  // finish a free screen-free drill and press Done
  await page.evaluate(() => { A.free.drill = 'call'; A.free.count = 10; A.startSession(A.freeCfg()); });
  await page.waitForTimeout(1200);
  for (let i = 0; i < 12; i++) { await page.evaluate(() => { const s = A.session; if (s && s.prompt && !s.prompt.resolved) s.selfGrade(true); }); await page.waitForTimeout(1000); }
  r.result = await page.evaluate(() => !!A.result); await page.click('[data-act="res-done"]'); await page.waitForTimeout(100);
  r.afterDone = await page.evaluate(() => A.tab);
  console.log(JSON.stringify(r)); console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
