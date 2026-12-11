const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/tmp/notes.wav','--autoplay-policy=no-user-gesture-required','--no-sandbox'] });
  const ctx = await browser.newContext(); await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage(); const errs=[];
  page.on('pageerror', e => errs.push('PAGEERR: '+e.message)); page.on('console', m=>{if(m.type()==='error')errs.push(m.text());});
  await page.goto('http://localhost:8765/index.html');
  const res = await page.evaluate(async () => {
    A.ensureAudio(); await A.ctx.resume();
    await A.mic.start();
    const got=[]; A.mic.onNote(n=>got.push([n.midi, +n.t.toFixed(3)]));
    await new Promise(r=>setTimeout(r, 17000));
    return {got, sr: A.ctx.sampleRate, alive: A.mic.alive};
  });
  console.log('sr', res.sr, 'alive', res.alive);
  console.log(res.got.map(x=>x[0]+'@'+x[1]).join(' '));
  const exp=[40,45,50,55,59,64,69,76,52,57,62,67];
  const seq=res.got.map(x=>x[0]);
  let hits=0; exp.forEach(m=>{ if(seq.includes(m)) hits++; });
  console.log('distinct expected notes seen:', hits,'/',exp.length);
  // IOI check
  const iois=[]; for(let i=1;i<res.got.length;i++) iois.push(+(res.got[i][1]-res.got[i-1][1]).toFixed(2));
  console.log('IOIs', iois.join(' '));
  console.log('ERRORS', errs.length?errs.join('\n'):'none');
  await browser.close();
})();
