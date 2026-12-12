'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const STEPS = [
    { key: 'tR', track: 'screen', cat: 'Screen', title: 'Find all roots', kind: 'task', mode: 'screen', tasks: ['R'], core: true, blurb: 'A random key and shape each question. Tap every root in the position.', how: 'A chord name and shape appear above an empty fretboard. Tap every root of that chord inside the shape. When you\'ve found them all, the next question starts.' },
    { key: 't3', track: 'screen', cat: 'Screen', title: 'Find all 3rds', kind: 'task', mode: 'screen', tasks: ['3'], core: true, blurb: 'Tap every 3rd in the position. Nothing is marked.', how: 'Tap every 3rd of the named chord inside the shape. Nothing is marked, so work it out from the chord and shape. Show me reveals the answers and counts as a miss.' },
    { key: 't5', track: 'screen', cat: 'Screen', title: 'Find all 5ths', kind: 'task', mode: 'screen', tasks: ['5'], core: true, blurb: 'Tap every 5th in the position.', how: 'Tap every 5th of the named chord inside the shape. Show me reveals the answers and counts as a miss.' },
    { key: 'tR3', track: 'screen', cat: 'Screen', title: 'Roots, then 3rds', kind: 'task', mode: 'screen', tasks: ['R', '3'], core: true, blurb: 'All the roots first, then all the 3rds.', how: 'Tap all the roots first. Once they\'re found, tap all the 3rds. Tapping a 3rd while roots are still missing counts as a miss.' },
    { key: 'tR5', track: 'screen', cat: 'Screen', title: 'Roots, then 5ths', kind: 'task', mode: 'screen', tasks: ['R', '5'], core: true, blurb: 'All the roots first, then all the 5ths.', how: 'Tap all the roots first, then all the 5ths. Order matters.' },
    { key: 't35', track: 'screen', cat: 'Screen', title: '3rds, then 5ths', kind: 'task', mode: 'screen', tasks: ['3', '5'], core: true, blurb: 'All the 3rds first, then all the 5ths.', how: 'Tap all the 3rds first, then all the 5ths. Order matters.' },
    { key: 'tR35', track: 'screen', cat: 'Screen', title: 'Roots, 3rds, 5ths', kind: 'task', mode: 'screen', tasks: ['R', '3', '5'], core: true, blurb: 'The whole chord, one degree at a time, in order.', how: 'Tap the whole chord one degree at a time: every root, then every 3rd, then every 5th.' },
    { key: 'play3', track: 'play', cat: 'Guitar', title: 'Play a 3rd', kind: 'degree', mode: 'play', degs: ['3'], core: true, blurb: 'Play any 3rd in the position, fast.', how: 'A chord and shape appear on screen. Play any 3rd of that chord inside the shape. With the mic on, the app hears the note and moves on. Stuck? Tap Show me.' },
    { key: 'play5', track: 'play', cat: 'Guitar', title: 'Play a 5th', kind: 'degree', mode: 'play', degs: ['5'], core: true, blurb: 'Play any 5th in the position, fast.', how: 'Play any 5th of the chord inside the shape. With the mic on, the app hears the note and moves on. Stuck? Tap Show me.' },
    { key: 'playmix', track: 'play', cat: 'Guitar', title: 'Call and response', kind: 'degree', mode: 'play', degs: ['R', '3', '5'], core: true, blurb: 'Root, 3rd or 5th, called at random.', how: 'Each prompt asks for a root, 3rd or 5th at random. Read the prompt, then play that note inside the shape.' },
    { key: 'sweep', track: 'play', cat: 'Guitar', title: 'Sweeps', kind: 'sweep', mode: 'play', degs: ['R', '3', '5'], core: true, blurb: 'Play every one of a degree in the shape, octave by octave.', how: 'Play every note of the asked degree in the shape, one at a time, each octave once. The first third of the session goes low to high, the next third high to low, then the direction changes from prompt to prompt. The right note in the wrong octave doesn\'t count. The dots fill in as each note is heard.' },
    { key: 'L1r', track: 'play', cat: 'Land', rung: 1, title: 'One chord · root', kind: 'land', plan: 'fixed', deg: 'R', core: true, blurb: 'Land the root on beat 1 as the loop comes around.', how: 'A backing band loops one chord. Play the root so it sounds on beat 1, the first beat of each loop. The chart shows the chord, the target and the beat.' },
    { key: 'L1t', track: 'play', cat: 'Land', rung: 1, title: 'One chord · 3rd', kind: 'land', plan: 'fixed', deg: '3', core: true, blurb: 'Land the 3rd on beat 1.', how: 'Same loop. Play the 3rd so it sounds on beat 1 each time the loop comes around.' },
    { key: 'L1f', track: 'play', cat: 'Land', rung: 1, title: 'One chord · 5th', kind: 'land', plan: 'fixed', deg: '5', core: true, blurb: 'Land the 5th on beat 1.', how: 'Same loop. Play the 5th on beat 1 each time the loop comes around.' },
    { key: 'L1a', track: 'play', cat: 'Land', rung: 1, title: 'One chord · announced', kind: 'land', plan: 'announced', core: true, blurb: 'The target changes each loop and is shown ahead.', how: 'The target note changes every loop and is shown on the chart before it arrives. Read ahead and land it on beat 1.' },
    { key: 'L1l', track: 'play', cat: 'Land', rung: 1, title: 'One chord · called live', kind: 'land', plan: 'live', core: true, blurb: 'The target appears two beats before the landing.', how: 'The target stays hidden until two beats before beat 1. React quickly and land it.' },
    { key: 'L2a', track: 'play', cat: 'Land', rung: 2, title: 'I–IV · announced', kind: 'land', plan: 'announced', core: true, blurb: 'Two chords, two bars each. Land on both.', how: 'Two chords, two bars each. Land the shown target on beat 1 of each chord.' },
    { key: 'L2l', track: 'play', cat: 'Land', rung: 2, title: 'I–IV · called live', kind: 'land', plan: 'live', core: true, blurb: 'Targets appear two beats ahead.', how: 'Two chords. Each target appears two beats before its chord. Land it on beat 1.' },
    { key: 'L3a', track: 'play', cat: 'Land', rung: 3, title: 'ii–V–I · announced', kind: 'land', plan: 'announced', core: false, blurb: 'Land on the I chord.', how: 'A ii, V, I progression. Land the shown target when the I chord arrives.' },
    { key: 'L3l', track: 'play', cat: 'Land', rung: 3, title: 'ii–V–I · called live', kind: 'land', plan: 'live', core: false, blurb: 'Land on the I chord, target called late.', how: 'A ii, V, I progression. The target for the I chord appears two beats early.' },
    { key: 'L4a', track: 'play', cat: 'Land', rung: 4, title: 'Four chords · announced', kind: 'land', plan: 'announced', core: false, blurb: 'Land on every chord change.', how: 'Four chords in a loop. Land the shown target on every chord change.' },
    { key: 'L4l', track: 'play', cat: 'Land', rung: 4, title: 'Four chords · called live', kind: 'land', plan: 'live', core: false, blurb: 'Land on every chord change, targets called live.', how: 'Four chords in a loop. Each target appears two beats before its chord.' }
  ];
  const stepDef = k => STEPS.find(s => s.key === k);
  const stepIdx = k => STEPS.findIndex(s => s.key === k);
  const SCREEN = STEPS.filter(s => s.track === 'screen'), PLAY = STEPS.filter(s => s.track !== 'screen');
  const CORE = PLAY.filter(s => s.core), ADV = PLAY.filter(s => !s.core);
  const SCR = 'ALL';

  function entry(prog, u, k) { return (prog[u] && prog[u][k]) || { sessions: [], mastered: false }; }
  function isMastered(prog, u, k) { return !!entry(prog, u, k).mastered; }
  function coreDone(prog, u) { return CORE.every(s => isMastered(prog, u, s.key)); }
  function unitUnlocked(prog, idx, st) {
    if (st.unlockAll || idx === 0) return true;
    return coreDone(prog, CT.UNITS[idx - 1].id);
  }
  function stepUnlocked(prog, u, k, st) {
    if (st.unlockAll) return true;
    const s0 = stepDef(k);
    if (s0.track === 'screen') { const i0 = SCREEN.findIndex(x => x.key === k); return i0 === 0 || isMastered(prog, SCR, SCREEN[i0 - 1].key); }
    const idx = CT.UNITS.findIndex(x => x.id === u);
    if (!unitUnlocked(prog, idx, st)) return false;
    const s = stepDef(k), list = s.core ? CORE : ADV;
    if (!s.core && !coreDone(prog, u)) return false;
    const i = list.findIndex(x => x.key === k);
    return i === 0 || isMastered(prog, u, list[i - 1].key);
  }
  function frontier(prog, st) {
    for (let i = 0; i < CT.UNITS.length; i++) {
      const u = CT.UNITS[i].id;
      if (!unitUnlocked(prog, i, st)) break;
      const s = CORE.find(x => !isMastered(prog, u, x.key));
      if (s) return { unitId: u, stepKey: s.key };
    }
    for (const un of CT.UNITS) {
      if (!coreDone(prog, un.id)) break;
      const s = ADV.find(x => !isMastered(prog, un.id, x.key));
      if (s) return { unitId: un.id, stepKey: s.key };
    }
    return null;
  }
  function screenFrontier(prog) { const s = SCREEN.find(x => !isMastered(prog, SCR, x.key)); return s ? { unitId: SCR, stepKey: s.key } : null; }
  function planScreen(prog, st, count, stepKey) {
    const f = screenFrontier(prog), key = stepKey || (f && f.stepKey) || SCREEN[SCREEN.length - 1].key;
    return { unitId: SCR, segs: [{ unitId: SCR, stepKey: key, count, sec: 36000, role: 'main' }], count, main: key, screen: true };
  }
  function masteredList(prog, u) { return STEPS.filter(s => isMastered(prog, u, s.key)).map(s => s.key); }

  // ---- tempo tiers (one per unit and rung) ----
  function tierKey(u, rung) { return u + ':' + rung; }
  function tierOf(tiers, u, rung) {
    const k = tierKey(u, rung);
    if (tiers[k] != null) return tiers[k];
    const idx = CT.UNITS.findIndex(x => x.id === u);
    if (idx > 0) { const p = tiers[tierKey(CT.UNITS[idx - 1].id, rung)]; if (p != null) return Math.max(0, p - 1); }
    return 0;
  }

  // ---- guitar sessions: one step, a fixed number of prompts ----
  function planGuitar(prog, st, count, unitOverride) {
    const f = frontier(prog, st);
    if (!f && !unitOverride) return null;
    const unitId = unitOverride || f.unitId;
    const main = unitOverride ? (CORE.concat(ADV).find(s => !isMastered(prog, unitId, s.key) && stepUnlocked(prog, unitId, s.key, st)) || stepDef('L1r')) : stepDef(f.stepKey);
    return { unitId, segs: [{ unitId, stepKey: main.key, count, sec: 36000, role: 'main' }], count, main: main.key };
  }

  // ---- screen timing ----
  // Full credit within max(1, n + offset) seconds of the prompt appearing, half credit up to 1 s later, then none.
  const SCREEN_GRACE_MS = 1000, SCREEN_TIME_OFFSETS = [-1, 0, 1, 2, 3, 4];
  function screenAllowMs(n, off) { const o = SCREEN_TIME_OFFSETS.indexOf(+off) >= 0 ? +off : 1; return Math.max(1, n + o) * 1000; }
  function timeCredit(ms, allowMs) { return ms <= allowMs ? 1 : ms <= allowMs + SCREEN_GRACE_MS ? 0.5 : 0; }
  // Timed screen score: note points earned over notes asked for. Untimed records (older app versions) count n - e.
  function screenScore(rs) {
    let pts = 0, tot = 0;
    rs.forEach(a => { tot += a.n || 1; pts += a.pts != null ? a.pts : Math.max(0, (a.n || 1) - (a.e || 0)); });
    return { pts: Math.round(pts * 100) / 100, tot, acc: tot ? pts / tot : 0 };
  }

  // ---- evaluation ----
  function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function evalSegment(step, attempts, st) {
    const out = { n: 0, acc: 0, speed: null, pass: false, keys: 0, valid: false, note: '' };
    if (!attempts.length) return out;
    const keys = new Set(attempts.map(a => a.k + a.q));
    out.keys = keys.size;
    const A = st.accPct / 100;
    let speedLimit = st.speedMs;
    const comp = {};
    if (step.kind === 'land') {
      const graded = attempts.filter(a => a.c === 0 || a.c === 1);
      out.n = graded.length; out.acc = graded.length ? graded.filter(a => a.c === 1).length / graded.length : 0;
      const offs = graded.filter(a => a.c === 1 && a.off != null).map(a => Math.abs(a.off));
      out.speed = median(offs); out.speedKind = 'off';
      out.valid = out.n >= 6;
      out.pass = out.valid && out.acc >= A && (out.speed == null || out.speed <= 170) && out.keys >= st.minKeys;
      if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : out.keys < st.minKeys ? 'keys' : 'timing';
      return out;
    }
    if (step.kind === 'task') {
      const fr = attempts.filter(a => a.d === 'find'), qs = new Set(fr.map(a => a.qn));
      const taps = fr.reduce((x, a) => x + a.n, 0), errs = fr.reduce((x, a) => x + (a.e || 0), 0);
      out.n = qs.size; out.acc = taps ? taps / (taps + errs) : 0; out.speed = median(fr.filter(a => !a.to).map(a => a.ms / Math.max(1, a.n))); out.speedKind = 'ms';
      if (fr.some(a => a.pts != null)) { const sc = screenScore(fr); out.acc = sc.acc; out.pts = sc.pts; out.tot = sc.tot; out.timed = true; }
      out.keys = new Set(fr.map(a => a.k + a.q)).size;
      out.valid = qs.size >= 10; out.pass = out.valid && out.acc >= A;
      if (out.valid && !out.pass) out.note = 'accuracy';
      return out;
    }
    if (step.mode === 'screen' && attempts.some(a => a.pts != null)) {
      // timed tap drills: time is inside the score, so there is no separate speed bar
      const rs = attempts.filter(a => a.d === 'find' || a.d === 'build' || a.d === 'name'), sc = screenScore(rs);
      out.n = rs.length; out.acc = sc.acc; out.pts = sc.pts; out.tot = sc.tot; out.timed = true;
      out.speed = median(rs.filter(a => !a.to).map(a => a.ms / Math.max(1, a.n || 1))); out.speedKind = 'ms';
      out.valid = out.n >= 8 || (step.kind === 'build' && out.n >= 5);
      out.pass = out.valid && out.acc >= A && out.keys >= st.minKeys;
      if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : 'keys';
      return out;
    }
    const finds = attempts.filter(a => a.d === 'find' || a.d === 'build');
    const calls = attempts.filter(a => a.d === 'call');
    const names = attempts.filter(a => a.d === 'name');
    const sweeps = attempts.filter(a => a.d === 'sweep');
    const parts = [];
    if (finds.length) {
      const taps = finds.reduce((s, a) => s + a.n, 0), errs = finds.reduce((s, a) => s + (a.e || 0), 0);
      const sp = median(finds.map(a => a.ms / Math.max(1, a.n)));
      parts.push({ n: finds.length, acc: taps / (taps + errs), sp, lim: step.kind === 'build' ? st.speedMs * 1.25 : st.speedMs });
    }
    if (names.length) parts.push({ n: names.length, acc: names.filter(a => a.c).length / names.length, sp: median(names.map(a => a.ms)), lim: st.speedMs });
    if (calls.length) { const ok = calls.filter(a => a.c); parts.push({ n: calls.length, acc: ok.length / calls.length, sp: median(ok.map(a => a.ms)), lim: st.speedMs + 500 }); }
    if (sweeps.length) {
      const nn = sweeps.reduce((s, a) => s + a.n, 0), ee = sweeps.reduce((s, a) => s + (a.e || 0), 0);
      parts.push({ n: sweeps.length, acc: nn / (nn + ee), sp: median(sweeps.map(a => a.ms / Math.max(1, a.n))), lim: st.speedMs * 1.2 });
    }
    if (!parts.length) return out;
    out.n = Math.min.apply(null, parts.map(p => p.n));
    out.acc = Math.min.apply(null, parts.map(p => p.acc));
    out.speed = Math.max.apply(null, parts.map(p => p.sp == null ? 99999 : p.sp));
    out.speedKind = 'ms';
    out.valid = out.n >= 8 || (step.kind === 'sweep' && out.n >= 5) || (step.kind === 'build' && out.n >= 5);
    const speedOK = parts.every(p => p.sp != null && p.sp <= p.lim);
    out.pass = out.valid && out.acc >= A && speedOK && out.keys >= st.minKeys;
    if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : !speedOK ? 'speed' : 'keys';
    return out;
  }
  function needFor(step, st) { return step && step.track === 'screen' ? 1 : st.sessionsNeeded; }
  function recordResult(prog, unitId, step, ev, sid, st) {
    prog[unitId] = prog[unitId] || {};
    const e = prog[unitId][step.key] = prog[unitId][step.key] || { sessions: [], mastered: false };
    if (ev.valid) {
      e.sessions.push({ sid, ts: Date.now(), n: ev.n, acc: Math.round(ev.acc * 1000) / 1000, speed: ev.speed == null ? null : Math.round(ev.speed), pass: ev.pass, keys: ev.keys, tm: ev.timed ? 1 : undefined });
      if (e.sessions.length > 30) e.sessions.shift();
      const need = needFor(step, st), last = e.sessions.slice(-need);
      if (!e.mastered && last.length >= need && last.every(x => x.pass)) { e.mastered = true; e.masteredAt = Date.now(); }
    }
    return e;
  }
  function stepStatus(prog, u, k, st) {
    const e = entry(prog, u, k), unlocked = stepUnlocked(prog, u, k, st);
    const need = needFor(stepDef(k), st);
    const recentPass = e.sessions.slice(-need).filter(x => x.pass).length;
    const last = e.sessions[e.sessions.length - 1];
    return { mastered: !!e.mastered, unlocked, recentPass, need, last, best: e.sessions.reduce((b, x) => (!b || x.acc > b.acc) ? x : b, null), count: e.sessions.length };
  }
  function unitProgress(prog, u) {
    const done = CORE.filter(s => isMastered(prog, u, s.key)).length, adv = ADV.filter(s => isMastered(prog, u, s.key)).length;
    return { core: done / CORE.length, adv: adv / ADV.length, coreDone: done, coreTotal: CORE.length, advDone: adv, advTotal: ADV.length };
  }

  Object.assign(CT, { SCREEN_GRACE_MS, SCREEN_TIME_OFFSETS, screenAllowMs, timeCredit, screenScore, SCREEN, PLAY, SCR, screenFrontier, planScreen, needFor, STEPS, stepDef, CORE, ADV, isMastered, coreDone, unitUnlocked, stepUnlocked, frontier, planGuitar, evalSegment, recordResult, stepStatus, unitProgress, tierOf, tierKey, median });
  if (typeof module !== 'undefined') module.exports = CT;
})();
