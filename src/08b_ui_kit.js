'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Visual building blocks for the low-text UI: icons, degree glyphs, rings, steppers, coach cards.
  const U = CT.ui, esc = U.esc;
  const P = {
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".7" fill="currentColor"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5a1.5 1.5 0 0 1 3 0V12a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4 14.5a1.5 1.5 0 0 1 2.4-1.8L9 15"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    micoff: '<path d="M15 10V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5"/><path d="M5.5 11a6.5 6.5 0 0 0 10.6 5M18.4 12.5c.1-.5.1-1 .1-1.5M12 17.5V21M4 4l16 16"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/>',
    half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    noclock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4M5 5l14 14"/>',
    band: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 7.7-1.5"/>',
    retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.6 3-5.4 3.5-9 2.4 1.5 3.5 3.6 3.5 5.5 1-.6 1.6-1.7 1.8-3 1.9 1.6 4.2 3.8 4.2 6.5 0 3.4-2.6 6-6.5 6z"/>',
    minus: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>',
    metro: '<path d="M9 3h6l4 18H5z"/><path d="M12 15l5-8M7.5 15h9"/>',
    sweep: '<path d="M4 18l5-6 4 3 7-9"/><circle cx="4" cy="18" r="1.5" fill="currentColor"/><circle cx="20" cy="6" r="1.5" fill="currentColor"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    // acoustic guitar: headstock, neck, figure-eight body, sound hole, bridge
    guitar: '<g transform="rotate(38 12 12)"><rect x="10.6" y="0.6" width="2.8" height="3" rx=".7"/><path d="M11.3 3.6v6.3M12.7 3.6v6.3"/><path d="M12 9.7c-2.3 0-3.8 1.4-3.8 3.2 0 1.2.8 1.8.8 2.6 0 .8-1.8 1.7-1.8 3.7 0 2.6 2.2 4.3 4.8 4.3s4.8-1.7 4.8-4.3c0-2-1.8-2.9-1.8-3.7 0-.8.8-1.4.8-2.6 0-1.8-1.5-3.2-3.8-3.2z"/><circle cx="12" cy="16" r="1.4"/><path d="M10.5 20.2h3"/></g>'
  };
  function I(name, size, cls) {
    return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" width="${size || 22}" height="${size || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
  }
  // A coloured degree disc: R, 3 (or b3), 5
  function glyph(d, q, size, cls) {
    const lab = CT.degLabel(d, q || 'major');
    return `<span class="gl gl-${d}${cls ? ' ' + cls : ''}" style="--s:${size || 28}px">${esc(lab)}</span>`;
  }
  // Degree order such as R > 3. cur is the active index, done marks earlier ones.
  function seqGlyph(order, q, size, cur) {
    return `<span class="glseq">${order.map((d, i) => (i ? '<span class="glsep">›</span>' : '') + glyph(d, q, size, cur == null ? '' : i < cur ? 'done' : i === cur ? 'cur' : 'next')).join('')}</span>`;
  }
  function ring(frac, size, stroke, color, mark, inner, id) {
    const r = (size - stroke) / 2, C = 2 * Math.PI * r, off = C * (1 - Math.max(0, Math.min(1, frac)));
    let m = '';
    if (mark != null) { const a = -Math.PI / 2 + 2 * Math.PI * mark; m = `<circle cx="${(size / 2 + r * Math.cos(a)).toFixed(1)}" cy="${(size / 2 + r * Math.sin(a)).toFixed(1)}" r="${stroke / 2 + 2}" fill="var(--bg)" stroke="var(--text)" stroke-width="2"/>`; }
    return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle ${id ? `id="${id}"` : ''} cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color || 'var(--acc)'}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" data-c="${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${m}</svg><div class="in">${inner || ''}</div></div>`;
  }
  function stepper(act, val, label) {
    return `<div class="stepper"><button data-act="${act}" data-dir="-1" aria-label="Fewer ${label}">${I('minus', 20)}</button><div class="v"><b>${val}</b><span>${esc(label.toUpperCase())}</span></div><button data-act="${act}" data-dir="1" aria-label="More ${label}">${I('plus', 20)}</button></div>`;
  }
  function pill(icon, text, cls) { return `<span class="ipill${cls ? ' ' + cls : ''}">${icon ? I(icon, 14) : ''}${text}</span>`; }

  // Short labels and pictures for each step
  const RUNG_SHORT = { 1: '1 chord', 2: 'I–IV', 3: 'ii–V–I', 4: '4 chords' };
  function stepFace(s, q) {
    if (s.kind === 'task') return { pic: seqGlyph(s.tasks, q, s.tasks.length > 2 ? 22 : 24), label: '' };
    if (s.kind === 'degree') return s.degs.length === 1 ? { pic: glyph(s.degs[0], q, 30), label: 'Play' } : { pic: `<span class="glseq tight">${s.degs.map(d => glyph(d, q, 20)).join('')}</span>`, label: 'Any' };
    if (s.kind === 'sweep') return { pic: `<span class="picon">${I('sweep', 26)}</span>`, label: 'Sweep' };
    if (s.kind === 'land') {
      const top = s.plan === 'fixed' ? glyph(s.deg, q, 26) : `<span class="picon">${I(s.plan === 'live' ? 'bolt' : 'metro', 24)}</span>`;
      return { pic: top, label: RUNG_SHORT[s.rung] };
    }
    return { pic: '', label: s.title };
  }

  // ------------------------------------------------------------------ coach cards
  // Example position for pictures: A major, E shape (frets 4 to 8)
  function examplePl() { return CT.placement('E', 9, 'major', { limit: 15 }); }
  function lowestRootFret(pl) { const rs = CT.tonesByDeg(pl, 'R').sort((a, b) => a.midi - b.midi); return rs.length ? rs[0].f : null; }
  function coachBoard(degs, tapDeg) {
    const pl = examplePl(); if (!pl) return '';
    const dots = [];
    degs.forEach(d => CT.tonesByDeg(pl, d).forEach(t => dots.push({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, 'major') })));
    if (tapDeg) { const t = CT.tonesByDeg(pl, tapDeg)[0]; if (t) dots.push({ s: t.s, f: t.f, kind: 'hint', deg: tapDeg, label: '' }); }
    return U.boardSVG({ pl, orient: 'v', dots, hlFret: lowestRootFret(pl) });
  }
  function beatsPic(deg, q) {
    return `<div class="beatpic">${[0, 1, 2, 3].map(i => `<i class="${i === 0 ? 'one' : ''}">${i === 0 ? glyph(deg, q, 34) : ''}</i>`).join('')}</div>`;
  }
  function coachPages(s, st) {
    const q = 'major', pages = [];
    const pass = (st.accPct || 90) + '%';
    if (s.kind === 'task') {
      const od = s.tasks, w = d => CT.degWordPlural(d, q);
      const line = od.length === 1 ? 'Tap all the ' + w(od[0]) : 'All the ' + od.map(w).join(', then ');
      pages.push({ pic: `<div class="coachseq">${seqGlyph(od, q, 46)}</div><div class="coachboard">${coachBoard(od.slice(0, -1), od[od.length - 1])}</div>`, line, sub: 'The highlighted fret number is the lowest root.' });
      pages.push({ pic: `<div class="coachchips">${pill('target', pass + ' to pass', 'big')}${pill('clock', timeLabel(st.screenTime), 'big')}${pill('eye', 'Show = miss', 'big')}</div>`, line: 'Pass to unlock the next level' });
      return pages;
    }
    const need = st.sessionsNeeded || 2, secs = ((st.speedMs + 500) / 1000).toFixed(1) + ' s';
    if (s.kind === 'degree') {
      const d = s.degs.length === 1 ? s.degs[0] : '3';
      pages.push({ pic: `<div class="coachseq">${s.degs.length === 1 ? glyph(d, q, 72) : `<span class="glseq">${s.degs.map(x => glyph(x, q, 52)).join('')}</span>`}</div><div class="coachstaff">${U.staffCard({ sym: 'A', mark: { deg: d, label: CT.degLabel(d, q) } })}</div>`, line: s.degs.length === 1 ? 'Play a ' + CT.degWord(d, q) + ' in the shape' : 'Play the tone that’s called', sub: 'The mic listens. Show me reveals it and counts as a miss.' });
    } else if (s.kind === 'sweep') {
      pages.push({ pic: `<div class="coachseq sweep">${I('up', 26)}${['R', 'R', 'R'].map((d, i) => glyph(d, q, 34 + i * 8)).join('')}</div>`, line: 'Every note of one degree in the shape, each octave once', sub: 'Low to high first, then high to low, then mixed. Exact octaves only.' });
    } else if (s.kind === 'land') {
      const d = s.plan === 'fixed' ? s.deg : '3';
      pages.push({ pic: `<div class="coachseq">${I('band', 40)}</div>${beatsPic(d, q)}`, line: s.plan === 'fixed' ? 'Land the ' + CT.degWord(d, q) + ' on beat 1' : s.plan === 'live' ? 'Targets appear two beats early. Land them on beat 1' : 'Read the target ahead. Land it on beat 1', sub: 'Follow the chart. Hit the note as it crosses the green line.' });
    }
    pages.push({ pic: `<div class="coachchips">${pill('target', pass, 'big')}${s.kind === 'land' ? pill('metro', '170 ms', 'big') : pill('clock', secs, 'big')}${pill('mic', 'Mic', 'big')}</div><div class="coachpips">${Array.from({ length: need }, () => '<i></i>').join('')}</div>`, line: need + ' passing session' + (need > 1 ? 's in a row' : '') + ' to master it' });
    return pages;
  }
  function coachHTML(sh, st) {
    const s = CT.stepDef(sh.k); if (!s) return '';
    const pages = coachPages(s, st), i = Math.min(sh.page || 0, pages.length - 1), pg = pages[i], last = i === pages.length - 1;
    const dots = pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    const go = sh.then ? (last ? `<button class="btn primary grow" data-act="coach-go">${I('play', 18)}${sh.then === 'resume' ? 'Back to it' : 'Start'}</button>` : `<button class="btn primary grow" data-act="coach-page" data-v="${i + 1}">Next${I('chev', 18)}</button>`)
      : (last ? `<button class="btn primary grow" data-act="close-sheet">Got it</button>` : `<button class="btn primary grow" data-act="coach-page" data-v="${i + 1}">Next${I('chev', 18)}</button>`);
    const back = i > 0 ? `<button class="btn" data-act="coach-page" data-v="${i - 1}" aria-label="Back">${I('back', 18)}</button>` : (sh.then === 'start' ? `<button class="btn" data-act="coach-go">Skip</button>` : '');
    return `<div class="sheet coach"><div class="row"><div class="grow small caps">${esc(s.title)}</div><button class="xbtn" data-act="${sh.then === 'resume' ? 'coach-go' : 'close-sheet'}" aria-label="Close">${I('x', 20)}</button></div>
      <div class="coachpic">${pg.pic}</div><div class="coachline">${esc(pg.line)}</div>${pg.sub ? `<div class="coachsub">${esc(pg.sub)}</div>` : ''}
      <div class="pager">${dots}</div><div class="row">${back}${go}</div></div>`;
  }

  // ------------------------------------------------------------------ title "how it works" pictures
  // Screen: get a chord, see the shape, tap the tones. Guitar: get a chord, see the shape, play the tones (mic + staff card).
  function howStrip(path) {
    const pl = examplePl(); if (!pl) return '';
    const hl = lowestRootFret(pl);
    const all = pl.tones.map(t => ({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, 'major') }));
    const cell = (n, pic, cap) => `<div class="howc"><div class="howpic">${pic}</div><div class="howcap"><span>${n}</span>${cap}</div></div>`;
    const third = path === 'guitar'
      ? cell(3, `<div class="howplay"><span class="howmic">${I('mic', 26)}</span><span class="glseq">${['R', '3', '5'].map(d => glyph(d, 'major', 22)).join('')}</span></div>`, 'Play the tones')
      : cell(3, `<div class="howboard">${U.boardSVG({ pl, orient: 'v', dots: all, hlFret: hl })}</div>`, 'Tap the tones');
    return `<div class="howstrip">${cell(1, '<div class="howchord"><b>A</b><span>E shape</span></div>', 'Get a chord')}${cell(2, `<div class="howboard">${U.boardSVG({ pl, orient: 'v', dots: [], hlFret: hl })}</div>`, 'See the shape')}${third}</div>`;
  }
  const legend = () => `<div class="glegend"><span>${glyph('R', 'major', 16)}Root</span><span>${glyph('3', 'major', 16)}3rd</span><span>${glyph('5', 'major', 16)}5th</span></div>`;

  // full-credit time for a screen prompt with n notes, as a short label: n+1 s, n s, n−1 s
  function timeLabel(off) { off = off == null ? 1 : +off; return 'n' + (off > 0 ? '+' + off : off < 0 ? '−' + (-off) : '') + ' s'; }
  CT.kit = { timeLabel, I, glyph, seqGlyph, ring, stepper, pill, stepFace, coachHTML, coachPages, howStrip, legend, RUNG_SHORT };
  if (typeof module !== 'undefined') module.exports = CT;
})();
