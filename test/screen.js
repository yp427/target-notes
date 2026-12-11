const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n'))); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/home.png', fullPage: false });
  const R = {};
  // run a level with a bot. mode: 'good' | 'sloppy' (taps wrong order once per question)
  await page.evaluate(() => {
    window.runLevel = async (count, mode) => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      const prog0 = CT.progressStore.get(); const fs = CT.screenFrontier(prog0);
      A.result = null; A.startScreen(count);
      const shapes = new Set(), keys = new Set(); let shotted = false, rootsDrawn = false;
      const t0 = Date.now();
      while (!A.result && Date.now() - t0 < 120000) {
        const s = A.session;
        if (s && s.status === 'running' && s.prompt && !s.prompt.resolved && s.prompt.phase === 'tap') {
          const p = s.prompt; shapes.add(p.pl.unit); keys.add(p.pl.key + p.pl.q);
          if (!rootsDrawn && !p.order.includes('R') && document.querySelector('svg circle[stroke="#f6b73c"]')) rootsDrawn = true;
          if (mode === 'sloppy' && p.order.length > 1 && p.phaseIdx === 0 && !p.__bad) { p.__bad = 1; const later = p.targets.find(t => t.deg === p.order[1]); s.tap(later.s, later.f); }
          const need = p.targets.filter(t => t.deg === p.order[p.phaseIdx]);
          for (const t of need) s.tap(t.s, t.f);
        }
        await w(40);
      }
      const prog = CT.progressStore.get();
      return { step: fs && fs.stepKey, done: !!A.result, shapes: shapes.size, keys: keys.size, rootsDrawn, e: prog.ALL && prog.ALL[fs.stepKey], next: (CT.screenFrontier(prog) || {}).stepKey, rec: CT.log.all().slice(-3).map(r => [r.d, r.g, r.c, r.e, r.n, r.qn, r.u, r.tk].join(',')) };
    };
  });
  for (const [count, mode] of [[10, 'good'], [10, 'sloppy'], [10, 'good'], [10, 'good']]) {
    const r = await page.evaluate(([c, m]) => runLevel(c, m), [count, mode]); console.log(mode, JSON.stringify(r));
    await page.screenshot({ path: '/tmp/screen_result.png' });
    await page.evaluate(() => { A.result = null; A.render(); });
  }
  await page.screenshot({ path: '/tmp/home2.png', fullPage: true });
  // mid-question screenshot of a pair task
  await page.evaluate(() => { A.result = null; A.startScreen(10, 'tR3'); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const s = A.session; const p = s.prompt; const n = p.targets.filter(t => t.deg === 'R'); n.forEach(t => s.tap(t.s, t.f)); });
  await page.waitForTimeout(600); await page.screenshot({ path: '/tmp/screen_pair.png' });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
