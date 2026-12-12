// Settings: each group shows a revert button only when it differs from defaults; tapping it restores that group only
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.click('[data-act="pick-path"][data-v="screen"]'); await p.waitForTimeout(200);
  await p.click('[data-act="tab"][data-v="settings"]'); await p.waitForTimeout(200);
  const n0 = await p.locator('.revert').count();
  await p.click('[data-k="promptCount"] >> nth=0');
  await p.click('[data-k="board"][data-v="vertical"]');
  const n1 = await p.locator('.revert').count();
  // slider in Mastery shows its button without a redraw
  await p.evaluate(() => { const r = document.querySelector('input[data-k="accPct"]'); r.value = 80; r.dispatchEvent(new Event('input', { bubbles: true })); });
  const n2 = await p.locator('.revert').count();
  await p.click('h2[data-g="practice"] .revert');
  const after = await p.evaluate(() => ({ pc: CT.settings().promptCount, board: CT.settings().board, acc: CT.settings().accPct }));
  const n3 = await p.locator('.revert').count();
  await p.screenshot({ path: '/tmp/work/revert.png', fullPage: true });
  console.log(JSON.stringify({ n0, n1, n2, after, n3 }));
  const ok = n0 === 0 && n1 === 2 && n2 === 3 && after.pc === 20 && after.board === 'vertical' && after.acc === 80 && n3 === 2;
  console.log(ok ? 'PASS' : 'FAIL'); console.log('ERRORS', errs.length ? errs : 'none');
  await b.close();
})();
