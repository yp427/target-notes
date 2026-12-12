// iOS silent switch: the app declares media playback (follows the volume buttons), play-and-record while the mic runs.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ permissions: ['microphone'] }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  // stand-in for Safari 17's navigator.audioSession that records every type set
  await page.addInitScript(() => { const log = []; window.__sess = log; let t = 'auto'; Object.defineProperty(navigator, 'audioSession', { value: { get type() { return t; }, set type(v) { t = v; log.push(v); } } }); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload();
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  await page.evaluate(() => { A.result = null; A.startScreen(10); });
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => navigator.audioSession.type === 'playback'), 'Screen session sets playback');
  await page.evaluate(async () => { await A.mic.start(); });
  ok(await page.evaluate(() => navigator.audioSession.type === 'play-and-record'), 'mic start sets play-and-record');
  await page.evaluate(() => A.mic.stop());
  ok(await page.evaluate(() => navigator.audioSession.type === 'playback'), 'mic stop returns to playback');
  console.log('log', await page.evaluate(() => __sess.join(',')));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close(); process.exit(fails || errs.length ? 1 : 0);
})();
