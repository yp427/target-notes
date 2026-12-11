const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n')));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));
  const res = await page.evaluate(async () => {
    const out = [];
    async function render(style, opts, part) {
      localStorage.clear(); CT.setAllStyleOpts({}); for (const k in opts) CT.setStyleOpt(style, k, opts[k]);
      const sr = 44100, secs = 12, ctx = new OfflineAudioContext(2, sr*secs, sr), band = new CT.Band(ctx), st = CT.settings();
      band.open({style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: true, keysGain: 1, variety: 2});
      const spb = 60/CT.tempoFor(style, 3, 2, 0), loop = CT.buildLoop({rung:3, quality:'major', key:2, richness:1, variety:2, sess:{}});
      loop.chords.forEach((c,i)=>{c.startBar = loop.chords.slice(0,i).reduce((a,x)=>a+x.bars,0);});
      let t = 0.1;
      for (let rep=0; rep<2; rep++) for (let bi=0; bi<loop.bars; bi++) {
        let ci=0; loop.chords.forEach((c,i)=>{ if (bi>=c.startBar) ci=i; }); const c = loop.chords[ci];
        band.scheduleBar({t0:t, spb, chord:c, next: loop.chords[Math.min(ci+1,loop.chords.length-1)], barIn: bi-c.startBar, chordBarsLeft: c.bars-(bi-c.startBar), swing: CT.STYLES[style].swing, walking: true});
        t += 4*spb; if (t > secs - 2) break;
      }
      const d = (await ctx.startRendering()).getChannelData(0); let peak=0,sum=0,nan=0;
      for (let i=0;i<d.length;i++){ const v=d[i]; if (v!==v) nan++; peak=Math.max(peak,Math.abs(v)); sum+=v*v; }
      return { style, opts: JSON.stringify(opts), peak: +peak.toFixed(3), rms: +Math.sqrt(sum/d.length).toFixed(4), nan };
    }
    for (const style of ['jazz','lofi','rnb','funk']) {
      for (const feel of ['four','half','double']) out.push(await render(style, {feel}));
      for (const c of CT.CYMBALS[style]) out.push(await render(style, {cymbal: c[0]}));
      out.push(await render(style, {drums:false, bass:false, comp:'keys'}));
      out.push(await render(style, {drums:false, bass:false, comp:'guitar'}));
      out.push(await render(style, {comp:'none', drums:false}));
      out.push(await render(style, {feel:'double', comp:'guitar'}));
    }
    return out;
  });
  res.forEach(r => console.log(r.style.padEnd(5), r.opts.padEnd(48), 'peak', r.peak, 'rms', r.rms, r.nan ? 'NAN '+r.nan : ''));
  console.log('ERRORS', errs.length?errs.join('\n'):'none');
  await browser.close();
})();
