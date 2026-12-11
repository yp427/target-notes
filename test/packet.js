const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n')));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  const out = [];
  for (let round = 0; round < 3; round++) {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      A.settings.promptCount = 20; CT.saveSettings && CT.saveSettings(A.settings);
      A.result = null;
      document.querySelector('[data-act=start-guitar]') || A.render();
      const cfgPlan = CT.planGuitar(CT.progressStore.get(), A.settings, 20);
      if (!cfgPlan) return { err: 'no plan' };
      const main = cfgPlan.main, unit = cfgPlan.unitId;
      const pc = A.packetCfg(cfgPlan); pc.segments.forEach(s => s.count = 10); A.startSession(pc);
      const t0 = Date.now();
      while (!A.result && Date.now() - t0 < 120000) {
        const s = A.session; if (s && s.prompt && !s.prompt.resolved && s.status !== 'paused') {
          const p = s.prompt;
          try {
            if (p.phase === 'tap') for (const t of p.targets) { s.tap(t.s, t.f); }
            else if (p.phase === 'answer') s.answer && s.answer(p.deg);
            else if (p.phase === 'play') s.finishPlay(true, 900); else if (p.phase === 'sweep' || p.kind === 'sweep') s.finishSweepDir(true);
          } catch (e) { return { err: String(e) }; }
        }
        await wait(120);
      }
      const prog = CT.progressStore.get();
      return { done: !!A.result, main, unit, entry: prog[unit] && prog[unit][main], keys: Object.keys(prog[unit] || {}).filter(k => prog[unit][k].mastered), logN: CT.log.all().length };
    });
    out.push(r); console.log(JSON.stringify(r));
  }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
