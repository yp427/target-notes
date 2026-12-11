// Guitar "Play a degree" prompts: 10 s timer, timeout = miss, a heard note advances quickly.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); A.pathway = 'guitar'; A.settings.coachSeen = { play3: 1, play5: 1, playmix: 1 }; Object.assign(A.free, { drill: 'call', degs: ['3'], unit: 'C', quality: 'major', count: 20 }); A.startSession(A.freeCfg()); });
  await page.waitForFunction(() => A.session && A.session.status === 'running' && A.session.prompt && A.session.prompt.tPlay != null, null, { timeout: 8000 });
  await page.evaluate(() => { A.session.inputMode = 'mic'; });
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  // 1) correct note: next prompt within ~0.5 s
  const r1 = await page.evaluate(async () => {
    const s = A.session, n0 = s.view.promptNo, p = s.prompt;
    const t = (p.tPlay + 600 - s.clockOff) / 1000; s.onNote({ midi: p.targets[0].midi, cents: 0, t });
    const shown = document.querySelector('.pnote.ok b') && document.querySelector('.pnote.ok b').textContent;
    const t0 = performance.now(); while (s.view.promptNo === n0 && performance.now() - t0 < 3000) await new Promise(r => setTimeout(r, 20));
    return { adv: Math.round(performance.now() - t0), shown, fb: s.view.feedback && s.view.feedback.ok };
  });
  ok(r1.adv < 800, 'advance after hit took ' + r1.adv + ' ms'); ok(!!r1.shown, 'note name shown on hit');
  // 2) timeout at 10 s counts as a miss
  const r2 = await page.evaluate(async () => {
    const s = A.session, p = s.prompt, logN = CT.log.all().length;
    const sec0 = document.querySelector('#psec').textContent;
    await new Promise(r => setTimeout(r, 9600)); const before = p.resolved;
    await new Promise(r => setTimeout(r, 700));
    const last = CT.log.all().slice(-1)[0];
    return { sec0, before, after: p.resolved, fb: s.view.feedback, logged: CT.log.all().length - logN, last };
  });
  ok(r2.sec0 === '10' || r2.sec0 === '9', 'countdown starts at 10, got ' + r2.sec0);
  ok(r2.before === false && r2.after === true, 'resolves at 10 s, not before');
  ok(r2.fb && r2.fb.ok === false && /Time/.test(r2.fb.text), 'timeout feedback ' + JSON.stringify(r2.fb));
  ok(r2.logged === 1 && r2.last.c === 0 && r2.last.ms === 10000, 'timeout logged as miss ' + JSON.stringify(r2.last));
  console.log(JSON.stringify({ r1, r2: { sec0: r2.sec0, fb: r2.fb } }));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'PASS'); console.log('ERRORS', errs.join('\n') || 'none'); await browser.close();
})();
