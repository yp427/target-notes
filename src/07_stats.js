'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const DAY = 86400000;
  const median = a => CT.median(a);
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const IV = ['root', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
  const PCN = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const dayKey = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

  function accOf(rs) {
    if (!rs.length) return null;
    const scr = rs.filter(r => r.d === 'find' || r.d === 'build' || r.d === 'sweep');
    const oth = rs.filter(r => !(r.d === 'find' || r.d === 'build' || r.d === 'sweep'));
    let good = 0, tot = 0;
    // timed screen records carry pts (note points earned out of n); older ones count taps against misses
    rs.filter(r => r.pts != null).forEach(r => { good += r.pts; tot += r.n || 1; });
    scr.filter(r => r.pts == null).forEach(r => { good += r.n || 1; tot += (r.n || 1) + (r.e || 0); });
    oth.filter(r => r.pts == null).forEach(r => { good += r.c ? 1 : 0; tot += 1; });
    return tot ? good / tot : null;
  }
  function speedOf(rs) {
    const v = [];
    rs.forEach(r => {
      if (r.to) return; // timed out: no answer time
      if (r.d === 'find' || r.d === 'build' || r.d === 'sweep') v.push(r.ms / Math.max(1, r.n || 1));
      else if ((r.d === 'call' && r.c) || r.d === 'name') v.push(r.ms);
    });
    return v.length ? median(v) : null;
  }
  function range(now, days) {
    if (days === 'all') return { from: 0, to: now + 1, pfrom: null, pto: null };
    if (days === 1) { const s = startOfDay(now); return { from: s, to: now + 1, pfrom: s - DAY, pto: s }; }
    const from = startOfDay(now) - (days - 1) * DAY;
    return { from, to: now + 1, pfrom: from - days * DAY, pto: from };
  }
  function summarize(o) {
    const now = o.now || Date.now(), rg = range(now, o.days), log = o.log.filter(r => r.d !== 'jam');
    const cur = log.filter(r => r.t >= rg.from && r.t < rg.to);
    const prev = rg.pfrom == null ? [] : log.filter(r => r.t >= rg.pfrom && r.t < rg.pto);
    const sess = o.sessions.filter(s => s.ts >= rg.from && s.ts < rg.to);
    const psess = rg.pfrom == null ? [] : o.sessions.filter(s => s.ts >= rg.pfrom && s.ts < rg.pto);
    const S = { days: o.days, n: cur.length, from: rg.from };
    S.sessions = sess.length; S.incomplete = sess.filter(s => s.incomplete).length;
    S.minutes = Math.round(sess.reduce((a, s) => a + (s.activeMs || 0), 0) / 60000);
    S.pminutes = Math.round(psess.reduce((a, s) => a + (s.activeMs || 0), 0) / 60000);
    S.psessions = psess.length;
    S.daysPracticed = new Set(sess.map(s => dayKey(s.ts))).size;
    // streak (all-time)
    const dset = new Set(o.sessions.map(s => dayKey(s.ts)));
    let streak = 0, d = startOfDay(now); if (!dset.has(dayKey(d))) d -= DAY;
    while (dset.has(dayKey(d))) { streak++; d -= DAY; }
    S.streak = streak;
    S.acc = accOf(cur); S.pacc = accOf(prev); S.speed = speedOf(cur); S.pspeed = speedOf(prev);
    // heatmap: unit x degree
    S.units = {};
    CT.UNITS.forEach(u => {
      S.units[u.id] = {};
      ['R', '3', '5'].forEach(dg => {
        const rs = cur.filter(r => r.u === u.id && r.g === dg && r.d !== 'land');
        const acc = accOf(rs), sp = speedOf(rs);
        let score = null;
        if (rs.length >= 3 && acc != null && sp != null) score = clamp(acc * 0.55 + (1 - clamp((sp / (o.speedMs || 2000) - 0.4) / 1.6, 0, 1)) * 0.45, 0, 1);
        S.units[u.id][dg] = { n: rs.length, acc, speed: sp, score };
      });
    });
    // landing stats
    const lands = cur.filter(r => r.d === 'land');
    S.land = { n: lands.length, acc: lands.length ? lands.filter(r => r.c).length / lands.length : null, byDeg: {}, byStyle: {}, byMode: {}, byRung: {} };
    ['R', '3', '5'].forEach(dg => { const rs = lands.filter(r => r.g === dg), off = rs.filter(r => r.c && r.off != null).map(r => r.off); S.land.byDeg[dg] = { n: rs.length, acc: rs.length ? rs.filter(r => r.c).length / rs.length : null, off: off.length ? mean(off) : null, offN: off.length }; });
    Object.keys(CT.STYLES).forEach(sid => { const rs = lands.filter(r => r.st === sid), off = rs.filter(r => r.c && r.off != null).map(r => r.off); S.land.byStyle[sid] = { n: rs.length, acc: rs.length ? rs.filter(r => r.c).length / rs.length : null, off: off.length ? mean(off) : null, offN: off.length }; });
    ['b', 'a'].forEach(m => { const rs = lands.filter(r => r.an === m), off = rs.filter(r => r.c && r.off != null).map(r => r.off); S.land.byMode[m] = { n: rs.length, acc: rs.length ? rs.filter(r => r.c).length / rs.length : null, off: off.length ? mean(off) : null }; });
    [1, 2, 3, 4].forEach(g => { const rs = lands.filter(r => r.rung === g); S.land.byRung[g] = { n: rs.length, acc: rs.length ? rs.filter(r => r.c).length / rs.length : null }; });
    const offAll = lands.filter(r => r.c && r.off != null).map(r => r.off);
    S.land.off = offAll.length ? mean(offAll) : null; S.land.offN = offAll.length;
    // misses: what was played instead
    const conf = {};
    cur.forEach(r => {
      if (r.c) return;
      if (r.d === 'name' && r.p) { const k = (r.g) + '>' + r.p; conf[k] = (conf[k] || 0) + 1; }
      else if ((r.d === 'call' || r.d === 'land') && Array.isArray(r.p) && r.p.length) { const k = r.g + '@' + r.p[0]; conf[k] = (conf[k] || 0) + 1; }
      else if (r.d === 'land' && typeof r.p === 'number') { const k = r.g + '@' + r.p; conf[k] = (conf[k] || 0) + 1; }
    });
    S.conf = Object.keys(conf).map(k => ({ k, n: conf[k] })).sort((a, b) => b.n - a.n).slice(0, 5);
    // by key
    S.keys = {};
    cur.forEach(r => { const k = r.k; const o2 = S.keys[k] = S.keys[k] || { n: 0, miss: 0 }; o2.n++; if (r.d === 'find' || r.d === 'build') { o2.miss += (r.e || 0) > 0 ? 1 : 0; } else if (!r.c) o2.miss++; });
    // trend series by day
    const byDay = {};
    cur.forEach(r => { const k = startOfDay(r.t); (byDay[k] = byDay[k] || []).push(r); });
    S.series = Object.keys(byDay).map(Number).sort((a, b) => a - b).map(t => ({ t, acc: accOf(byDay[t]), speed: speedOf(byDay[t]), n: byDay[t].length }));
    // improvement within period per cell
    S.improve = [];
    CT.UNITS.forEach(u => ['R', '3', '5'].forEach(dg => {
      const rs = cur.filter(r => r.u === u.id && r.g === dg && r.d !== 'land').sort((a, b) => a.t - b.t);
      if (rs.length < 12) return;
      const third = Math.floor(rs.length / 3), a = speedOf(rs.slice(0, third)), b = speedOf(rs.slice(-third));
      if (a != null && b != null) S.improve.push({ u: u.id, g: dg, from: a, to: b, n: rs.length });
    }));
    S.speedMs = o.speedMs || 2000;
    return S;
  }
  const pct = x => Math.round(x * 100) + '%';
  const sec = ms => (ms / 1000).toFixed(1) + ' s';
  const sgn = (x, unit) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x)) + unit;
  function unitName(id) { return CT.unitById(id).name; }
  function degPlural(dg) { return dg === 'R' ? 'roots' : dg === '3' ? '3rds' : dg === '7' ? '7ths' : '5ths'; }
  function interpret(S) {
    const out = [];
    if (!S.n) { out.push('Nothing logged in this period yet. One 20-prompt session is enough to start the picture.'); return out; }
    // practice habit
    let s = 'You practiced on ' + S.daysPracticed + (S.daysPracticed === 1 ? ' day' : ' days') + ' for ' + S.minutes + ' minutes across ' + S.sessions + (S.sessions === 1 ? ' session' : ' sessions') + '.';
    if (S.days !== 'all' && S.psessions) s += ' The previous period had ' + S.pminutes + ' minutes.';
    if (S.streak >= 2) s += ' Current streak: ' + S.streak + ' days.';
    out.push(s);
    if (S.incomplete && S.sessions && S.incomplete / S.sessions >= 0.25) out.push(S.incomplete + ' of ' + S.sessions + ' sessions were stopped early. Fewer prompts per session may fit better, since only finished sessions move the unlock tracker.');
    // overall
    if (S.acc != null) {
      let t = 'Accuracy sits at ' + pct(S.acc);
      if (S.pacc != null) { const dlt = (S.acc - S.pacc) * 100; t += Math.abs(dlt) >= 1 ? ', ' + (dlt > 0 ? 'up ' : 'down ') + Math.abs(Math.round(dlt)) + ' points on the previous period' : ', level with the previous period'; }
      if (S.speed != null) { t += '. Median response is ' + sec(S.speed) + ' per target'; if (S.pspeed != null) { const dd = S.speed - S.pspeed; if (Math.abs(dd) >= 100) t += ', ' + sec(Math.abs(dd)) + (dd < 0 ? ' faster' : ' slower') + ' than before'; } }
      out.push(t + '.');
    }
    // cells
    const cells = [];
    Object.keys(S.units).forEach(u => ['R', '3', '5'].forEach(dg => { const c = S.units[u][dg]; if (c.n >= 6 && c.speed != null) cells.push({ u, dg, speed: c.speed, acc: c.acc, score: c.score }); }));
    if (cells.length >= 2) {
      cells.sort((a, b) => a.score - b.score);
      const w = cells[0], b = cells[cells.length - 1];
      out.push('Weakest cell: ' + degPlural(w.dg) + ' in the ' + unitName(w.u) + ' position (' + sec(w.speed) + ', ' + pct(w.acc) + ' accurate). Strongest: ' + degPlural(b.dg) + ' in the ' + unitName(b.u) + ' position (' + sec(b.speed) + ').');
      const byDeg = {}; cells.forEach(c => { (byDeg[c.dg] = byDeg[c.dg] || []).push(c.speed); });
      const dgs = Object.keys(byDeg).filter(k => byDeg[k].length >= 2).map(k => ({ k, v: mean(byDeg[k]) })).sort((a, b) => b.v - a.v);
      if (dgs.length >= 2 && dgs[0].v - dgs[dgs.length - 1].v > 400) out.push(degPlural(dgs[0].k).replace(/^./, c => c.toUpperCase()) + ' are your slowest degree overall at ' + sec(dgs[0].v) + ', while ' + degPlural(dgs[dgs.length - 1].k) + ' take ' + sec(dgs[dgs.length - 1].v) + '.');
    }
    if (S.improve.length) {
      const best = S.improve.map(x => Object.assign({ d: x.from - x.to }, x)).sort((a, b) => b.d - a.d)[0];
      if (best.d > 250) out.push(degPlural(best.g).replace(/^./, c => c.toUpperCase()) + ' in the ' + unitName(best.u) + ' position went from ' + sec(best.from) + ' to ' + sec(best.to) + ' within this period.');
      const worst = S.improve.map(x => Object.assign({ d: x.to - x.from }, x)).sort((a, b) => b.d - a.d)[0];
      if (worst.d > 400) out.push(degPlural(worst.g).replace(/^./, c => c.toUpperCase()) + ' in the ' + unitName(worst.u) + ' position slowed from ' + sec(worst.from) + ' to ' + sec(worst.to) + '. Fatigue or a harder key mix could explain it.');
    }
    // confusions
    if (S.conf.length && S.conf[0].n >= 3) {
      const c = S.conf[0];
      if (c.k.indexOf('>') > 0) { const [g, p] = c.k.split('>'); out.push('Most common mix-up when naming: calling a ' + (g === 'R' ? 'root' : g === '3' ? '3rd' : '5th') + ' a ' + (p === 'R' ? 'root' : p === '3' ? '3rd' : '5th') + ' (' + c.n + ' times).'); }
      else { const [g, p] = c.k.split('@'); out.push('When you miss a ' + (g === 'R' ? 'root' : g === '3' ? '3rd' : '5th') + ' by ear and finger, the note you play most often is the ' + IV[+p] + ' (' + c.n + ' times).'); }
    }
    // landing
    const L = S.land;
    if (L.n >= 6) {
      let t = 'Landings: ' + L.n + ' attempts, ' + pct(L.acc) + ' on the target tone';
      if (L.off != null && L.offN >= 5) t += '. On average you land ' + Math.abs(Math.round(L.off)) + ' ms ' + (L.off < 0 ? 'early' : 'late');
      out.push(t + '.');
      const ds = ['R', '3', '5'].filter(k => L.byDeg[k].offN >= 5).map(k => ({ k, off: L.byDeg[k].off }));
      if (ds.length >= 2) {
        const late = ds.slice().sort((a, b) => b.off - a.off)[0], tight = ds.slice().sort((a, b) => Math.abs(a.off) - Math.abs(b.off))[0];
        if (Math.abs(late.off - tight.off) > 40 && late.k !== tight.k) out.push(degPlural(late.k).replace(/^./, c => c.toUpperCase()) + ' land ' + sgn(late.off, ' ms') + ' from the beat, while ' + degPlural(tight.k) + ' land ' + sgn(tight.off, ' ms') + '.');
      }
      const st = Object.keys(L.byStyle).filter(k => L.byStyle[k].offN >= 5);
      if (st.length >= 2) {
        const sorted = st.map(k => ({ k, off: L.byStyle[k].off })).sort((a, b) => a.off - b.off);
        const lo = sorted[0], hi = sorted[sorted.length - 1];
        if (hi.off - lo.off > 45) out.push('Feel changes your timing: ' + CT.STYLES[lo.k].name + ' runs ' + sgn(lo.off, ' ms') + ' and ' + CT.STYLES[hi.k].name + ' runs ' + sgn(hi.off, ' ms') + '.');
      }
      const b = L.byMode.b, a = L.byMode.a;
      if (b.n >= 5 && a.n >= 5 && b.acc != null && a.acc != null && Math.abs(b.acc - a.acc) > 0.08) out.push('Anticipated landings hit ' + pct(a.acc) + ' of the time versus ' + pct(b.acc) + ' for landings on the beat.');
      const rungs = [1, 2, 3, 4].filter(k => L.byRung[k].n >= 6);
      if (rungs.length >= 2) { const lowest = rungs.map(k => ({ k, acc: L.byRung[k].acc })).sort((x, y) => x.acc - y.acc)[0]; if (lowest.acc < 0.85) out.push('The ' + CT.RUNG_NAME[lowest.k] + ' loop is your least accurate level at ' + pct(lowest.acc) + '.'); }
    }
    // keys
    const ks = Object.keys(S.keys).map(k => ({ k: +k, n: S.keys[k].n, rate: S.keys[k].miss / S.keys[k].n })).filter(x => x.n >= 8 && x.rate > 0.2).sort((a, b) => b.rate - a.rate).slice(0, 3);
    if (ks.length) out.push('Keys with the most misses: ' + ks.map(x => PCN[x.k] + ' (' + pct(x.rate) + ')').join(', ') + '.');
    return out;
  }
  Object.assign(CT, { summarize, interpret, accOf, speedOf, statsRange: range, IV, PCN });
  if (typeof module !== 'undefined') module.exports = CT;
})();
