// Fret taps in Screen drills sound the pitch under the finger (sample, or synth before samples load).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload();
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  ok(await page.evaluate(() => CT.settings().fretSound === true), 'fretSound defaults on');
  await page.evaluate(() => { A.result = null; A.startScreen(10); });
  await page.waitForFunction(() => A.session && A.session.status === 'running' && document.querySelector('.hit'), null, { timeout: 8000 });
  await page.waitForFunction(() => !!CT.gtrSamples(), null, { timeout: 15000 }).catch(() => { });
  // tap a real hit cell with a touch so the app's own listener runs
  const tapCell = async (sel) => { await page.waitForSelector(sel, { state: 'visible', timeout: 8000 }); await page.waitForFunction(() => A.session.prompt && !A.session.prompt.resolved && A.session.prompt.phase === 'tap', null, { timeout: 8000 }); const box = await page.evaluate(q => { const e = document.querySelector(q); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(80); };
  const cell = await page.evaluate(() => { const h = document.querySelector('.hit'); return { s: +h.dataset.s, f: +h.dataset.f }; });
  await tapCell(`.hit[data-s="${cell.s}"][data-f="${cell.f}"]`);
  let last = await page.evaluate(() => A.fret.last);
  ok(last && last.midi === [40, 45, 50, 55, 59, 64][cell.s] + cell.f && last.s === cell.s && last.f === cell.f, `tap string ${cell.s} fret ${cell.f} plays midi ${last && last.midi} via ${last && last.via}`);
  ok(last && last.via === 'sample', 'uses the archtop samples once loaded');
  // high e string: every cell of the board maps to the right pitch
  const cells = await page.evaluate(() => Array.from(document.querySelectorAll('.hit[data-s="5"]')).slice(0, 2).map(h => +h.dataset.f));
  for (const f of cells) { await tapCell(`.hit[data-s="5"][data-f="${f}"]`); last = await page.evaluate(() => A.fret.last); ok(last.midi === 64 + f, `high e fret ${f} -> midi ${last.midi}`); }
  // a wrong tap sounds too (and the session still counts it as wrong)
  const wrong = await page.evaluate(() => { const p = A.session.prompt, bad = Array.from(document.querySelectorAll('.hit')).find(h => !p.targets.some(t => t.s === +h.dataset.s && t.f === +h.dataset.f)); return bad ? { s: +bad.dataset.s, f: +bad.dataset.f, w: p.wrong } : null; });
  if (wrong) { const n0 = await page.evaluate(() => A.fret.count); await tapCell(`.hit[data-s="${wrong.s}"][data-f="${wrong.f}"]`); const r = await page.evaluate(() => ({ n: A.fret.count, w: A.session.prompt.wrong })); ok(r.n === n0 + 1 && r.w === wrong.w + 1, 'wrong tap sounds and is scored wrong'); }
  // quick retap on the same string keeps one voice on that string
  await tapCell(`.hit[data-s="${cell.s}"][data-f="${cell.f}"]`); await tapCell(`.hit[data-s="${cell.s}"][data-f="${cell.f}"]`);
  ok(await page.evaluate(s => Object.keys(A.fret.voices).filter(k => +k === s).length === 1, cell.s), 'retap chokes the previous note on that string');
  // synth fallback when the samples are not ready
  const syn = await page.evaluate(() => { const g = CT.gtrSamples; CT.gtrSamples = () => null; const r = A.fret.play(1, 5); CT.gtrSamples = g; return r; });
  ok(syn.via === 'synth' && syn.midi === 50, 'synth fallback, A string fret 5 -> midi 50');
  // the mic stays off in Screen drills
  ok(await page.evaluate(() => A.session.inputMode === 'self' && !A.session.micOK && !(A.mic && A.mic.stream)), 'mic not listening');
  // toggle off: taps are silent
  await page.evaluate(() => { A.settings.fretSound = false; });
  const n1 = await page.evaluate(() => A.fret.count); await tapCell('.hit'); ok(await page.evaluate(n => A.fret.count === n, n1), 'Fret sounds off -> silent');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close(); process.exit(fails || errs.length ? 1 : 0);
})();
