'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DEGCOL = { R: 'var(--R)', '3': 'var(--T)', '5': 'var(--F)' };
  const DEGHEX = { R: '#f6b73c', '3': '#4cc2ff', '5': '#b58cff' };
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
    g += `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="#10141a" stroke="#202833"/>`;
    // frets
    for (let i = 0; i <= rows; i++) {
      const nut = (i === 0 && lo <= 1);
      if (vert) { const y = top + i * cell; g += `<line x1="${left - 6}" x2="${left + 5 * sp + 6}" y1="${y}" y2="${y}" stroke="${nut ? '#d9dfe7' : '#2c3541'}" stroke-width="${nut ? 5 : 2}"/>`; }
      else { const x = left + i * cell; g += `<line y1="${top - 6}" y2="${top + 5 * sp + 6}" x1="${x}" x2="${x}" stroke="${nut ? '#d9dfe7' : '#2c3541'}" stroke-width="${nut ? 5 : 2}"/>`; }
    }
    // inlays
    for (let f = lo; f <= hi; f++) {
      if (!INLAYS[f]) continue;
      const mid = vert ? [left + 2.5 * sp, yOf(f)] : [xOf(f), top + 2.5 * sp];
      const offs = INLAYS[f] === 2 ? [-sp * 0.9, sp * 0.9] : [0];
      offs.forEach(d => { const c = vert ? [mid[0] + d, mid[1]] : [mid[0], mid[1] + d]; g += `<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="#1b222b"/>`; });
    }
    // strings
    const sw = [3.4, 2.9, 2.4, 1.9, 1.5, 1.2];
    for (let s = 0; s < 6; s++) {
      if (vert) { const x = xOf(s); g += `<line x1="${x}" x2="${x}" y1="${top - 2}" y2="${top + rows * cell + 2}" stroke="#8a97a6" stroke-width="${sw[s]}" stroke-linecap="round"/>`; g += `<text x="${x}" y="${top - 26}" fill="#5f6b79" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`; }
      else { const y = yOf(s); g += `<line y1="${y}" y2="${y}" x1="${left - 2}" x2="${left + rows * cell + 2}" stroke="#8a97a6" stroke-width="${sw[s]}" stroke-linecap="round"/>`; g += `<text x="${left - 30}" y="${y + 4}" fill="#5f6b79" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`; }
    }
    // fret numbers
    for (let f = lo; f <= hi; f++) {
      const hl = o.hlFret === f, fx = vert ? 20 : xOf(f), fy = vert ? yOf(f) : top + 5 * sp + 19;
      if (hl) g += `<circle cx="${fx}" cy="${fy}" r="13" fill="${DEGHEX.R}"/>`;
      g += `<text x="${fx}" y="${fy + 5}" fill="${hl ? '#0a0c0f' : '#5f6b79'}" font-size="13" font-weight="${hl ? 800 : 600}" text-anchor="middle">${f}</text>`;
    }
    // dots
    dots.forEach(d => {
      const [x, y] = P(d.s, d.f), col = DEGHEX[d.deg] || '#e9eef4';
      if (d.kind === 'found') g += `<circle cx="${x}" cy="${y}" r="17" fill="${col}"/><text x="${x}" y="${y + 5}" font-size="14" font-weight="800" text-anchor="middle" fill="#0a0c0f">${esc(d.label || '')}</text>`;
      else if (d.kind === 'root') g += `<circle cx="${x}" cy="${y}" r="13" fill="rgba(246,183,60,.12)" stroke="${DEGHEX.R}" stroke-width="2"/><text x="${x}" y="${y + 4.5}" font-size="12" font-weight="800" text-anchor="middle" fill="${DEGHEX.R}">R</text>`;
      else if (d.kind === 'hint') g += `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" font-size="13" font-weight="800" text-anchor="middle" fill="${col}">${esc(d.label || '')}</text>`;
      else if (d.kind === 'target') g += `<circle class="bt" cx="${x}" cy="${y}" r="19" fill="#e9eef4"/><text x="${x}" y="${y + 6}" font-size="17" font-weight="800" text-anchor="middle" fill="#0a0c0f">?</text>`;
      else if (d.kind === 'wrong') g += `<circle class="flash" cx="${x}" cy="${y}" r="16" fill="rgba(255,107,122,.35)" stroke="#ff6b7a" stroke-width="2"/><text x="${x}" y="${y + 5}" font-size="16" font-weight="800" text-anchor="middle" fill="#ff6b7a">×</text>`;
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
    return spell(rootName, 4, fifth || 7);
  }
  const prettyChord = n => { n = String(n); const r = n[0] + (n[1] === 'b' ? '♭' : n[1] === '#' ? '♯' : ''), rest = n.slice(n[1] === 'b' || n[1] === '#' ? 2 : 1); return r + rest.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯'); };
  const ST = { top: 66, gap: 11, sym: 34 };
  function staffLines(x0, x1) { let g = ''; for (let i = 0; i < 5; i++) { const y = ST.top + i * ST.gap; g += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="#3a4552" stroke-width="1.4"/>`; } return g; }
  function slash(x, dim) { const m = ST.top + 2 * ST.gap; return `<line x1="${x - 6}" y1="${m + 9}" x2="${x + 6}" y2="${m - 9}" stroke="${dim ? '#4a5563' : '#c9d2dc'}" stroke-width="6" stroke-linecap="round"/>`; }
  function badge(x, mk, r) {
    r = r || 19; const m = ST.top + 2 * ST.gap, col = mk.hidden ? '#6b7786' : (DEGHEX[mk.deg] || '#e9eef4');
    let g = '';
    if (mk.res) g += `<circle cx="${x}" cy="${m}" r="${r + 5}" fill="none" stroke="${mk.res === 'hit' ? '#3ddbb0' : '#ff6b7a'}" stroke-width="4"/>`;
    g += `<circle cx="${x}" cy="${m}" r="${r}" fill="${col}"/><text x="${x}" y="${m + r * 0.36}" font-size="${Math.round(r)}" font-weight="800" text-anchor="middle" fill="#0a0c0f">${esc(mk.hidden ? '?' : mk.label)}</text>`;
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
      g += `<line x1="${x}" x2="${x}" y1="${ST.top - 6}" y2="${ST.top + 4 * ST.gap + 6}" stroke="#8a97a6" stroke-width="2.5"/>`;
      if (b.sym) g += `<text x="${x + 4}" y="${ST.sym}" font-size="24" font-weight="700" fill="#e9eef4">${esc(prettyChord(b.sym))}</text>`;
      if (b.countIn) g += `<text x="${x + 4}" y="${ST.sym}" font-size="16" font-weight="600" fill="#8794a4">count-in</text>`;
      for (let i = 0; i < 4; i++) { const tb = b.t + i * o.spb; if (!o.marks.some(m => Math.abs(m.t - tb) < o.spb * 0.1)) g += slash(X(tb) + B / 2, b.countIn); }
    });
    const r = Math.min(19, B / 2 + 2);
    o.marks.forEach(m => { g += badge(X(m.t) + B / 2, m, r); });
    return { svg: `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="${SVGNS}">${g}</svg>`, W, x0: 20 };
  }
  function staffCard(o) {
    const W = 360, B = 70, x0 = 50;
    let g = staffLines(10, W - 10) + `<line x1="10" x2="10" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="#5d6877" stroke-width="2"/><line x1="${W - 10}" x2="${W - 10}" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="#5d6877" stroke-width="2"/>`;
    g += `<text x="${x0 - 18}" y="${ST.sym}" font-size="28" font-weight="700" fill="#e9eef4">${esc(prettyChord(o.sym))}</text>`;
    g += badge(x0, o.mark);
    for (let i = 1; i < 4; i++) g += slash(x0 + i * B + 20, true);
    return `<svg class="staffcard" viewBox="0 0 ${W} 170" xmlns="${SVGNS}">${g}</svg>`;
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

  CT.ui = { $, $$, esc, DEGCOL, DEGHEX, boardSVG, staffStrip, staffCard, toneName, spell, prettyChord, boardOrient, fmtMs, pct, mmss, fmtDate, isLandscape };
  if (typeof module !== 'undefined') module.exports = CT;
})();
