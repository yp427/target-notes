const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + (e.stack||'').split('\n').slice(0,3).join('|'))); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300);
  await page.evaluate(async () => { const w = ms => new Promise(r => setTimeout(r, ms));
    for (const k of ['tR','t3']) { A.result = null; A.startScreen(10, k); const t0 = Date.now(); while (!A.result && Date.now() - t0 < 60000) { const s = A.session; if (s && s.status === 'running' && s.prompt && !s.prompt.resolved && s.prompt.phase === 'tap') { const p = s.prompt; if (Math.random() < .15) s.tap(0, 0); p.targets.filter(t => t.deg === p.order[p.phaseIdx]).forEach(t => s.tap(t.s, t.f)); } await w(40); } }
  });
  await page.screenshot({ path: '/tmp/res_screen.png' });
  await page.evaluate(() => { A.result = null; A.tab = 'free'; A.render(); }); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/free_new.png', fullPage: true });
  await page.evaluate(() => { A.tab = 'log'; A.render(); }); await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/log_new.png', fullPage: true });
  await page.evaluate(() => { A.tab = 'practice'; A.pathTab = 'screen'; A.render(); document.querySelector('[data-act=open-step][data-k=t5]').click(); }); await page.waitForTimeout(300);
  await page.screenshot({ path: '/tmp/sheet_new.png' });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
