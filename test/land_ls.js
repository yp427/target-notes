const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => { A.settings.input = 'self'; Object.assign(A.free, { drill: 'land', rung: 4, plan: 'announced', unit: 'CA', quality: 'major', minutes: 5 }); A.startSession(A.freeCfg()); });
  await page.waitForTimeout(9000); await page.screenshot({ path: '/tmp/ls1.png' });
  await page.evaluate(() => { A.endSession(); Object.assign(A.free, { drill: 'find', degs: ['3'], minutes: 5 }); A.startSession(A.freeCfg()); });
  await page.waitForTimeout(1500); await page.screenshot({ path: '/tmp/ls2.png' });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
