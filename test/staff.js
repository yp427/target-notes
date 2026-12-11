const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + (e.stack||'').split('\n').slice(0,3).join('|'))); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); A.pathway = 'guitar'; A.settings.input = 'self'; Object.assign(A.free, { drill: 'land', rung: 4, plan: 'announced', unit: 'C', quality: 'major', count: 20 }); const c = A.freeCfg(); c.tempo = 120; A.startSession(c); });
  const out = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(i === 0 ? 1500 : 2300);
    await page.screenshot({ path: `/tmp/staff_${i}.png` });
    out.push(await page.evaluate(() => { const s = A.session, sn = s.landSnapshot(); const labs = Array.from(document.querySelectorAll('#strip text')).map(t => t.textContent); const tr = document.querySelector('#strip').style.transform; return { loopIdx: sn.loopIdx, haveNext: !!s.land.nextLoop, labs: labs.join(' '), tr, cur: sn.cur && sn.cur.loopIdx + ':' + sn.cur.barInLoop }; }));
  }
  console.log(JSON.stringify(out, null, 1));
  await page.evaluate(() => { A.endSession(); Object.assign(A.free, { drill: 'call', degs: ['3'], count: 20 }); A.startSession(A.freeCfg()); });
  await page.waitForTimeout(1500); await page.screenshot({ path: '/tmp/staff_play.png' });
  await page.evaluate(() => A.session.reveal()); await page.waitForTimeout(200); await page.screenshot({ path: '/tmp/staff_play_rev.png' });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
