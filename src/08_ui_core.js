'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DEGCOL = { R: 'var(--R)', '3': 'var(--T)', '5': 'var(--F)', '7': 'var(--S)' };
  const DEGHEX = DEGCOL; // theme colours come from CSS variables (see style.css, light and dark)
  const SVGNS = 'http://www.w3.org/2000/svg';
  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
  const INLAYS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1 };

  // ------------------------------------------------------------------ fretboard
  // o: {pl, orient:'v'|'h', dots:[{s,f,kind,deg,label}], interactive, fretNums}
  function boardSVG(o) {
    const pl = o.pl, lo = Math.max(1, pl.lo), hi = pl.hi, rows = hi - lo + 1;
    const vert = o.orient !== 'h';
    const dots = o.dots || [];
    let W, H, left, top, cell, sp, xOf, yOf;
    if (vert) {
      W = 340; left = 54; top = 56; const right = 24; sp = (W - left - right) / 5;
      cell = rows > 8 ? 44 : rows > 6 ? 52 : 64; H = top + rows * cell + 18;
      xOf = s => left + s * sp; yOf = f => top + (f - lo) * cell + cell / 2;
    } else {
      left = 50; top = 34; cell = rows > 8 ? 58 : 70; sp = 36; W = left + rows * cell + 20; H = top + 5 * sp + 30;
      xOf = f => left + (f - lo) * cell + cell / 2; yOf = s => top + (5 - s) * sp;
    }
    const P = (s, f) => vert ? [xOf(s), yOf(f)] : [xOf(f), yOf(s)];
    let g = '';
    g += `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="var(--sv-board)" stroke="var(--sv-edge)"/>`;
    // frets
    for (let i = 0; i <= rows; i++) {
      const nut = (i === 0 && lo <= 1);
      if (vert) { const y = top + i * cell; g += `<line x1="${left - 6}" x2="${left + 5 * sp + 6}" y1="${y}" y2="${y}" stroke="${nut ? 'var(--sv-nut)' : 'var(--sv-fret)'}" stroke-width="${nut ? 5 : 2}"/>`; }
      else { const x = left + i * cell; g += `<line y1="${top - 6}" y2="${top + 5 * sp + 6}" x1="${x}" x2="${x}" stroke="${nut ? 'var(--sv-nut)' : 'var(--sv-fret)'}" stroke-width="${nut ? 5 : 2}"/>`; }
    }
    // inlays
    for (let f = lo; f <= hi; f++) {
      if (!INLAYS[f]) continue;
      const mid = vert ? [left + 2.5 * sp, yOf(f)] : [xOf(f), top + 2.5 * sp];
      const offs = INLAYS[f] === 2 ? [-sp * 0.9, sp * 0.9] : [0];
      offs.forEach(d => { const c = vert ? [mid[0] + d, mid[1]] : [mid[0], mid[1] + d]; g += `<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="var(--sv-inlay)"/>`; });
    }
    // strings
    const sw = [3.4, 2.9, 2.4, 1.9, 1.5, 1.2];
    for (let s = 0; s < 6; s++) {
      if (vert) { const x = xOf(s); g += `<line x1="${x}" x2="${x}" y1="${top - 2}" y2="${top + rows * cell + 2}" stroke="var(--sv-string)" stroke-width="${sw[s]}" stroke-linecap="round"/>`; g += `<text x="${x}" y="${top - 26}" fill="var(--sv-label)" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`; }
      else { const y = yOf(s); g += `<line y1="${y}" y2="${y}" x1="${left - 2}" x2="${left + rows * cell + 2}" stroke="var(--sv-string)" stroke-width="${sw[s]}" stroke-linecap="round"/>`; g += `<text x="${left - 30}" y="${y + 4}" fill="var(--sv-label)" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`; }
    }
    // fret numbers
    for (let f = lo; f <= hi; f++) {
      const hl = o.hlFret === f, fx = vert ? 20 : xOf(f), fy = vert ? yOf(f) : top + 5 * sp + 19;
      if (hl) g += `<circle cx="${fx}" cy="${fy}" r="13" fill="${DEGHEX.R}"/>`;
      g += `<text x="${fx}" y="${fy + 5}" fill="${hl ? 'var(--ink)' : 'var(--sv-label)'}" font-size="13" font-weight="${hl ? 800 : 600}" text-anchor="middle">${f}</text>`;
    }
    // dots
    dots.forEach(d => {
      const [x, y] = P(d.s, d.f), col = DEGHEX[d.deg] || 'var(--qbg)';
      if (d.kind === 'found') g += `<circle cx="${x}" cy="${y}" r="17" fill="${col}"/><text x="${x}" y="${y + 5}" font-size="14" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(d.label || '')}</text>`;
      else if (d.kind === 'root') g += `<circle cx="${x}" cy="${y}" r="13" fill="var(--sv-rootbg)" stroke="${DEGHEX.R}" stroke-width="2"/><text x="${x}" y="${y + 4.5}" font-size="12" font-weight="800" text-anchor="middle" fill="${DEGHEX.R}">R</text>`;
      else if (d.kind === 'hint') g += `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" font-size="13" font-weight="800" text-anchor="middle" fill="${col}">${esc(d.label || '')}</text>`;
      else if (d.kind === 'target') g += `<circle class="bt" cx="${x}" cy="${y}" r="19" fill="var(--qbg)"/><text x="${x}" y="${y + 6}" font-size="17" font-weight="800" text-anchor="middle" fill="var(--qink)">?</text>`;
      else if (d.kind === 'wrong') g += `<circle class="flash" cx="${x}" cy="${y}" r="16" fill="var(--sv-badbg)" stroke="var(--bad)" stroke-width="2"/><text x="${x}" y="${y + 5}" font-size="16" font-weight="800" text-anchor="middle" fill="var(--bad)">×</text>`;
    });
    if (o.interactive) {
      for (let s = 0; s < 6; s++) for (let f = lo; f <= hi; f++) {
        const [x, y] = P(s, f);
        g += `<circle class="hit" data-s="${s}" data-f="${f}" cx="${x}" cy="${y}" r="${vert ? Math.min(sp, cell) / 2 + 1 : Math.min(sp, cell) / 2}" fill="transparent"/>`;
      }
    }
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="${SVGNS}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${W}/${H}">${g}</svg>`;
  }

  // ------------------------------------------------------------------ staff (Guitar pathway)
  const LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];
  function spell(rootName, steps, semis) {
    const li = LET.indexOf(rootName[0]); const acc0 = rootName.slice(1);
    const rootPc = (NAT[li] + (acc0 === '#' ? 1 : acc0 === 'b' ? -1 : 0) + 12) % 12;
    const tl = (li + steps) % 7, tpc = (rootPc + semis) % 12;
    const d = ((tpc - NAT[tl] + 18) % 12) - 6;
    return LET[tl] + (d === 1 ? '♯' : d === 2 ? '𝄪' : d === -1 ? '♭' : d === -2 ? '♭♭' : '');
  }
  function toneName(rootName, deg, third, fifth) {
    if (deg === 'R') return spell(rootName, 0, 0);
    if (deg === '3') return spell(rootName, 2, third);
    if (deg === '7') return spell(rootName, 6, third === 3 ? 10 : 11);
    return spell(rootName, 4, fifth || 7);
  }
  const prettyChord = n => { n = String(n); const r = n[0] + (n[1] === 'b' ? '♭' : n[1] === '#' ? '♯' : ''), rest = n.slice(n[1] === 'b' || n[1] === '#' ? 2 : 1); return r + rest.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯'); };
  const ST = { top: 66, gap: 11, sym: 34 };
  function staffLines(x0, x1) { let g = ''; for (let i = 0; i < 5; i++) { const y = ST.top + i * ST.gap; g += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="var(--sv-staff)" stroke-width="1.4"/>`; } return g; }
  function slash(x, dim) { const m = ST.top + 2 * ST.gap; return `<line x1="${x - 6}" y1="${m + 9}" x2="${x + 6}" y2="${m - 9}" stroke="${dim ? 'var(--sv-slashdim)' : 'var(--sv-slash)'}" stroke-width="6" stroke-linecap="round"/>`; }
  function badge(x, mk, r) {
    r = r || 19; const m = ST.top + 2 * ST.gap, col = mk.hidden ? 'var(--sv-hidden)' : (DEGHEX[mk.deg] || 'var(--qbg)');
    let g = '';
    if (mk.res) g += `<circle cx="${x}" cy="${m}" r="${r + 5}" fill="none" stroke="${mk.res === 'hit' ? 'var(--good)' : 'var(--bad)'}" stroke-width="4"/>`;
    g += `<circle cx="${x}" cy="${m}" r="${r}" fill="${col}"/><text x="${x}" y="${m + r * 0.36}" font-size="${Math.round(r)}" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(mk.hidden ? '?' : mk.label)}</text>`;
    if (mk.answer) g += `<text x="${x}" y="${ST.top + 4 * ST.gap + 34}" font-size="18" font-weight="700" text-anchor="middle" fill="${col}">${esc(mk.answer)}</text>`;
    return g;
  }
  // o: { bars:[{t, sym, countIn}], marks:[{t, deg, label, hidden, res}], t0, spb, B, end }
  function staffStrip(o) {
    const B = o.B, X = t => (t - o.t0) / o.spb * B + 20, W = Math.ceil(X(o.end)) + 40, H = 170;
    let g = staffLines(0, W);
    o.bars.forEach(b => {
      const x = X(b.t);
      // the bar line sits exactly on beat 1; each beat fills the cell that follows its start
      g += `<line x1="${x}" x2="${x}" y1="${ST.top - 6}" y2="${ST.top + 4 * ST.gap + 6}" stroke="var(--sv-string)" stroke-width="2.5"/>`;
      if (b.sym) g += `<text x="${x + 4}" y="${ST.sym}" font-size="24" font-weight="700" fill="var(--text)">${esc(prettyChord(b.sym))}</text>`;
      if (b.countIn) g += `<text x="${x + 4}" y="${ST.sym}" font-size="16" font-weight="600" fill="var(--dim)">count-in</text>`;
      for (let i = 0; i < 4; i++) { const tb = b.t + i * o.spb; if (!o.marks.some(m => Math.abs(m.t - tb) < o.spb * 0.1)) g += slash(X(tb) + B / 2, b.countIn); }
    });
    const r = Math.min(19, B / 2 + 2);
    o.marks.forEach(m => { g += badge(X(m.t) + B / 2, m, r); });
    return { svg: `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="${SVGNS}">${g}</svg>`, W, x0: 20 };
  }
  function staffCard(o) {
    const W = 360, B = 70, x0 = 50;
    let g = staffLines(10, W - 10) + `<line x1="10" x2="10" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="var(--dim2)" stroke-width="2"/><line x1="${W - 10}" x2="${W - 10}" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="var(--dim2)" stroke-width="2"/>`;
    g += `<text x="${x0 - 18}" y="${ST.sym}" font-size="28" font-weight="700" fill="var(--text)">${esc(prettyChord(o.sym))}</text>`;
    g += badge(x0, o.mark);
    for (let i = 1; i < 4; i++) g += slash(x0 + i * B + 20, true);
    return `<svg class="staffcard" viewBox="0 0 ${W} 170" xmlns="${SVGNS}">${g}</svg>`;
  }
  // ------------------------------------------------------------------ CAGED shape diagram
  // A small horizontal neck for the current position: low E at the bottom, each shape's R/3/5 in its
  // colour, joined string to string, roots as rings. Two shapes blend into each other where they meet.
  const SHAPECOL = { C: 'var(--shC)', A: 'var(--shA)', G: 'var(--shG)', E: 'var(--shE)', D: 'var(--shD)' };
  // The chord voicing that gives each shape its name: one note per string, frets relative to the root on the
  // shape's anchor string (from the open C, A, G, E and D chords). 3rds sit a fret lower on minor chords.
  const VOICING = {
    C: [[0, -3, '3'], [1, 0, 'R'], [2, -1, '3'], [3, -3, '5'], [4, -2, 'R'], [5, -3, '3']],
    A: [[0, 0, '5'], [1, 0, 'R'], [2, 2, '5'], [3, 2, 'R'], [4, 2, '3'], [5, 0, '5']],
    G: [[0, 0, 'R'], [1, -1, '3'], [2, -3, '5'], [3, -3, 'R'], [4, -3, '3'], [5, 0, 'R']],
    E: [[0, 0, 'R'], [1, 2, '5'], [2, 2, 'R'], [3, 1, '3'], [4, 0, '5'], [5, 0, 'R']],
    D: [[2, 0, 'R'], [3, 2, '5'], [4, 3, 'R'], [5, 2, '3']]
  };
  let cagedN = 0;
  function cagedDiagram(pl, o) {
    o = o || {};
    const parts = (pl.parts || []).slice().sort((a, b) => a.lo - b.lo);
    if (!parts.length) return '';
    const lo = Math.max(0, Math.min.apply(null, parts.map(p => p.lo))), hi = Math.max.apply(null, parts.map(p => p.hi));
    const c0 = Math.max(1, lo), cols = hi - c0 + 1, open = lo === 0;
    const cell = 30, sp = 12, left = 12 + (open ? cell * 0.55 : 0), top = 11, bot = top + 5 * sp, W = left + cols * cell + 12, H = bot + 23;
    const xb = f => left + (f - c0 + 1) * cell, xf = f => f === 0 ? left - cell * 0.42 : xb(f) - cell / 2, ys = s => top + (5 - s) * sp;
    const id = 'cg' + (++cagedN), x0 = xb(c0 - 1), x1 = xb(hi);
    const ctr = p => (p.lo + p.hi) / 2;
    // background: each shape's colour over its window; across an overlap (or the boundary) one fades into the next
    const stops = [], at = (x, col, a) => stops.push(`<stop offset="${Math.max(0, Math.min(1, (x - x0) / (x1 - x0))).toFixed(3)}" stop-color="${col}" stop-opacity="${a}"/>`);
    const A = 0.17, fade = cell * 0.45;
    at(x0, SHAPECOL[parts[0].shape], 0); at(x0 + fade, SHAPECOL[parts[0].shape], A);
    for (let i = 1; i < parts.length; i++) {
      const a = parts[i - 1], b = parts[i];
      let bx0 = xb(Math.max(c0, b.lo) - 1), bx1 = xb(a.hi);
      if (bx1 - bx0 < cell) { const m = (bx0 + bx1) / 2; bx0 = m - cell * 0.6; bx1 = m + cell * 0.6; }
      at(bx0, SHAPECOL[a.shape], A); at(bx1, SHAPECOL[b.shape], A);
    }
    const last = SHAPECOL[parts[parts.length - 1].shape];
    at(x1 - fade, last, A); at(x1, last, 0);
    let g = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x0}" x2="${x1}" y1="0" y2="0">${stops.join('')}</linearGradient></defs>`;
    g += `<rect x="${x0}" y="${top - 7}" width="${x1 - x0}" height="${bot - top + 14}" fill="url(#${id})"/>`;
    for (let f = c0; f <= hi; f++) {
      if (!INLAYS[f]) continue;
      const offs = INLAYS[f] === 2 ? [-sp, sp] : [0];
      offs.forEach(d => { g += `<circle cx="${xb(f) - cell / 2}" cy="${top + 2.5 * sp + d}" r="2.6" fill="var(--sv-cinlay)"/>`; });
    }
    for (let f = c0 - 1; f <= hi; f++) {
      const nut = f === 0;
      g += `<line x1="${xb(f)}" x2="${xb(f)}" y1="${top - (nut ? 2 : 0)}" y2="${bot + (nut ? 2 : 0)}" stroke="${nut ? 'var(--sv-slash)' : 'var(--sv-cfret)'}" stroke-width="${nut ? 3 : 1.2}"/>`;
    }
    for (let s = 0; s < 6; s++) g += `<line x1="${open ? left - cell * 0.75 : x0}" x2="${x1}" y1="${ys(s)}" y2="${ys(s)}" stroke="var(--sv-cstring)" stroke-width="${(1.5 - s * 0.12).toFixed(2)}"/>`;
    // each shape's chord voicing is joined string to string; a tone takes the colour of the voicing it belongs to,
    // otherwise of the shape whose window holds it (nearest centre where windows overlap)
    const tones = pl.tones || [], at2 = (s, f) => tones.find(t => t.s === s && t.f === f);
    const owner = new Map();
    parts.forEach(p => {
      const pts = (VOICING[p.shape] || []).map(([s, off, d]) => at2(s, p.r + off - (d === '3' && pl.q === 'minor' ? 1 : 0))).filter(Boolean);
      pts.forEach(t => owner.set(t, p));
      if (pts.length > 1) g += `<polyline points="${pts.map(t => xf(t.f) + ',' + ys(t.s)).join(' ')}" fill="none" stroke="${SHAPECOL[p.shape]}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".8"/>`;
    });
    const own = t => { if (owner.has(t)) return owner.get(t); const inn = parts.filter(p => t.f >= p.lo && t.f <= p.hi); const c = inn.length ? inn : parts; return c.reduce((b, p) => Math.abs(ctr(p) - t.f) < Math.abs(ctr(b) - t.f) ? p : b, c[0]); };
    const byPart = parts.map(() => []);
    tones.forEach(t => byPart[parts.indexOf(own(t))].push(t));
    byPart.forEach((ts, i) => {
      const col = SHAPECOL[parts[i].shape];
      ts.forEach(t => {
        const x = xf(t.f), y = ys(t.s), lab = CT.degLabel(t.deg, pl.q);
        if (t.deg === 'R') g += `<circle cx="${x}" cy="${y}" r="5.6" fill="var(--sv-croot)" stroke="${col}" stroke-width="1.8"/><text x="${x}" y="${y + 2.6}" font-size="7.2" font-weight="800" text-anchor="middle" fill="${col}">R</text>`;
        else g += `<circle cx="${x}" cy="${y}" r="6.2" fill="${col}"/><text x="${x}" y="${y + 2.6}" font-size="${lab.length > 1 ? 6.4 : 7.4}" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(lab)}</text>`;
      });
    });
    // fret labels under each shape's root fret, as in the reference
    let lastX = -99;
    parts.forEach(p => {
      if (p.r == null || p.r < c0) return; const x = xb(p.r) - cell / 2;
      if (Math.abs(x - lastX) < cell * 1.2) return; lastX = x;
      g += `<text x="${x}" y="${bot + 17}" font-size="9" font-weight="700" text-anchor="middle" fill="${SHAPECOL[p.shape]}">${p.r}fr</text>`;
    });
    const scale = o.scale || 1.45;
    return `<svg class="caged" viewBox="0 0 ${W} ${H}" width="${Math.round(W * scale)}" height="${Math.round(H * scale)}" xmlns="${SVGNS}" role="img" aria-label="${esc(pl.shapeLabel)} diagram">${g}</svg>`;
  }
  function isLandscape() { return window.matchMedia && window.matchMedia('(orientation: landscape)').matches; }
  function boardOrient(settings) {
    if (settings.board === 'vertical') return 'v'; if (settings.board === 'horizontal') return 'h';
    return isLandscape() ? 'h' : 'v';
  }
  const fmtMs = ms => ms == null ? '–' : (ms / 1000).toFixed(1) + ' s';
  const pct = x => x == null ? '–' : Math.round(x * 100) + '%';
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtDate = t => { const d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };

  CT.ui = { $, $$, esc, DEGCOL, DEGHEX, SHAPECOL, cagedDiagram, boardSVG, staffStrip, staffCard, toneName, spell, boardOrient, fmtMs, pct, mmss, fmtDate, isLandscape };
  if (typeof module !== 'undefined') module.exports = CT;
})();
