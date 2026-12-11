const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack||'').split('\n').slice(0,4).join('\n')));
  page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html');
  const res = await page.evaluate(async () => {
    const out = {};
    for (const style of ['jazz','lofi','rnb','funk']) {
      const sr = 44100, secs = 20;
      const ctx = new OfflineAudioContext(2, sr*secs, sr);
      const band = new CT.Band(ctx);
      const st = CT.settings();
      band.open({style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: true, keysGain: 1, variety: 2});
      const tempo = CT.tempoFor(style, 3, 2, 0), spb = 60/tempo;
      const loop = CT.buildLoop({rung:3, quality:'major', key:2, richness:1, variety:2, sess:{}});
      loop.chords.forEach((c,i)=>{c.startBar = loop.chords.slice(0,i).reduce((a,x)=>a+x.bars,0);});
      let t = 0.1;
      band.scheduleBar({t0:t, spb, chord: loop.chords[0], next: loop.chords[0], countIn:true, swing:0.5}); t += 4*spb;
      for (let rep=0; rep<3; rep++) for (let bi=0; bi<loop.bars; bi++) {
        let ci=0; loop.chords.forEach((c,i)=>{ if (bi>=c.startBar) ci=i; });
        const c = loop.chords[ci];
        band.scheduleBar({t0:t, spb, chord:c, next: loop.chords[Math.min(ci+1,loop.chords.length-1)], barIn: bi-c.startBar, chordBarsLeft: c.bars-(bi-c.startBar), swing: CT.STYLES[style].swing, sustain: c.land && bi===c.startBar, walking: true});
        t += 4*spb;
      }
      const buf = await ctx.startRendering();
      const d = buf.getChannelData(0); let peak=0, sum=0, nan=0;
      for (let i=0;i<d.length;i++){ const v=d[i]; if (v!==v) nan++; peak=Math.max(peak,Math.abs(v)); sum+=v*v; }
      // energy per second
      const per=[]; for (let s=0;s<Math.floor(t+1);s++){ let e=0; for(let i=s*sr;i<Math.min(d.length,(s+1)*sr);i++) e+=d[i]*d[i]; per.push(Math.round(Math.sqrt(e/sr)*1000)/1000);} 
      out[style] = {tempo, chords: loop.label, peak: Math.round(peak*1000)/1000, rms: Math.round(Math.sqrt(sum/d.length)*1000)/1000, nan, perSec: per.slice(0,10).join(',')};
    }
    return out;
  });
  console.log(JSON.stringify(res,null,1));
  console.log('ERRORS', errs.length?errs.join('\n'):'none');
  await browser.close();
})();
