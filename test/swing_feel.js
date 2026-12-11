// Checks the jazz swing feel: tempo-dependent swing ratio, ride/bass placement,
// feel choices that hold for a whole tune, and no back-to-back repeated comping cell.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const page = await (await browser.newContext()).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const r = await page.evaluate(async () => {
    const out = { fails: [] }; const fail = m => out.fails.push(m);
    const f = (sw, bpm) => CT.swingFrac(sw, 60 / bpm);
    if (Math.abs(f(1, 80) - 0.72) > 0.005) fail('frac 80 ' + f(1, 80));
    if (Math.abs(f(1, 200) - 0.65) > 0.005) fail('frac 200 ' + f(1, 200));
    if (f(0, 120) !== 0.5) fail('frac straight');
    if (!(f(1, 120) > f(1, 180) && f(1, 180) > f(1, 260))) fail('frac not falling with tempo');
    for (const tempo of [70, 140, 220]) {
      const spb = 60 / tempo, sr = 22050, bars = 32;
      const ctx = new OfflineAudioContext(1, sr * 2, sr);
      const band = new CT.Band(ctx); const st = CT.settings();
      band.open({ style: 'jazz', levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 2 });
      const log = []; let curBar = null;
      ['ride', 'brush', 'bassNote', 'chordHit'].forEach(k => { const o = band[k].bind(band); band[k] = (t, ...a) => { log.push({ k, t, bar: curBar, a }); }; });
      const loop = CT.buildLoop({ rung: 3, quality: 'major', key: 7, richness: 1, variety: 2, sess: {} });
      loop.chords.forEach((c, i) => { c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0); });
      const feel = [], cells = [];
      for (let bar = 0; bar < bars; bar++) {
        curBar = { n: bar, t0: 1 + bar * 4 * spb };
        const bi = bar % loop.bars; let ci = 0; loop.chords.forEach((c, i) => { if (bi >= c.startBar) ci = i; });
        const c = loop.chords[ci], nb = (bi + 1) % loop.bars; let nci = 0; loop.chords.forEach((x, i) => { if (nb >= x.startBar) nci = i; });
        band.scheduleBar({ t0: curBar.t0, spb, chord: c, next: loop.chords[nci], barIn: bi - c.startBar, chordBarsLeft: c.bars - (bi - c.startBar), swing: 1, sustain: false, walking: Math.random() < 0.5, brush: Math.random() < 0.5 });
        feel.push((band.brushes ? 'B' : 'S') + (band.walkFeel ? 'W' : '2') + (band.walkNow === band.walkFeel ? '' : '*')); cells.push(band.lastCell);
      }
      const off = CT.swingFrac(1, spb);
      for (let i = 1; i < bars; i++) {
        if (feel[i][0] !== feel[0][0]) fail(tempo + ': sticks/brushes changed mid-tune');
        if (feel[i][1] !== feel[0][1]) fail(tempo + ': main bass feel changed at bar ' + i);
        if (feel[i][2] && feel[i - 1][2]) fail(tempo + ': two off-feel bars in a row at ' + i);
        if (cells[i] === cells[i - 1]) fail(tempo + ': comp cell repeated at bar ' + i);
      }
      let worstRide = 0, worstBass = 0, skips = 0;
      log.forEach(e => {
        const beat = (e.t - e.bar.t0) / spb;
        if (e.k === 'ride') {
          const near = Math.round(beat), frac = beat - Math.floor(beat);
          if (Math.abs(beat - near) < 0.1) worstRide = Math.max(worstRide, Math.abs(e.t - (e.bar.t0 + near * spb)));
          else if (Math.abs(frac - off) < 0.1) { skips++; worstRide = Math.max(worstRide, Math.abs(e.t - (e.bar.t0 + (Math.floor(beat) + off) * spb))); }
          else if (e.k === 'ride') fail(tempo + ': ride off the grid at beat ' + beat.toFixed(3));
        }
        if (e.k === 'bassNote' && Math.abs(beat - Math.round(beat)) < 0.1) worstBass = Math.max(worstBass, Math.abs(e.t - (e.bar.t0 + Math.round(beat) * spb)));
      });
      if (feel.filter(x => x[2]).length > bars / 4) fail(tempo + ': too many off-feel bars');
      if (worstRide > 0.02) fail(tempo + ': ride drift ' + worstRide);
      if (worstBass > 0.025) fail(tempo + ': bass drift ' + worstBass);
      if (feel[0][0] === 'S' && skips < bars) fail(tempo + ': too few skip notes ' + skips);
      out[tempo] = { off: +off.toFixed(3), ratio: +(off / (1 - off)).toFixed(2), worstRideMs: Math.round(worstRide * 1000), worstBassMs: Math.round(worstBass * 1000), skips, feel: feel.join(' ') };
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log(r.fails.length || errs.length ? 'FAIL ' + r.fails.concat(errs).join('; ') : 'PASS');
  await browser.close();
})();
