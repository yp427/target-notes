const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack||'').split('\n').slice(0,5).join('\n')));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    window.pcMidi = (pc, base) => { let m = base || 60; while (((m % 12) + 12) % 12 !== pc) m++; return m; };
    window.runLand = async (patch, settings, secs, mode, shot) => {
      Object.assign(A.settings, settings); A.settings.input = 'mic';
      Object.assign(A.free, patch, { drill: 'land' });
      const cfg = A.freeCfg(); cfg.segments[0].sec = secs; cfg.tempo = 150;
      CT.log.replace([]);
      A.result = null; A.startSession(cfg);
      const bot = setInterval(() => {
        const s = A.session; if (!s || !s.land || !s.land.running) return;
        const now = A.ctx.currentTime;
        for (const ev of s.land.events) if (ev.state === 'pending' && !ev.bot) {
          ev.bot = true; const t = (mode === 'anticip' ? ev.idealA : ev.t) + 0.03;
          const m = pcMidi(ev.pcs[0], 52 + Math.floor(Math.random() * 12));
          if (mode === 'wrong' && Math.random() < 0.5) { s.onNote({ t, midi: pcMidi((ev.pcs[0] + 2) % 12, 55), pc: 0, cents: 0, rms: .1 }); }
          else if (mode !== 'silent') s.onNote({ t, midi: m, pc: m % 12, cents: 0, rms: .1 });
        }
      }, 20);
      const t0 = Date.now(); let shotDone = false;
      while (!A.result && Date.now() - t0 < 90000) { await wait(250); if (shot && !shotDone && Date.now() - t0 > shot) { shotDone = true; window.__shot = true; } }
      clearInterval(bot);
      const recs = CT.log.all().filter(r => r.d === 'land');
      return { done: !!A.result, n: recs.length, ok: recs.filter(r => r.c).length, offs: recs.filter(r => r.c).map(r => r.off).slice(0, 6), an: [...new Set(recs.map(r => r.an))], deg: recs.slice(0, 5).map(r => r.g + r.ch), keys: [...new Set(recs.map(r => r.k))].length, tp: recs[0] && recs[0].tp, ev: A.result && A.result.results[0].ev };
    };
  });
  const R = {};
  // shot mid session portrait
  const p1 = page.evaluate(() => runLand({ rung: 1, plan: 'fixed', deg: '3', unit: 'C', quality: 'major' }, { timing: 'beat', stayInPosition: true, loopBars: 4 }, 22, 'ok', 8000));
  await page.waitForTimeout(9500); await page.screenshot({ path: '/tmp/l_portrait.png' });
  R.r1 = await p1;
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/l_result.png' });
  await page.evaluate(() => { A.result = null; A.render(); });
  R.r2 = await page.evaluate(() => runLand({ rung: 2, plan: 'announced', unit: 'CA', quality: 'minor' }, { timing: 'anticip' }, 20, 'anticip'));
  await page.evaluate(() => { A.result = null; A.render(); });
  R.r3 = await page.evaluate(() => runLand({ rung: 3, plan: 'live', unit: 'E', quality: 'major' }, { timing: 'either', style: 'lofi' }, 20, 'wrong'));
  await page.evaluate(() => { A.result = null; A.render(); });
  const p4 = page.evaluate(() => runLand({ rung: 4, plan: 'announced', unit: 'D', quality: 'mix' }, { timing: 'beat', barsEach: 2, style: 'funk', stayInPosition: false }, 30, 'ok'));
  await page.waitForTimeout(10000);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); await page.screenshot({ path: '/tmp/l_landscape.png' });
  R.r4 = await p4;
  console.log(JSON.stringify(R, null, 0));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
