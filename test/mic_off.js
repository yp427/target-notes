// Guitar sessions are mic-only. If the mic fails, the session keeps running (backing plays), shows a toast, scores nothing.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms));
    A.ensureAudio(); A.mic.start = () => Promise.reject(new Error('denied'));
    A.pathway = 'guitar'; A.settings.coachSeen = { play3: 1, L1t: 1 };
    const out = {};
    // play prompt: unscored, still advances
    A.startSession({ kind: 'guided', title: 't', quality: 'major', style: 'jazz', input: 'mic', gated: true, segments: [{ unitId: 'C', stepKey: 'play3', sec: 36000, count: 3, role: 'main', title: 'Play a 3rd' }] });
    await w(400); const s = A.session;
    out.mode = s.inputMode; out.toast = (document.querySelector('.toast') || {}).textContent; out.status = s.status;
    const t1 = Date.now(); while (!A.result && Date.now() - t1 < 15000) { if (A.session) A.session.reveal(); await w(700); }
    out.playLogged = CT.log.all().filter(x => x.d === 'call').length;
    out.result = A.result && A.result.results[0].unscored;
    out.prog = JSON.stringify(CT.progressStore.get());
    A.result = null;
    // landing: band keeps playing, landings count toward the session, nothing logged
    A.startSession({ kind: 'guided', title: 't', quality: 'major', style: 'jazz', input: 'mic', gated: true, segments: [{ unitId: 'C', stepKey: 'L1t', sec: 36000, count: 2, role: 'main', title: 'Land' }] });
    await w(500); const s2 = A.session; out.landMode = s2.inputMode; out.bandOpen = !!(A.band && A.band.cfg) && !!(s2.land && s2.land.running);
    const t0 = Date.now(); while (!A.result && Date.now() - t0 < 70000) await w(200);
    out.landDone = !!A.result; out.landLogged = CT.log.all().filter(x => x.d === 'land').length; out.landUnscored = A.result && A.result.results[0].unscored;
    return out;
  });
  console.log(JSON.stringify(r));
  const ok = r.mode === 'off' && /not working/i.test(r.toast || '') && r.status === 'running' && r.playLogged === 0 && r.result === true && r.prog === '{}' && r.landMode === 'off' && r.bandOpen && r.landDone && r.landLogged === 0 && r.landUnscored === true;
  console.log(ok ? 'PASS' : 'FAIL');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
})();
