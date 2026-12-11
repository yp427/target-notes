const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await cx.grantPermissions(['microphone']); const page = await cx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + (e.stack||'').split('\n').slice(0,3).join('|'))); page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload(); await page.waitForTimeout(300);
  for (let round = 0; round < 2; round++) {
    const r = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      if (!window.__seed) {
        window.__seed = 1;
        const prog = CT.progressStore.get(); prog.C = prog.C || {};
        CT.CORE.filter(s => s.kind !== 'land').forEach(s => { prog.C[s.key] = { sessions: [], mastered: true }; });
        CT.progressStore.save(prog);
      }
      A.settings.input = 'mic'; A.result = null;
      const plan = CT.planGuitar(CT.progressStore.get(), A.settings, 20);
      const cfg = A.packetCfg(plan); cfg.tempo = 150; cfg.segments.forEach(s => s.count = 8);
      const before = JSON.stringify(CT.progressStore.tiers());
      A.startSession(cfg);
      const bot = setInterval(() => { const s = A.session; if (!s || !s.land || !s.land.running) return;
        for (const ev of s.land.events) if (ev.state === 'pending' && !ev.bot) { ev.bot = true; const t = ev.t + 0.05; let m = 52; while (m % 12 !== ev.pcs[0]) m++; s.onNote({ t, midi: m, pc: m % 12, cents: 0, rms: .1 }); } }, 20);
      const t0 = Date.now(); while (!A.result && Date.now() - t0 < 200000) await wait(300);
      clearInterval(bot);
      const prog = CT.progressStore.get();
      return { done: !!A.result, main: plan.main, segs: plan.segs.map(s => s.stepKey), e: prog.C[plan.main], tiersBefore: before, tiersAfter: JSON.stringify(CT.progressStore.tiers()), tierUp: A.result && A.result.results.map(x => x.tierUp), ev: A.result && A.result.results.map(x => x.ev), nrec: CT.log.all().filter(r => r.d === 'land').length };
    });
    console.log(JSON.stringify(r));
  }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
