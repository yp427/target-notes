const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/s_title.png' });
  await page.click('[data-act="pick-path"][data-v="screen"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/s_home.png' });
  await page.click('[data-act="tab"][data-v="free"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/s_free.png', fullPage: false });
  await page.click('[data-act="tab"][data-v="log"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/s_log.png' });
  await page.click('[data-act="tab"][data-v="settings"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/s_settings.png' });
  await page.click('[data-act="tab"][data-v="practice"]'); await page.waitForTimeout(200);
  // start packet
  await page.click('[data-act="change-path"]'); await page.waitForTimeout(200); await page.click('[data-act="pick-path"][data-v="guitar"]'); await page.waitForTimeout(200); await page.screenshot({ path: '/tmp/s_home_guitar.png' });
  await page.click('[data-act="change-path"]'); await page.waitForTimeout(200); await page.click('[data-act="pick-path"][data-v="screen"]'); await page.waitForTimeout(200);
  await page.click('[data-act="start-screen"]'); await page.waitForTimeout(1500);
  await page.screenshot({ path: '/tmp/s_sess1.png' });
  // solve prompts by tapping targets
  for (let i = 0; i < 3; i++) {
    const info = await page.evaluate(() => { const p = A.session.prompt; return p ? { n: p.targets.map(t => [t.s, t.f]), kind: p.kind } : null; });
    if (!info) { await page.waitForTimeout(800); continue; }
    if (i === 0) {
      // one wrong tap first
      await page.evaluate(() => { const p = A.session.prompt; const t = p.pl.tones.find(x => x.deg !== p.deg); A.session.tap(0, 1); });
      await page.waitForTimeout(150); await page.screenshot({ path: '/tmp/s_sess2.png' });
    }
    for (const [s, f] of info.n) { await page.evaluate(([s, f]) => A.session.tap(s, f), [s, f]); await page.waitForTimeout(120); }
    await page.waitForTimeout(150);
    if (i === 0) await page.screenshot({ path: '/tmp/s_sess3.png' });
    await page.waitForTimeout(1300);
  }
  const logn = await page.evaluate(() => CT.log.all().length);
  console.log('log entries', logn, JSON.stringify(await page.evaluate(() => CT.log.all().slice(-2))));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
