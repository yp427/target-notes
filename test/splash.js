// Splash (once per launch), landing page and logo-to-landing navigation.
// Needs: python3 -m http.server 8765 --directory dist
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const URL = 'http://localhost:8765/index.html';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const mk = async theme => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    if (theme) await ctx.addInitScript(t => localStorage.setItem('ct1.settings', JSON.stringify({ theme: t })), theme);
    return ctx;
  };
  const st = p => p.evaluate(() => ({
    on: document.documentElement.classList.contains('splash'),
    vis: getComputedStyle(document.getElementById('splash')).display !== 'none',
    bg: getComputedStyle(document.getElementById('splash')).backgroundColor,
    tc: document.getElementById('themecolor').content, t: performance.now()
  }));

  // 1. Fresh launch: splash covers the app, black in both themes, gone by ~3 s
  for (const theme of ['dark', 'light']) {
    const ctx = await mk(theme), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForTimeout(300);
    let s = await st(p);
    ok(s.on && s.vis, `${theme}: splash shows on fresh load`);
    ok(s.bg === 'rgb(0, 0, 0)', `${theme}: splash background is black (${s.bg})`);
    ok(s.tc === '#000000', `${theme}: theme-color is black during splash`);
    const hit = await p.evaluate(() => { const r = document.querySelector('[data-act=pick-path]').getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return el.closest('#splash') ? 'splash' : 'app'; });
    ok(hit === 'splash', `${theme}: splash covers the landing page`);
    // phones block audio until a tap: the splash waits, pick still, with a Tap to start hint
    await p.waitForTimeout(500);
    const pre = await p.evaluate(() => ({ hint: document.querySelector('#splash .spl-tap').classList.contains('on'), started: tnSplash.started, frames: tnSplash.frames || 0 }));
    ok(pre.hint && !pre.started && pre.frames === 0, `${theme}: waits for a tap, hint shown, pick still`);
    await p.waitForTimeout(1500);
    ok((await st(p)).on, `${theme}: still waiting at 2.3 s (no auto end while asking for a tap)`);
    const tapAt = await p.evaluate(() => performance.now());
    await p.touchscreen.tap(195, 420);
    // C major 7 in open position, C G B E; ripple starts on the 2nd note
    await p.waitForFunction(() => tnSplash.started, null, { timeout: 3000 });
    const r1 = await p.evaluate(() => ({ start: tnSplash.start, lag: tnSplash.start - A.splashT0, notes: A.splashNotes, n: A.fret.count, hint: document.querySelector('#splash .spl-tap').classList.contains('on') }));
    ok(JSON.stringify(r1.notes) === '[48,55,59,64]' && Math.abs(r1.lag - 400) < 80, `${theme}: ripple starts on the 2nd note of C G B E, 400 ms in (${Math.round(r1.lag)} ms)`);
    ok(!r1.hint, `${theme}: hint hidden once started`);
    const rip = await p.evaluate(async () => {
      const cv = document.querySelector('#splash .spl-mark canvas'); if (!cv) return null;
      const snap = () => cv.toDataURL(); const a = snap(); await new Promise(r => setTimeout(r, 400));
      return { moved: snap() !== a, word: !!document.querySelector('#splash .spl-word svg'), frames: window.tnSplash.frames || 0 };
    });
    ok(rip && rip.moved && rip.frames > 5, `${theme}: ripple animates the pick (${rip && rip.frames} frames)`);
    ok(rip && rip.word, `${theme}: wordmark stays a static SVG`);
    await p.waitForTimeout(1000);
    ok(await p.evaluate(() => A.fret.count === 4 && A.fret.last.midi === 64), `${theme}: all four notes played`);
    await p.waitForFunction(() => !document.documentElement.classList.contains('splash'), null, { timeout: 4000 });
    s = await st(p);
    ok(!s.on && !s.vis && s.t - r1.start <= 3200, `${theme}: splash gone ${Math.round(s.t - r1.start)} ms after the ripple began`);
    ok(s.tc === (theme === 'light' ? '#f5f1e8' : '#0a0c0f'), `${theme}: theme-color restored (${s.tc})`);
    // notes ring 1 s past the landing page, then fade to silence over 1.5 s
    const rel = await p.evaluate(async () => { const v = A.fret.last; await new Promise(r => setTimeout(r, 300)); return { rel: A.splashRelease, done: performance.now() }; });
    ok(rel.rel && Math.abs(rel.rel - s.t) < 200, `${theme}: fade scheduled when the landing page appears`);
    await p.click('[data-act=pick-path][data-v=screen]', { timeout: 500 });
    ok(await p.$('#tabs:not([hidden])') !== null, `${theme}: first tap after splash reaches the app`);
    ok(!errs.length, `${theme}: no page errors ${errs.join(' | ')}`);
    await ctx.close();
  }

  // 2. Resume and reload do not replay it
  {
    const ctx = await mk(), p = await ctx.newPage();
    await p.goto(URL); await p.waitForTimeout(300); await p.mouse.click(195, 420);
    await p.waitForFunction(() => !document.documentElement.classList.contains('splash'), null, { timeout: 6000 });
    await p.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange'));
      const ev = new Event('pageshow'); ev.persisted = true; window.dispatchEvent(ev);
    });
    await p.waitForTimeout(100);
    ok(!(await st(p)).on, 'visibilitychange + pageshow resume: no splash');
    await p.reload(); await p.waitForTimeout(150);
    ok(!(await st(p)).on, 'reload in the same app session: no splash');
    await p.goto('about:blank'); await p.goBack(); await p.waitForTimeout(150);
    ok(!(await st(p)).on, 'navigate away and back (bfcache or history): no splash');
    const p2 = await ctx.newPage(); await p2.goto(URL); await p2.waitForTimeout(150);
    ok((await st(p2)).on, 'new launch (new tab, fresh session storage): splash shows');
    await ctx.close();
    const ctx2 = await mk(), p3 = await ctx2.newPage(); await p3.goto(URL); await p3.waitForTimeout(150);
    ok((await st(p3)).on, 'close and reopen (new context): splash shows');
    await ctx2.close();
  }

  // 3. Landing content and logo tap back to landing
  {
    const ctx = await mk(), p = await ctx.newPage();
    await ctx.addInitScript(() => sessionStorage.setItem('tn.splash', '1'));
    await p.goto(URL); await p.waitForTimeout(200);
    ok(!(await st(p)).on, 'splash skipped when already shown this session');
    const land = await p.evaluate(() => ({ tiles: document.querySelectorAll('.ptiles .ptile').length, how: !!document.querySelector('#view .howstrip'), txt: document.querySelector('#view').textContent }));
    ok(land.tiles === 2, 'landing: two pathway tiles');
    ok(!land.how, 'landing: no how-it-works strip');
    ok(!/CAGED/.test(land.txt), 'landing: no CAGED subheading');
    for (const path of ['screen', 'guitar']) {
      await p.click(`[data-act=pick-path][data-v=${path}]`); await p.waitForTimeout(100);
      ok(!!(await p.$('#view .howstrip')), `${path} page: how-it-works strip shown`);
      for (const tab of ['practice', 'free', 'log', 'settings']) {
        await p.click(`[data-act=tab][data-v=${tab}]`); await p.waitForTimeout(50);
        await p.click('#brandbtn'); await p.waitForTimeout(80);
        const r = await p.evaluate(() => ({ landing: !!document.querySelector('#view .landing'), tabs: document.getElementById('tabs').hidden, path: A.pathway }));
        ok(r.landing && r.tabs && r.path === null, `${path}/${tab}: logo tap returns to landing`);
        await p.click(`[data-act=pick-path][data-v=${path}]`); await p.waitForTimeout(50);
      }
    }
    await ctx.close();
  }
  await b.close();

  // 4. Where the browser lets audio start by itself (desktop with autoplay allowed), no tap is needed
  {
    const b2 = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const p = await (await b2.newContext()).newPage(); await p.goto(URL);
    await p.waitForFunction(() => tnSplash.started, null, { timeout: 3000 }).catch(() => { });
    const r = await p.evaluate(() => ({ started: tnSplash.started, hint: document.querySelector('#splash .spl-tap').classList.contains('on') }));
    ok(r.started && !r.hint, 'autoplay allowed: arpeggio and ripple start without a tap');
    await b2.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
