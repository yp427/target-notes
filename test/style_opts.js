const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300);
  await page.click('[data-act="pick-path"][data-v="guitar"]'); await page.click('[data-act="tab"][data-v="free"]');
  await page.click('[data-act="free-set"][data-k="drill"][data-v="land"]'); await page.waitForTimeout(100);
  await page.locator('.so-sum').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/so-free.png' });
  await page.click('.so-sum'); await page.waitForTimeout(150);
  const r = {};
  r.def = await page.locator('.so-bpm').inputValue();
  await page.screenshot({ path: '/tmp/so-sheet-jazz.png' });
  // jazz tweaks
  await page.click('[data-act="so-set"][data-k="feel"][data-v="double"]');
  await page.click('[data-act="so-set"][data-k="cymbal"][data-v="hat24"]');
  await page.click('[data-act="so-set"][data-k="comp"][data-v="guitar"]');
  await page.click('[data-act="so-bpm-step"][data-v="1"]'); await page.click('[data-act="so-bpm-step"][data-v="1"]');
  r.jazzBpm = await page.locator('.so-bpm').inputValue();
  await page.screenshot({ path: '/tmp/so-sheet-jazz-changed.png' });
  // R&B tweaks then restore
  await page.click('[data-act="so-style"][data-v="rnb"]');
  await page.click('[data-act="so-tog"][data-k="drums"]');
  await page.click('[data-act="so-set"][data-k="feel"][data-v="half"]');
  await page.locator('.so-bpm').fill('70'); await page.locator('.so-bpm').press('Enter'); await page.waitForTimeout(50);
  await page.screenshot({ path: '/tmp/so-sheet-rnb-changed.png' });
  await page.click('[data-act="so-restore"]');
  r.rnbAfterRestore = await page.evaluate(() => CT.styleOpts('rnb'));
  r.jazzAfterRnbRestore = await page.evaluate(() => CT.styleOpts('jazz'));
  await page.click('[data-act="so-bpm-reset"]');
  r.rnbBpmAfterReset = await page.evaluate(() => CT.styleOpts('rnb').bpm);
  await page.click('[data-act="so-style"][data-v="jazz"]');
  await page.click('[data-act="so-play"]'); await page.waitForTimeout(600); r.demo = await page.evaluate(() => !!A.demo);
  await page.click('[data-act="close-sheet"]'); r.demoAfterClose = await page.evaluate(() => !!A.demo);
  r.cfgTempo = await page.evaluate(() => A.freeCfg().tempo);
  await page.screenshot({ path: '/tmp/so-free-after.png' });
  // persistence across reload
  await page.reload(); await page.waitForTimeout(300);
  r.persisted = await page.evaluate(() => CT.styleOpts('jazz'));
  // session gear
  await page.evaluate(() => { A.settings.input = 'self'; A.pathway='guitar'; A.tab='free'; A.free.drill='land'; A.render(); });
  await page.click('[data-act="free-start"]'); await page.waitForTimeout(1500);
  r.bandOpts = await page.evaluate(() => A.band.opts);
  await page.click('.gearbtn'); await page.waitForTimeout(150);
  r.paused = await page.evaluate(() => A.session.status);
  await page.screenshot({ path: '/tmp/so-sheet-session.png' });
  await page.click('[data-act="so-set"][data-k="feel"][data-v="four"]');
  await page.click('[data-act="close-sheet"]'); await page.click('[data-act="s-resume"]'); await page.waitForTimeout(1500);
  r.bandOptsAfter = await page.evaluate(() => A.band.opts.feel);
  r.liveTempo = await page.evaluate(() => A.session.land.tempo);
  console.log(JSON.stringify(r, null, 1)); console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
