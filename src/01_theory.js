'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const OPEN = [40, 45, 50, 55, 59, 64];
  const FLAT_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const FLAT_MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const mod = (n, m) => ((n % m) + m) % m;

  // Each CAGED shape: the string that holds its root (anchor) and the fret window
  // relative to the root fret on that string.
  const SHAPES = {
    C: { anchor: 1, lo: -3, hi: 1, openKey: 0, openRoot: 3 },
    A: { anchor: 1, lo: -1, hi: 3, openKey: 9, openRoot: 0 },
    G: { anchor: 0, lo: -3, hi: 1, openKey: 7, openRoot: 3 },
    E: { anchor: 0, lo: -1, hi: 3, openKey: 4, openRoot: 0 },
    D: { anchor: 2, lo: -1, hi: 3, openKey: 2, openRoot: 0 }
  };
  const UNITS = [
    { id: 'C', shapes: ['C'], name: 'C shape' },
    { id: 'A', shapes: ['A'], name: 'A shape' },
    { id: 'CA', shapes: ['C', 'A'], name: 'C + A' },
    { id: 'G', shapes: ['G'], name: 'G shape' },
    { id: 'E', shapes: ['E'], name: 'E shape' },
    { id: 'GE', shapes: ['G', 'E'], name: 'G + E' },
    { id: 'D', shapes: ['D'], name: 'D shape' },
    { id: 'DE', shapes: ['D', 'E'], name: 'D + E' }
  ];
  const unitById = id => UNITS.find(u => u.id === id);

  function pcName(pc, q) { return (q === 'minor' ? FLAT_MIN : FLAT_MAJ)[mod(pc, 12)]; }
  function noteName(midiOrPc) { return SHARP[mod(Math.round(midiOrPc), 12)]; }
  function noteNameFlat(midiOrPc) { return FLAT_MAJ[mod(Math.round(midiOrPc), 12)]; }
  function thirdInt(q) { return q === 'minor' ? 3 : 4; }
  // The 7th is an opt-in extra (Open mode only): major 7th on major chords, flat 7th on minor chords
  function seventhInt(q) { return q === 'minor' ? 10 : 11; }
  function degLabel(deg, q) { return deg === '3' ? (q === 'minor' ? '♭3' : '3') : deg === '7' ? (q === 'minor' ? '♭7' : '7') : deg; }
  function degWord(deg, q) { return deg === 'R' ? 'root' : deg === '3' ? (q === 'minor' ? 'flat 3rd' : '3rd') : deg === '7' ? (q === 'minor' ? 'flat 7th' : '7th') : '5th'; }
  function degWordPlural(deg, q) { return deg === 'R' ? 'roots' : deg === '3' ? (q === 'minor' ? 'flat 3rds' : '3rds') : deg === '7' ? (q === 'minor' ? 'flat 7ths' : '7ths') : '5ths'; }
  function keyLabel(pc, q) { return pcName(pc, q) + (q === 'minor' ? ' minor' : ' major'); }
  function degOf(pc, root, q) {
    const d = mod(pc - root, 12);
    if (d === 0) return 'R';
    if (d === thirdInt(q)) return '3';
    if (d === 7) return '5';
    return null;
  }
  function tonesIn(lo, hi, root, q) {
    const out = [];
    for (let s = 0; s < 6; s++) {
      for (let f = Math.max(0, lo); f <= hi; f++) {
        const midi = OPEN[s] + f;
        const deg = degOf(midi, root, q);
        if (deg) out.push({ s, f, deg, midi });
      }
    }
    return out;
  }
  function rootFrets(shapeId, rootPC) {
    const sh = SHAPES[shapeId];
    const base = mod(rootPC - OPEN[sh.anchor], 12);
    return [base, base + 12];
  }
  function limitFor(settings) {
    if (settings.instrument === 'acoustic') return settings.acousticLimit || 12;
    return settings.electricLimit || 15;
  }
  function validTones(lo, tones, limit, allowOpen) {
    if (lo < 0 && !allowOpen) return false;
    if (!tones.length) return false;
    for (const t of tones) {
      if (!allowOpen && t.f === 0) return false;
      if (t.f > limit) return false;
    }
    return true;
  }
  function union(tonesA, tonesB) {
    const seen = new Set(); const out = [];
    for (const t of tonesA.concat(tonesB)) {
      const k = t.s + ':' + t.f;
      if (!seen.has(k)) { seen.add(k); out.push(t); }
    }
    return out;
  }
  function mkPlacement(unit, rootPC, q, parts, tones, open) {
    let lo = Math.min.apply(null, parts.map(p => p.lo));
    if (!open && lo < 1) lo = 1; // no open-string row outside the hidden open mode
    const hi = Math.max.apply(null, parts.map(p => p.hi));
    return {
      unit: unit.id, key: rootPC, q, lo, hi, tones, parts,
      label: keyLabel(rootPC, q),
      shapeLabel: unit.shapes.length > 1 ? unit.shapes.join(' + ') + ' shapes' : unit.shapes[0] + ' shape',
      id: unit.id + '|' + rootPC + '|' + q
    };
  }
  // Placement of a unit for a key. opts: {limit, open}
  function placement(unitId, rootPC, q, opts) {
    const unit = unitById(unitId);
    const limit = (opts && opts.limit) || 15;
    const open = !!(opts && opts.open);
    if (open) {
      // only the open shapes in their own keys (single shape units)
      if (unit.shapes.length !== 1) return null;
      const sh = SHAPES[unit.shapes[0]];
      if (rootPC !== sh.openKey) return null;
      if (q === 'minor' && (unit.shapes[0] === 'C' || unit.shapes[0] === 'G')) return null;
      const r = sh.openRoot;
      const lo = Math.max(0, r + sh.lo), hi = r + sh.hi;
      const tones = tonesIn(lo, hi, rootPC, q);
      return mkPlacement(unit, rootPC, q, [{ shape: unit.shapes[0], r, lo, hi }], tones, true);
    }
    if (unit.shapes.length === 1) {
      const id = unit.shapes[0], sh = SHAPES[id];
      for (const r of rootFrets(id, rootPC)) {
        const lo = r + sh.lo, hi = r + sh.hi;
        if (lo < 0) continue;
        const tones = tonesIn(lo, hi, rootPC, q);
        if (validTones(lo, tones, limit)) return mkPlacement(unit, rootPC, q, [{ shape: id, r, lo, hi }], tones);
      }
      return null;
    }
    // paired shapes: choose octave pair whose windows sit together
    const [a, b] = unit.shapes;
    const sa = SHAPES[a], sb = SHAPES[b];
    let best = null;
    for (const ra of rootFrets(a, rootPC)) {
      for (const rb of rootFrets(b, rootPC)) {
        const alo = ra + sa.lo, ahi = ra + sa.hi, blo = rb + sb.lo, bhi = rb + sb.hi;
        if (alo < 0 || blo < 0) continue;
        const gap = Math.abs((alo + ahi) / 2 - (blo + bhi) / 2);
        if (gap > 6) continue;
        const tones = union(tonesIn(alo, ahi, rootPC, q), tonesIn(blo, bhi, rootPC, q));
        const lo = Math.min(alo, blo);
        if (!validTones(lo, tones, limit)) continue;
        const score = lo * 10 + gap;
        if (!best || score < best.score) best = { score, ra, rb, alo, ahi, blo, bhi, tones };
      }
    }
    if (!best) return null;
    return mkPlacement(unit, rootPC, q, [
      { shape: a, r: best.ra, lo: best.alo, hi: best.ahi },
      { shape: b, r: best.rb, lo: best.blo, hi: best.bhi }
    ], best.tones);
  }
  // All usable placements for a unit and quality
  function pool(unitId, q, opts) {
    const out = [];
    for (let k = 0; k < 12; k++) {
      const p = placement(unitId, k, q, opts);
      if (p) out.push(p);
    }
    return out;
  }
  function tonesByDeg(p, deg) {
    if (deg !== '7') return p.tones.filter(t => t.deg === deg);
    // 7ths are not part of a placement's tones; find them inside each shape window
    const pc = mod(p.key + seventhInt(p.q), 12), seen = new Set(), out = [];
    (p.parts || [{ lo: p.lo, hi: p.hi }]).forEach(w => {
      for (let s = 0; s < 6; s++) for (let f = Math.max(p.lo, w.lo); f <= Math.min(p.hi, w.hi); f++) {
        const midi = OPEN[s] + f;
        if (mod(midi, 12) === pc && !seen.has(s + ':' + f)) { seen.add(s + ':' + f); out.push({ s, f, deg: '7', midi }); }
      }
    });
    return out;
  }
  function sortedUniqueMidi(tones) {
    return Array.from(new Set(tones.map(t => t.midi))).sort((x, y) => x - y);
  }
  // Positions of one chord's tones, restricted to a fret window
  function chordTonesInWindow(rootPC, third, lo, hi) {
    const out = [];
    for (let s = 0; s < 6; s++) for (let f = Math.max(0, lo); f <= hi; f++) {
      const d = mod(OPEN[s] + f - rootPC, 12);
      const deg = d === 0 ? 'R' : d === third ? '3' : d === 7 ? '5' : null;
      if (deg) out.push({ s, f, deg, midi: OPEN[s] + f });
    }
    return out;
  }
  // Placement for an arbitrary chord root with the same unit shape(s): used by "move with the chord"
  function movePlacement(unitId, rootPC, q, opts) {
    return placement(unitId, rootPC, q, opts) || placement(unitId, rootPC, q, { limit: 24 });
  }

  Object.assign(CT, {
    OPEN, SHAPES, UNITS, unitById, pcName, noteName, noteNameFlat, thirdInt, seventhInt, degLabel, degWord, degWordPlural,
    keyLabel, degOf, tonesIn, placement, pool, tonesByDeg, sortedUniqueMidi, limitFor, mod, chordTonesInWindow, movePlacement
  });
  if (typeof module !== 'undefined') module.exports = CT;
})();
