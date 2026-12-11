// Screen drills: every prompt changes key, and changes shape whenever the drill has more than one shape.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload();
  let fails = 0;
  const combos = [];
  for (const drill of ['find', 'name', 'build']) for (const unit of ['ALL', 'C', 'GE']) for (const quality of ['major', 'mix']) for (const keyOrder of ['random', 'fifths', 'chromatic']) combos.push({ drill, unit, quality, keyOrder });
  for (const c of combos) {
    const r = await page.evaluate(async c => {
      if (A.session) { A.session.clearTimers(); clearInterval(A.session.tick); A.session = null; }
      A.settings.keyOrder = c.keyOrder;
      Object.assign(A.free, { drill: c.drill, unit: c.unit, quality: c.quality, count: 60 });
      A.startSession(A.freeCfg()); await new Promise(r => setTimeout(r, 50));
      const s = A.session, spec = s.specOf(s.seg), seq = [];
      // the prompts the session already drew, then 60 more draws
      for (let i = 0; i < 60; i++) { const pl = s.pickPlacement(s.seg, spec.kind); seq.push([pl.key, pl.unit, pl.q]); }
      s.clearTimers(); clearInterval(s.tick); A.session = null;
      let sameKey = 0, sameShape = 0; const shapes = new Set(seq.map(x => x[1]));
      for (let i = 1; i < seq.length; i++) { if (seq[i][0] === seq[i - 1][0]) sameKey++; if (seq[i][1] === seq[i - 1][1]) sameShape++; }
      return { sameKey, sameShape, shapes: shapes.size, keys: new Set(seq.map(x => x[0] + x[2])).size };
    }, c);
    const bad = r.sameKey > 0 || (r.shapes > 1 && r.sameShape > 0);
    if (bad) fails++;
    console.log((bad ? 'FAIL ' : 'ok   ') + JSON.stringify(c) + ' ' + JSON.stringify(r));
  }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close(); process.exit(fails || errs.length ? 1 : 0);
})();
