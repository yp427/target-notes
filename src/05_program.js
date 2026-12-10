'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const STEPS = [
    { key: 'tR', track: 'screen', cat: 'Screen', title: 'Find all roots', kind: 'task', mode: 'screen', tasks: ['R'], core: true, blurb: 'A random key and shape each question. Tap every root in the position.' },
    { key: 't3', track: 'screen', cat: 'Screen', title: 'Find all 3rds', kind: 'task', mode: 'screen', tasks: ['3'], core: true, blurb: 'Tap every 3rd in the position. Nothing is marked.' },
    { key: 't5', track: 'screen', cat: 'Screen', title: 'Find all 5ths', kind: 'task', mode: 'screen', tasks: ['5'], core: true, blurb: 'Tap every 5th in the position.' },
    { key: 'tR3', track: 'screen', cat: 'Screen', title: 'Roots, then 3rds', kind: 'task', mode: 'screen', tasks: ['R', '3'], core: true, blurb: 'All the roots first, then all the 3rds.' },
    { key: 'tR5', track: 'screen', cat: 'Screen', title: 'Roots, then 5ths', kind: 'task', mode: 'screen', tasks: ['R', '5'], core: true, blurb: 'All the roots first, then all the 5ths.' },
    { key: 't35', track: 'screen', cat: 'Screen', title: '3rds, then 5ths', kind: 'task', mode: 'screen', tasks: ['3', '5'], core: true, blurb: 'All the 3rds first, then all the 5ths.' },
    { key: 'tR35', track: 'screen', cat: 'Screen', title: 'Roots, 3rds, 5ths', kind: 'task', mode: 'screen', tasks: ['R', '3', '5'], core: true, blurb: 'The whole chord, one degree at a time, in order.' },
    { key: 'play3', track: 'play', cat: 'Play', title: 'Play a 3rd', kind: 'degree', mode: 'play', degs: ['3'], core: true, blurb: 'Play any 3rd in the position, fast.' },
    { key: 'play5', track: 'play', cat: 'Play', title: 'Play a 5th', kind: 'degree', mode: 'play', degs: ['5'], core: true, blurb: 'Play any 5th in the position, fast.' },
    { key: 'playmix', track: 'play', cat: 'Play', title: 'Call and response', kind: 'degree', mode: 'play', degs: ['R', '3', '5'], core: true, blurb: 'Root, 3rd or 5th, called at random.' },
    { key: 'sweep', track: 'play', cat: 'Play', title: 'Sweeps', kind: 'sweep', mode: 'play', degs: ['R', '3', '5'], core: true, blurb: 'Play every one of a degree, low to high, then back down.' },
    { key: 'L1r', track: 'play', cat: 'Land', rung: 1, title: 'One chord · root', kind: 'land', plan: 'fixed', deg: 'R', core: true, blurb: 'Land the root on beat 1 as the loop comes around.' },
    { key: 'L1t', track: 'play', cat: 'Land', rung: 1, title: 'One chord · 3rd', kind: 'land', plan: 'fixed', deg: '3', core: true, blurb: 'Land the 3rd on beat 1.' },
    { key: 'L1f', track: 'play', cat: 'Land', rung: 1, title: 'One chord · 5th', kind: 'land', plan: 'fixed', deg: '5', core: true, blurb: 'Land the 5th on beat 1.' },
    { key: 'L1a', track: 'play', cat: 'Land', rung: 1, title: 'One chord · announced', kind: 'land', plan: 'announced', core: true, blurb: 'The target changes each loop and is shown ahead.' },
    { key: 'L1l', track: 'play', cat: 'Land', rung: 1, title: 'One chord · called live', kind: 'land', plan: 'live', core: true, blurb: 'The target appears two beats before the landing.' },
    { key: 'L2a', track: 'play', cat: 'Land', rung: 2, title: 'I–IV · announced', kind: 'land', plan: 'announced', core: true, blurb: 'Two chords, two bars each. Land on both.' },
    { key: 'L2l', track: 'play', cat: 'Land', rung: 2, title: 'I–IV · called live', kind: 'land', plan: 'live', core: true, blurb: 'Targets appear two beats ahead.' },
    { key: 'L3a', track: 'play', cat: 'Land', rung: 3, title: 'ii–V–I · announced', kind: 'land', plan: 'announced', core: false, blurb: 'Land on the I chord.' },
    { key: 'L3l', track: 'play', cat: 'Land', rung: 3, title: 'ii–V–I · called live', kind: 'land', plan: 'live', core: false, blurb: 'Land on the I chord, target called late.' },
    { key: 'L4a', track: 'play', cat: 'Land', rung: 4, title: 'Four chords · announced', kind: 'land', plan: 'announced', core: false, blurb: 'Land on every chord change.' },
    { key: 'L4l', track: 'play', cat: 'Land', rung: 4, title: 'Four chords · called live', kind: 'land', plan: 'live', core: false, blurb: 'Land on every chord change, targets called live.' }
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
    return { unitId: SCR, segs: [{ unitId: SCR, stepKey: key, count, sec: 3600, role: 'main' }], count, main: key, screen: true };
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

  // ---- packets ----
  function planPacket(prog, st, minutes, unitOverride) {
    const f = frontier(prog, st);
    if (!f) return null;
    const unitId = unitOverride || f.unitId;
    const main = stepDef(unitOverride ? (CORE.concat(ADV).find(s => !isMastered(prog, unitId, s.key) && stepUnlocked(prog, unitId, s.key, st)) || stepDef('L1r')).key : f.stepKey);
    const mastered = masteredList(prog, unitId).filter(k => k !== main.key);
    let review = null;
    if (mastered.length) {
      const other = mastered.filter(k => stepDef(k).kind !== main.kind || stepDef(k).mode !== main.mode);
      const pool = other.length ? other : mastered;
      review = pool[Math.floor(Math.random() * pool.length)];
    } else if (CT.UNITS.findIndex(x => x.id === unitId) > 0) {
      const pu = CT.UNITS[CT.UNITS.findIndex(x => x.id === unitId) - 1].id, pm = masteredList(prog, pu);
      if (pm.length) { return mkPlan(unitId, main, { unit: pu, key: pm[pm.length - 1] }, minutes); }
    }
    return mkPlan(unitId, main, review ? { unit: unitId, key: review } : null, minutes);
  }
  function mkPlan(unitId, main, rev, minutes) {
    const segs = [];
    const total = minutes * 60;
    const wantsJam = minutes >= 15;
    let revSec = 0, jamSec = 0;
    if (rev && minutes >= 10) revSec = minutes >= 15 ? 150 : 100;
    if (wantsJam) jamSec = 150;
    const mainSec = total - revSec - jamSec;
    if (rev && revSec) segs.push({ unitId: rev.unit, stepKey: rev.key, sec: revSec, role: 'review' });
    segs.push({ unitId, stepKey: main.key, sec: mainSec, role: 'main' });
    if (jamSec) segs.push({ unitId, stepKey: 'jam', sec: jamSec, role: 'jam' });
    return { unitId, segs, minutes, main: main.key };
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
      out.n = qs.size; out.acc = taps ? taps / (taps + errs) : 0; out.speed = median(fr.map(a => a.ms / Math.max(1, a.n))); out.speedKind = 'ms';
      out.keys = new Set(fr.map(a => a.k + a.q)).size;
      out.valid = qs.size >= 10; out.pass = out.valid && out.acc >= A;
      if (out.valid && !out.pass) out.note = 'accuracy';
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
      e.sessions.push({ sid, ts: Date.now(), n: ev.n, acc: Math.round(ev.acc * 1000) / 1000, speed: ev.speed == null ? null : Math.round(ev.speed), pass: ev.pass, keys: ev.keys });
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

  Object.assign(CT, { SCREEN, PLAY, SCR, screenFrontier, planScreen, needFor, STEPS, stepDef, CORE, ADV, isMastered, coreDone, unitUnlocked, stepUnlocked, frontier, planPacket, evalSegment, recordResult, stepStatus, unitProgress, tierOf, tierKey, median });
  if (typeof module !== 'undefined') module.exports = CT;
})();
