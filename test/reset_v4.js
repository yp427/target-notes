// One-time v4 reset: old history, progress and paused session go; settings stay. Runs once only.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const p = await (await b.newContext()).newPage(); let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  await p.goto('http://localhost:8765/index.html');
  await p.evaluate(() => { localStorage.clear(); const S = (k, v) => localStorage.setItem('ct1.' + k, JSON.stringify(v));
    S('settings', { v2: true, v3: true, theme: 'light', calibrated: true, gate: 0.004 }); S('log', [{ t: 1, d: 'find', n: 3, e: 0 }]); S('sessions', [{ id: 'x', ts: 1 }]);
    S('progress', { ALL: { tR: { sessions: [], mastered: true } } }); S('tiers', { 'C:1': 2 }); S('active', { id: 'y' }); });
  await p.reload(); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ log: CT.log.all().length, sess: CT.sessionsStore.all().length, prog: JSON.stringify(CT.progressStore.get()), act: CT.activeStore.get(), st: CT.settings() }));
  ok(r.log === 0 && r.sess === 0 && r.prog === '{}' && !r.act, 'old history, progress and paused session cleared');
  ok(r.st.theme === 'light' && r.st.calibrated === true && r.st.gate === 0.004 && r.st.v4, 'settings and calibration kept');
  await p.evaluate(() => CT.log.add({ t: Date.now(), d: 'find', n: 2, e: 0, s: 'z' })); await p.evaluate(() => CT.log.flush && CT.log.flush());
  await p.reload(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => CT.log.all().length) === 1, 'new data survives the next load (reset runs once)');
  const im = await p.evaluate(() => { CT.importAll(JSON.stringify({ app: 'targetnote', settings: { v2: true, v3: true }, log: [{ t: 1, d: 'find', n: 3, e: 0 }], sessions: [], progress: {}, tiers: {} })); CT.settings(); return CT.log.all().length; });
  ok(im === 1, 'importing an older export keeps its history');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
