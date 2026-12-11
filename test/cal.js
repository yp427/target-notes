const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/tmp/notes.wav','--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n'))); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => { A.ensureAudio(); A.pathway = 'guitar'; A.tab = 'settings'; A.render(); document.querySelector('[data-act=calibrate]').click(); });
  await page.waitForTimeout(300);
  const q = () => page.evaluate(() => ({ c1: document.querySelector('#cal1')?.textContent, n: document.querySelector('#calnote')?.textContent, c3: document.querySelector('#cal3')?.textContent, c4: document.querySelector('#cal4')?.textContent, gate: A.settings.gate, bleed: A.settings.bleedRms, off: A.settings.micOffsetMs }));
  await page.click('[data-act=cal-noise]'); await page.waitForTimeout(3500); console.log('noise', JSON.stringify(await q()));
  await page.click('[data-act=cal-note]'); await page.waitForTimeout(6000); console.log('note', JSON.stringify(await q()));
  await page.screenshot({ path: '/tmp/cal.png' });
  await page.waitForTimeout(6000);
  await page.click('[data-act=cal-bleed]'); await page.waitForTimeout(5500); console.log('bleed', JSON.stringify(await q()));
  await page.click('[data-act=cal-timing]'); await page.waitForTimeout(12500); console.log('timing', JSON.stringify(await q()));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
