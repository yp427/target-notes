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
  function degLabel(deg, q) { return deg === '3' ? (q === 'minor' ? '♭3' : '3') : deg; }
  function degWord(deg, q) { return deg === 'R' ? 'root' : deg === '3' ? (q === 'minor' ? 'flat 3rd' : '3rd') : '5th'; }
  function degWordPlural(deg, q) { return deg === 'R' ? 'roots' : deg === '3' ? (q === 'minor' ? 'flat 3rds' : '3rds') : '5ths'; }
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
  function tonesByDeg(p, deg) { return p.tones.filter(t => t.deg === deg); }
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
    OPEN, SHAPES, UNITS, unitById, pcName, noteName, noteNameFlat, thirdInt, degLabel, degWord, degWordPlural,
    keyLabel, degOf, tonesIn, placement, pool, tonesByDeg, sortedUniqueMidi, limitFor, mod, chordTonesInWindow, movePlacement
  });
  if (typeof module !== 'undefined') module.exports = CT;
})();

'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const PREFIX = 'ct1.';
  const mem = {};
  let storageOK = true;
  function get(k, def) {
    try {
      const v = localStorage.getItem(PREFIX + k);
      if (v == null) return (k in mem) ? mem[k] : def;
      return JSON.parse(v);
    } catch (e) { storageOK = false; return (k in mem) ? mem[k] : def; }
  }
  function set(k, v) {
    mem[k] = v;
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; }
    catch (e) { storageOK = false; return false; }
  }
  function del(k) { delete mem[k]; try { localStorage.removeItem(PREFIX + k); } catch (e) { } }

  const DEFAULTS = {
    instrument: 'electric', acousticLimit: 12, electricLimit: 15,
    input: 'mic',            // mic | self
    quality: 'major',        // major | minor | mix
    style: 'jazz',
    promptCount: 20, pathway: null,
    unitId: 'C',
    speedMs: 2000, accPct: 90, sessionsNeeded: 2, minKeys: 3,
    timing: 'beat',          // beat | anticip | either
    variety: 'auto',         // auto | 0 | 1 | 2
    loopBars: 4, barsEach: 1,
    keyOrder: 'random',      // random | fifths | chromatic
    showRoots: true, hintLevel: 1, stayInPosition: true, strictOctave: false,
    board: 'auto',           // auto | vertical | horizontal
    levels: { drums: 0.8, bass: 0.75, keys: 0.7 },
    mute: { drums: false, bass: false, keys: false },
    swing: -1, tempoAdj: 0, brightness: 0.6, reverb: 0.35, vinyl: true, richness: 1,
    keysWithMic: 'quiet',    // quiet | on | off
    micOffsetMs: 0, gate: 0.02, calibrated: false,
    unlockAll: false, wakeLock: true, openMode: false, countIn: true,
    metronomeCall: false
  };
  function settings() {
    const s = get('settings', {});
    // v2: sessions are counted in prompts, not minutes (note timing rules unchanged), and every session defaults to 20
    if (!s.v2) { delete s.packetMin; delete s.screenCount; s.promptCount = 20; s.metronomeCall = false; s.v2 = true; set('settings', s); }
    const out = JSON.parse(JSON.stringify(DEFAULTS));
    for (const k in s) {
      if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && out[k] && typeof out[k] === 'object') Object.assign(out[k], s[k]);
      else out[k] = s[k];
    }
    return out;
  }
  function saveSettings(s) { return set('settings', s); }

  // ---- attempt log -------------------------------------------------------
  let logCache = null, logTimer = null;
  function logAll() { if (!logCache) logCache = get('log', []); return logCache; }
  function logAdd(rec) {
    logAll().push(rec);
    if (logTimer) clearTimeout(logTimer);
    logTimer = setTimeout(logFlush, 600);
  }
  function logFlush() {
    if (logTimer) { clearTimeout(logTimer); logTimer = null; }
    if (logCache) {
      if (!set('log', logCache) && storageOK === false) CT.storageWarning = true;
    }
  }
  function logReplace(arr) { logCache = arr; logFlush(); }

  // ---- sessions history --------------------------------------------------
  function sessions() { return get('sessions', []); }
  function sessionSave(meta) {
    const arr = sessions();
    const i = arr.findIndex(x => x.id === meta.id);
    if (i >= 0) arr[i] = meta; else arr.push(meta);
    while (arr.length > 400) arr.shift();
    set('sessions', arr);
  }
  function sessionDelete(id) {
    set('sessions', sessions().filter(x => x.id !== id));
    logReplace(logAll().filter(r => r.s !== id));
    // progress entries keep their own records; remove those tied to this session
    const pr = progress();
    for (const u in pr) for (const st in pr[u]) pr[u][st].sessions = (pr[u][st].sessions || []).filter(x => x.sid !== id);
    saveProgress(pr);
  }
  function active() { return get('active', null); }
  function setActive(s) { if (s) set('active', s); else del('active'); }

  // ---- progress ----------------------------------------------------------
  function progress() { return get('progress', {}); }
  function saveProgress(p) { set('progress', p); }
  function tiers() { return get('tiers', {}); }
  function saveTiers(t) { set('tiers', t); }

  function exportAll() {
    logFlush();
    return JSON.stringify({
      app: 'target-notes', version: 1, exported: new Date().toISOString(),
      settings: get('settings', {}), log: logAll(), sessions: sessions(), progress: progress(), tiers: tiers()
    });
  }
  function importAll(text) {
    const o = JSON.parse(text);
    if (!o || (o.app !== 'target-notes' && o.app !== 'chord-tones')) throw new Error('Not a Target Notes export');
    set('settings', o.settings || {}); logReplace(o.log || []); set('sessions', o.sessions || []);
    set('progress', o.progress || {}); set('tiers', o.tiers || {});
  }
  function exportCSV() {
    const rows = logAll();
    const cols = ['t', 's', 'd', 'u', 'k', 'q', 'g', 'c', 'ms', 'e', 'i', 'st', 'tp', 'off', 'an', 'rung', 'n', 'ins', 'step', 'p', 'qn', 'tk'];
    const lines = [cols.join(',')];
    for (const r of rows) lines.push(cols.map(c => {
      let v = r[c]; if (v == null) return ''; if (Array.isArray(v)) v = v.join('|');
      v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(','));
    return lines.join('\n');
  }
  function wipe() {
    for (const k of ['log', 'sessions', 'progress', 'tiers', 'active']) del(k);
    logCache = [];
  }
  function ok() { return storageOK; }

  Object.assign(CT, {
    DEFAULTS, settings, saveSettings, store: { get, set, del, ok },
    log: { all: logAll, add: logAdd, flush: logFlush, replace: logReplace },
    sessionsStore: { all: sessions, save: sessionSave, remove: sessionDelete },
    activeStore: { get: active, set: setActive },
    progressStore: { get: progress, save: saveProgress, tiers, saveTiers },
    exportAll, importAll, exportCSV, wipe
  });
  if (typeof module !== 'undefined') module.exports = CT;
})();

'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // ---- YIN pitch estimator ------------------------------------------------
  function yin(buf, sr, opts) {
    opts = opts || {};
    const minF = opts.minF || 70, maxF = opts.maxF || 1250, thr = opts.thr || 0.15;
    const W = 1024;
    const tauMax = Math.min(Math.floor(sr / minF), buf.length - W - 2);
    const tauMin = Math.max(2, Math.floor(sr / maxF));
    if (tauMax <= tauMin + 2) return null;
    const base = buf.length - W - tauMax - 1;
    const d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let sum = 0;
      for (let j = 0; j < W; j++) { const diff = buf[base + j] - buf[base + j + tau]; sum += diff * diff; }
      d[tau] = sum;
    }
    const cm = new Float32Array(tauMax + 1);
    cm[0] = 1; let run = 0;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run === 0 ? 1 : d[tau] * tau / run; }
    let tau = -1;
    for (let t = tauMin; t < tauMax; t++) {
      if (cm[t] < thr) { while (t + 1 < tauMax && cm[t + 1] < cm[t]) t++; tau = t; break; }
    }
    if (tau < 0) {
      let m = 1, mt = -1;
      for (let t = tauMin; t < tauMax; t++) if (cm[t] < m) { m = cm[t]; mt = t; }
      if (mt < 0 || m > 0.3) return null;
      tau = mt;
    }
    let t2 = tau;
    if (tau > 1 && tau < tauMax) {
      const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1];
      const den = a + c - 2 * b;
      if (Math.abs(den) > 1e-9) t2 = tau + (a - c) / (2 * den);
    }
    const f = sr / t2;
    return { f, clarity: 1 - cm[tau], midi: 69 + 12 * Math.log2(f / 440) };
  }

  // ---- onset + pitch tracker ----------------------------------------------
  // process(buf, t) is called every ~16-25 ms with the most recent samples (buf[last] is newest)
  class Tracker {
    constructor(opt) {
      this.sr = opt.sampleRate; this.gate = opt.gate || 0.02; this.onNote = opt.onNote || (() => { });
      this.onLevel = opt.onLevel || null;
      this.hist = []; this.lastOnset = -9; this.pend = null; this.lastEmitMidi = null; this.lastEmitT = -9;
      this.lastRms = 0;
    }
    setGate(g) { this.gate = g; }
    process(buf, t) {
      const n = buf.length, w = 512;
      let sum = 0;
      for (let i = n - w; i < n; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / w);
      this.lastRms = rms;
      if (this.onLevel) this.onLevel(rms, t);
      const h = this.hist;
      const prevAvg = h.length ? h.slice(-4).reduce((a, b) => a + b, 0) / Math.min(4, h.length) : 0;
      const prevMin = h.length ? Math.min.apply(null, h.slice(-10)) : 0;
      h.push(rms); if (h.length > 14) h.shift();
      const sinceOnset = t - this.lastOnset;
      const onset = rms > this.gate && sinceOnset > 0.09 &&
        (rms > prevAvg * 1.5 || (h.length > 6 && rms > Math.max(prevMin * 3, this.gate * 1.2) && rms > prevAvg * 1.18));
      if (onset) {
        this.lastOnset = t;
        this.pend = { t0: t, est: [], frames: 0, rms };
        return;
      }
      if (this.pend) {
        const p = this.pend; p.frames++;
        if (rms < this.gate * 0.6 && p.frames > 3) { this.pend = null; return; }
        if (p.frames >= 2) {
          const r = yin(buf, this.sr);
          if (r && r.clarity > 0.78) p.est.push(r.midi);
        }
        const e = p.est;
        let done = false, midi = null;
        if (e.length >= 3) {
          const last = e.slice(-3).sort((a, b) => a - b);
          if (last[2] - last[0] < 0.9) { midi = last[1]; done = true; }
        }
        if (!done && p.frames >= 9) {
          if (e.length >= 2) { const s = e.slice().sort((a, b) => a - b); midi = s[Math.floor(s.length / 2)]; done = true; }
          else { this.pend = null; return; }
        }
        if (done) {
          this.pend = null;
          const m = Math.round(midi);
          this.onNote({ t: p.t0, midi: m, cents: Math.round((midi - m) * 100), rms: p.rms, pc: ((m % 12) + 12) % 12 });
        }
      }
    }
  }

  // ---- microphone input (browser) -----------------------------------------
  class MicInput {
    constructor(ctx, getSettings) {
      this.ctx = ctx; this.getSettings = getSettings; this.stream = null; this.src = null; this.an = null;
      this.timer = null; this.listeners = []; this.levelListeners = []; this.running = false; this.minGate = 0;
      this.buf = null; this.baseline = 0;
    }
    async start() {
      if (this.running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Microphone is not available in this browser');
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
      });
      this.src = this.ctx.createMediaStreamSource(this.stream);
      this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0;
      this.src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize);
      const st = this.getSettings();
      this.tracker = new Tracker({
        sampleRate: this.ctx.sampleRate, gate: Math.max(st.gate, this.minGate),
        onNote: n => { n.t = n.t - (this.getSettings().micOffsetMs || 0) / 1000; this.listeners.forEach(f => f(n)); },
        onLevel: (r, t) => this.levelListeners.forEach(f => f(r, t))
      });
      this.running = true;
      this.timer = setInterval(() => {
        if (!this.running) return;
        this.an.getFloatTimeDomainData(this.buf);
        this.tracker.process(this.buf, this.ctx.currentTime);
      }, 16);
      // watch for a dead stream (permission revoked, tab audio focus lost)
      const tr = this.stream.getAudioTracks()[0];
      if (tr) { tr.onended = () => this.fail('Microphone stopped'); tr.onmute = () => this.fail('Microphone muted'); }
      return true;
    }
    fail(msg) { if (this.onFail) this.onFail(msg); }
    setMinGate(g) { this.minGate = g; if (this.tracker) this.tracker.setGate(Math.max(this.getSettings().gate, g)); }
    onNote(f) { this.listeners.push(f); return () => { this.listeners = this.listeners.filter(x => x !== f); }; }
    onLevel(f) { this.levelListeners.push(f); return () => { this.levelListeners = this.levelListeners.filter(x => x !== f); }; }
    get alive() {
      const tr = this.stream && this.stream.getAudioTracks()[0];
      return !!(this.running && tr && tr.readyState === 'live' && !tr.muted);
    }
    stop() {
      this.running = false; if (this.timer) clearInterval(this.timer); this.timer = null;
      try { this.src && this.src.disconnect(); } catch (e) { }
      if (this.stream) this.stream.getTracks().forEach(t => t.stop());
      this.stream = null; this.src = null; this.an = null; this.listeners = []; this.levelListeners = [];
    }
    // Measure noise floor for ~1.2 s; returns rms
    measureNoise(ms) {
      return new Promise(res => {
        const vals = [];
        const off = this.onLevel(r => vals.push(r));
        setTimeout(() => { off(); vals.sort((a, b) => a - b); res(vals.length ? vals[Math.floor(vals.length * 0.9)] : 0); }, ms || 1200);
      });
    }
  }

  Object.assign(CT, { yin, Tracker, MicInput });
  if (typeof module !== 'undefined') module.exports = CT;
})();

'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const mod = (n, m) => ((n % m) + m) % m;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;

  // ---------------------------------------------------------------- chords
  const D = { R: 0, b9: 13, '9': 14, '#9': 15, b3: 3, '3': 4, '4': 5, '11': 17, '#11': 18, b5: 6, '5': 7, '#5': 8, b13: 20, '13': 21, '6': 9, b7: 10, '7': 11 };
  function parseDeg(s) { let plus = 0; if (s.endsWith('+')) { plus = 12; s = s.slice(0, -1); } return D[s] + plus; }
  // third/fifth are the chord tones the exercises target
  const QUAL = {
    'maj7': { sfx: 'maj7', third: 4, fifth: 7, land: true, v: [['3', '5', '7', '9'], ['7', '9', '3+', '5+'], ['R', '7', '3+', '5+']] },
    'maj9': { sfx: 'maj9', third: 4, fifth: 7, land: true, v: [['3', '5', '7', '9'], ['7', '9', '3+', '5+'], ['3', '7', '9', '5+']] },
    '69': { sfx: '6/9', third: 4, fifth: 7, land: true, v: [['3', '6', '9', '5+'], ['6', '9', '3+', '5+'], ['3', '5', '6', '9']] },
    'maj13': { sfx: 'maj13', third: 4, fifth: 7, land: true, v: [['3', '7', '9', '13'], ['7', '9', '13', '3+']] },
    'maj7#11': { sfx: 'maj7♯11', third: 4, fifth: 7, land: true, v: [['3', '7', '9', '#11'], ['7', '9', '#11', '3+']] },
    'm7': { sfx: 'm7', third: 3, fifth: 7, land: true, v: [['b3', '5', 'b7', '9'], ['b7', '9', 'b3+', '5+'], ['R', 'b7', 'b3+', '5+']] },
    'm9': { sfx: 'm9', third: 3, fifth: 7, land: true, v: [['b3', '5', 'b7', '9'], ['b7', '9', 'b3+', '5+']] },
    'm11': { sfx: 'm11', third: 3, fifth: 7, land: true, v: [['b3', 'b7', '9', '11'], ['b7', '9', '11', 'b3+']] },
    'm6': { sfx: 'm6', third: 3, fifth: 7, land: true, v: [['b3', '5', '6', '9'], ['6', '9', 'b3+', '5+']] },
    'mmaj7': { sfx: 'm(maj7)', third: 3, fifth: 7, land: true, v: [['b3', '5', '7', '9'], ['7', '9', 'b3+', '5+']] },
    '7': { sfx: '7', third: 4, fifth: 7, land: true, v: [['3', 'b7', 'R+', '5+'], ['b7', 'R+', '3+', '5+'], ['3', '5', 'b7', 'R+']] },
    '9': { sfx: '9', third: 4, fifth: 7, land: true, v: [['3', '5', 'b7', '9'], ['b7', '9', '3+', '5+']] },
    '13': { sfx: '13', third: 4, fifth: 7, land: true, v: [['3', 'b7', '9', '13'], ['b7', '9', '13', '3+']] },
    '7sus4': { sfx: '7sus4', third: 5, fifth: 7, land: false, v: [['b7', 'R+', '4+', '5+'], ['5', 'b7', '9', '4+']] },
    '7b9': { sfx: '7♭9', third: 4, fifth: 7, land: true, v: [['3', 'b7', 'b9', '13'], ['b7', 'b9', '3+', '13']] },
    '7alt': { sfx: '7alt', third: 4, fifth: 8, land: false, v: [['3', 'b7', '#9', 'b13'], ['b7', '#9', '3+', 'b13']] },
    '7b13': { sfx: '7♭13', third: 4, fifth: 8, land: false, v: [['3', 'b7', '9', 'b13'], ['b7', '9', '3+', 'b13']] },
    'm7b5': { sfx: 'm7♭5', third: 3, fifth: 6, land: false, v: [['R', 'b5', 'b7', 'b3+'], ['b3', 'b5', 'b7', 'R+']] },
    'm9b5': { sfx: 'm9♭5', third: 3, fifth: 6, land: false, v: [['b3', 'b5', 'b7', '9'], ['b7', '9', 'b3+', 'b5+']] }
  };
  const ROMAN = { I: 0, ii: 2, iii: 4, IV: 5, V: 7, vi: 9, bVII: 10, bVI: 8, bIII: 3, i: 0, iv: 5, iiO: 2 };
  const ROLE_NAME = { I: 'I', ii: 'ii', iii: 'iii', IV: 'IV', V: 'V', vi: 'vi', bVII: '♭VII', bVI: '♭VI', bIII: '♭III', i: 'i', iv: 'iv', iiO: 'iiø' };
  // quality pools per role and richness (0 simple, 1 mid, 2 rich)
  const POOLS = {
    I: [['maj7'], ['maj7', 'maj9', '69'], ['maj9', '69', 'maj13', 'maj7#11']],
    IV: [['maj7'], ['maj7', 'maj9', '69'], ['maj9', '69', 'maj7#11', 'maj13']],
    ii: [['m7'], ['m7', 'm9'], ['m9', 'm11', 'm7']],
    iii: [['m7'], ['m7', 'm9'], ['m9', 'm11']],
    vi: [['m7'], ['m7', 'm9'], ['m9', 'm11', 'm7']],
    V: [['7'], ['7', '9', '7sus4'], ['13', '9', '7sus4', '7b9']],
    bVII: [['7'], ['9', '7'], ['9', '13', '7']],
    bVI: [['maj7'], ['maj7', 'maj9'], ['maj9', 'maj7#11']],
    bIII: [['maj7'], ['maj7', 'maj9'], ['maj9', '69']],
    i: [['m7'], ['m7', 'm9', 'm6'], ['m9', 'mmaj7', 'm6', 'm11']],
    iv: [['m7'], ['m7', 'm9'], ['m9', 'm11']],
    iiO: [['m7b5'], ['m7b5', 'm9b5'], ['m9b5', 'm7b5']]
  };
  const POOLS_MINOR_V = [['7b9'], ['7b9', '7', '7b13'], ['7b9', '7alt', '7b13']];

  function chordName(root, q) { return CT.pcName(root, 'major') + QUAL[q].sfx; }
  function mkChord(keyPC, role, q, bars, land) {
    const root = mod(keyPC + ROMAN[role], 12), Q = QUAL[q];
    return { root, q, third: Q.third, fifth: Q.fifth, bars, land: !!land, role, roman: ROLE_NAME[role] + (q.startsWith('m') && role === role.toLowerCase() ? '' : ''), name: chordName(root, q) };
  }
  function qualityFor(role, minorKey, richness, variety, sess, mustLand) {
    let pools = (minorKey && role === 'V') ? POOLS_MINOR_V : POOLS[role];
    let r = Math.max(0, Math.min(2, richness));
    if (variety >= 2) r = Math.min(2, r + 1);
    let pool = pools[r].slice();
    if (mustLand) { const f = pool.filter(x => QUAL[x].land); pool = f.length ? f : ['7']; }
    if (variety === 0) {
      sess.fixed = sess.fixed || {};
      const key = role + (mustLand ? 'L' : '');
      if (!sess.fixed[key]) sess.fixed[key] = pick(pool);
      return sess.fixed[key];
    }
    return pick(pool);
  }
  // Progression ladder. rung 1: one chord, 2: I-IV, 3: ii-V-I, 4: four chords
  const FOUR_MAJOR = [['I', 'vi', 'ii', 'V'], ['I', 'V', 'vi', 'IV'], ['I', 'bVII', 'bVI', 'V']];
  const FOUR_MINOR = [['i', 'bVI', 'iv', 'V'], ['i', 'bIII', 'bVII', 'bVI'], ['i', 'bVII', 'bVI', 'V']];
  const RUNG_NAME = { 1: 'One chord', 2: 'I–IV', 3: 'ii–V–I', 4: 'Four chords' };
  function buildLoop(o) {
    const minor = o.quality === 'minor', rich = o.richness == null ? 1 : o.richness, v = o.variety == null ? 1 : o.variety;
    const sess = o.sess || {}; const key = o.key; let spec;
    const Q = (role, land) => qualityFor(role, minor, rich, v, sess, land);
    if (o.rung === 1) {
      const role = minor ? 'i' : 'I', b = o.loopBars || 4;
      spec = [mkChord(key, role, Q(role, true), b, true)];
    } else if (o.rung === 2) {
      const a = minor ? 'i' : 'I', b = minor ? 'iv' : 'IV';
      spec = [mkChord(key, a, Q(a, true), 2, true), mkChord(key, b, Q(b, true), 2, true)];
    } else if (o.rung === 3) {
      if (minor) spec = [mkChord(key, 'iiO', Q('iiO', false), 1, false), mkChord(key, 'V', Q('V', false), 1, false), mkChord(key, 'i', Q('i', true), 2, true)];
      else spec = [mkChord(key, 'ii', Q('ii', false), 1, false), mkChord(key, 'V', Q('V', false), 1, false), mkChord(key, 'I', Q('I', true), 2, true)];
    } else {
      const set = minor ? FOUR_MINOR : FOUR_MAJOR;
      const idx = o.progIdx == null ? Math.floor(Math.random() * set.length) : o.progIdx % set.length;
      const be = o.barsEach || 1;
      spec = set[idx].map(role => mkChord(key, role, Q(role, true), be, true));
    }
    const bars = spec.reduce((a, c) => a + c.bars, 0);
    return { chords: spec, bars, rung: o.rung, key, quality: o.quality, label: spec.map(c => c.name).join('  ') };
  }

  // ---------------------------------------------------------------- styles
  const STYLES = {
    jazz: { id: 'jazz', name: 'Jazz', base: 62, step: 7, swing: 1.0, lp: 3600, trem: 0.18, tremRate: 4.2, wobble: 0, wet: 0.28, vinyl: false, desc: 'Swing ride, walking bass, Rhodes comping' },
    lofi: { id: 'lofi', name: 'Lo-fi', base: 62, step: 5, swing: 0.45, lp: 1900, trem: 0.1, tremRate: 3.1, wobble: 9, wet: 0.35, vinyl: true, desc: 'Dusty, laid back, tape wobble' },
    rnb: { id: 'rnb', name: 'Dreamy R&B', base: 56, step: 4, swing: 0.2, lp: 2600, trem: 0.28, tremRate: 2.4, wobble: 5, wet: 0.5, vinyl: false, desc: 'Slow, spacious, long Rhodes' },
    funk: { id: 'funk', name: 'Funk', base: 84, step: 5, swing: 0.1, lp: 4200, trem: 0.05, tremRate: 5, wobble: 0, wet: 0.14, vinyl: false, desc: 'Tight 16ths, syncopated kick, stabs' }
  };
  const RUNG_TEMPO_OFFSET = { 1: 0, 2: -4, 3: -4, 4: -6 };
  function tempoFor(styleId, rung, tier, adj) {
    const s = STYLES[styleId];
    return Math.round(s.base + (RUNG_TEMPO_OFFSET[rung] || 0) + tier * s.step + (adj || 0));
  }

  // ---------------------------------------------------------------- voicings
  function voicing(chord, prev, formIdx) {
    const Q = QUAL[chord.q];
    const forms = Q.v;
    const cands = [];
    forms.forEach((f, fi) => {
      if (formIdx != null && fi !== formIdx % forms.length) return;
      const offs = f.map(parseDeg).sort((a, b) => a - b);
      for (let base = 40; base <= 70; base += 12) {
        const lowestPC = chord.root + offs[0];
        let m = lowestPC; while (m < base) m += 12; while (m >= base + 12) m -= 12;
        const shift = m - lowestPC;
        const notes = offs.map(o => chord.root + o + shift).sort((a, b) => a - b);
        cands.push({ notes, fi });
      }
    });
    let best = null, bc = 1e9;
    for (const c of cands) {
      const avg = c.notes.reduce((a, b) => a + b, 0) / c.notes.length;
      let cost = Math.abs(avg - 60) * 0.6;
      if (c.notes[0] < 47) cost += 20;
      if (prev) { const n = Math.min(prev.length, c.notes.length); for (let i = 0; i < n; i++) cost += Math.abs(c.notes[i] - prev[i]); cost += Math.abs(c.notes[c.notes.length - 1] - prev[prev.length - 1]) * 0.5; }
      cost += Math.random() * 1.5;
      if (cost < bc) { bc = cost; best = c; }
    }
    return best ? best.notes : [chord.root + 48];
  }

  // ---------------------------------------------------------------- band
  class Band {
    constructor(ctx) {
      this.ctx = ctx; this.noiseBuf = null; this.prevVoicing = null; this.out = null; this.cfg = null; this.form = 0;
    }
    makeNoise() {
      const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    makeIR(sec, decay) {
      const c = this.ctx, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
      return b;
    }
    // cfg: {style, levels:{drums,bass,keys}, mute:{...}, brightness, reverb, vinyl, keysGain (mic duck 0..1)}
    open(cfg) {
      const c = this.ctx; this.cfg = cfg; const st = STYLES[cfg.style];
      if (!this.noiseBuf) this.noiseBuf = this.makeNoise();
      if (!this.ir) this.ir = this.makeIR(2.4, 2.8);
      const master = c.createGain(); master.gain.value = 0.55;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
      master.connect(comp); comp.connect(c.destination);
      const mk = (lvl, muted) => { const g = c.createGain(); g.gain.value = muted ? 0 : lvl; g.connect(master); return g; };
      this.drums = mk(cfg.levels.drums, cfg.mute.drums); this.bass = mk(cfg.levels.bass, cfg.mute.bass);
      const keysLevel = c.createGain(); keysLevel.gain.value = cfg.mute.keys ? 0 : cfg.levels.keys * (cfg.keysGain == null ? 1 : cfg.keysGain); keysLevel.connect(master);
      this.keysLevel = keysLevel;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = st.lp * (0.5 + cfg.brightness); lp.Q.value = 0.5;
      const trem = c.createGain(); trem.gain.value = 1 - st.trem / 2;
      const lfo = c.createOscillator(); lfo.frequency.value = st.tremRate; const lg = c.createGain(); lg.gain.value = st.trem / 2; lfo.connect(lg); lg.connect(trem.gain); lfo.start();
      this.keysIn = c.createGain(); this.keysIn.connect(lp); lp.connect(trem); trem.connect(keysLevel);
      const conv = c.createConvolver(); conv.buffer = this.ir; const wet = c.createGain(); wet.gain.value = st.wet * (cfg.reverb / 0.35);
      trem.connect(conv); conv.connect(wet); wet.connect(master);
      const dr = c.createGain(); dr.gain.value = 0.12; this.drums.connect(dr); dr.connect(conv);
      if (st.wobble) {
        this.wob = c.createOscillator(); this.wob.frequency.value = 0.45; this.wobG = c.createGain(); this.wobG.gain.value = st.wobble;
        this.wob.connect(this.wobG); this.wob.start();
      } else this.wobG = null;
      this.master = master; this.lfo = lfo; this.nodes = [lfo, this.wob];
      this.prevVoicing = null; this.style = st;
      if (st.vinyl && cfg.vinyl) {
        const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 0.4;
        const g = c.createGain(); g.gain.value = 0.012; n.connect(bp); bp.connect(g); g.connect(master); n.start(); this.nodes.push(n);
      }
    }
    close() {
      const c = this.ctx; if (!this.master) return;
      const m = this.master; const t = c.currentTime;
      try { m.gain.cancelScheduledValues(t); m.gain.setTargetAtTime(0, t, 0.04); } catch (e) { }
      const nodes = this.nodes.slice();
      setTimeout(() => { nodes.forEach(n => { try { n && n.stop(); } catch (e) { } }); try { m.disconnect(); } catch (e) { } }, 400);
      this.master = null;
    }
    setKeysGain(g) { if (this.keysLevel) this.keysLevel.gain.setTargetAtTime(this.cfg.mute.keys ? 0 : this.cfg.levels.keys * g, this.ctx.currentTime, 0.05); }
    // ---- instruments
    noiseSrc(t, dur) {
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      s.start(t, Math.random() * 1.5, dur + 0.02); return s;
    }
    env(g, t, peak, att, dec, floor) {
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + att);
      g.gain.exponentialRampToValueAtTime(floor || 0.0001, t + att + dec);
    }
    kick(t, v) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
      this.env(g, t, v * 0.95, 0.004, 0.32); o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.4);
    }
    snare(t, v, ghost) {
      const c = this.ctx, n = this.noiseSrc(t, 0.25), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7; this.env(g, t, v * 0.7, 0.002, ghost ? 0.07 : 0.17);
      n.connect(f); f.connect(g); g.connect(this.drums);
      const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      this.env(og, t, v * 0.35, 0.002, 0.1); o.connect(og); og.connect(this.drums); o.start(t); o.stop(t + 0.15);
    }
    rim(t, v) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1750;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 3;
      this.env(g, t, v * 0.35, 0.001, 0.035); o.connect(f); f.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.06);
    }
    hat(t, v, open, pedal) {
      const c = this.ctx, d = open ? 0.28 : (pedal ? 0.07 : 0.045), n = this.noiseSrc(t, d), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'highpass'; f.frequency.value = pedal ? 5200 : 7200; this.env(g, t, v * 0.32, 0.001, d); n.connect(f); f.connect(g); g.connect(this.drums);
    }
    ride(t, v) {
      const c = this.ctx, g = c.createGain(); this.env(g, t, v * 0.22, 0.001, 0.5); g.connect(this.drums);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4800; hp.connect(g);
      [3150, 4380, 5710, 7020].forEach(fr => { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = fr; const og = c.createGain(); og.gain.value = 0.18; o.connect(og); og.connect(hp); o.start(t); o.stop(t + 0.55); });
      const n = this.noiseSrc(t, 0.15), ng = c.createGain(); ng.gain.value = 0.5; n.connect(ng); ng.connect(hp);
    }
    brush(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.4), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = 0.6; this.env(g, t, v * 0.22, 0.05, 0.28); n.connect(f); f.connect(g); g.connect(this.drums);
    }
    shaker(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.1), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 6500; f.Q.value = 1; this.env(g, t, v * 0.18, 0.012, 0.07); n.connect(f); f.connect(g); g.connect(this.drums);
    }
    snap(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.12), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 1.5; this.env(g, t, v * 0.55, 0.001, 0.09); n.connect(f); f.connect(g); g.connect(this.drums);
    }
    tick(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.01), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'highpass'; f.frequency.value = 2500; this.env(g, t, v, 0.0005, 0.006); n.connect(f); f.connect(g); g.connect(this.master);
    }
    click(t, accent) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = accent ? 1560 : 1040;
      this.env(g, t, accent ? 0.5 : 0.32, 0.001, 0.05); o.connect(g); g.connect(this.master || c.destination); o.start(t); o.stop(t + 0.08);
    }
    bassNote(t, midi, dur, v, style) {
      const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = style === 'funk' ? 'sawtooth' : (style === 'rnb' ? 'sine' : 'triangle'); o.frequency.value = f;
      lp.type = 'lowpass'; lp.frequency.value = style === 'funk' ? 520 : (style === 'jazz' ? 420 : 330);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.7, t + 0.012);
      g.gain.exponentialRampToValueAtTime(v * 0.38, t + Math.min(dur, 0.4)); g.gain.setTargetAtTime(0.0001, t + dur * 0.92, 0.05);
      o.connect(lp); lp.connect(g); g.connect(this.bass); o.start(t); o.stop(t + dur + 0.4);
      if (style !== 'funk') { const s = c.createOscillator(), sg = c.createGain(); s.type = 'sine'; s.frequency.value = f; sg.gain.value = 0.5; s.connect(sg); sg.connect(g); s.start(t); s.stop(t + dur + 0.4); }
    }
    rhodes(t, midi, dur, vel, att) {
      const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), car = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), vg = c.createGain();
      car.type = 'sine'; car.frequency.value = f; mo.type = 'sine'; mo.frequency.value = f;
      const br = this.cfg.brightness, idx = f * (0.9 + 1.7 * vel) * (0.5 + br);
      mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.12), t + 0.55);
      mo.connect(mg); mg.connect(car.frequency);
      const a = att || 0.004, end = t + Math.max(dur, 0.12);
      vg.gain.setValueAtTime(0.0001, t); vg.gain.linearRampToValueAtTime(vel * 0.2, t + a);
      vg.gain.exponentialRampToValueAtTime(vel * 0.11, t + a + 0.9);
      vg.gain.setValueAtTime(vel * 0.11 * Math.exp(-Math.max(0, end - t - a) * 0.8), end); vg.gain.setTargetAtTime(0.0001, end, 0.14);
      car.connect(vg); vg.connect(this.keysIn);
      if (this.wobG) { this.wobG.connect(car.detune); this.wobG.connect(mo.detune); }
      // tine bark
      const ti = c.createOscillator(), tg = c.createGain(); ti.type = 'sine'; ti.frequency.value = Math.min(f * 7, 9000);
      tg.gain.setValueAtTime(vel * 0.05, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); ti.connect(tg); tg.connect(this.keysIn);
      car.start(t); mo.start(t); ti.start(t); const stop = end + 0.9; car.stop(stop); mo.stop(stop); ti.stop(t + 0.12);
    }
    chordHit(t, chord, dur, vel, o) {
      o = o || {};
      const notes = voicing(chord, this.prevVoicing, this.cfg.variety === 0 ? this.form : null);
      this.prevVoicing = notes;
      const roll = o.roll != null ? o.roll : 0.011;
      notes.forEach((m, i) => this.rhodes(t + i * roll + (Math.random() - 0.5) * 0.004, m, dur, vel * (0.88 + Math.random() * 0.24), o.att));
    }

    // ---- one bar of backing. info: {t0, spb, chord, next, barIn, last, swing, countIn}
    scheduleBar(info) {
      const st = this.style, spb = info.spb, t0 = info.t0, ch = info.chord, nx = info.next || ch;
      const sw = info.swing, off = 0.5 + sw / 6;
      const T = b => t0 + b * spb;
      const human = () => (Math.random() - 0.5) * 0.012;
      const lofiLag = (st.id === 'lofi') ? 0.018 : (st.id === 'rnb' ? 0.012 : 0);
      const variety = this.cfg.variety;
      const rootM = 36 + mod(ch.root, 12), nextM = 36 + mod(nx.root, 12);
      if (info.countIn) { for (let b = 0; b < 4; b++) this.click(T(b), b === 0); return; }
      if (st.id === 'jazz') {
        const brush = info.brush;
        [0, 1, 2, 3].forEach(b => { (brush ? this.brush : this.ride).call(this, T(b) + human(), b % 2 ? 0.8 : 0.65); });
        [1 + off, 3 + off].forEach(b => { (brush ? this.brush : this.ride).call(this, T(b) + human(), 0.5); });
        this.hat(T(1), 0.5, false, true); this.hat(T(3), 0.5, false, true);
        for (let b = 0; b < 4; b++) if (chance(0.35)) this.kick(T(b), 0.16 + (b === 0 ? 0.1 : 0));
        if (chance(0.3)) this.snare(T(pick([1 + off, 3 + off, 2 + off])) + human(), 0.28, true);
        if (chance(0.15)) this.rim(T(3 + off), 0.5);
        // bass
        const walking = info.walking;
        if (walking) {
          const t3 = rootM + ch.third, t5 = rootM + ch.fifth;
          const seq = [rootM, pick([t3, t5, rootM + 2]), pick([t5, t3, rootM + 12 > 50 ? rootM : rootM + 12]), nextM + pick([-1, 1])];
          seq.forEach((m, i) => this.bassNote(T(i) + human(), Math.max(34, Math.min(55, m)), spb * 0.92, 0.85, 'jazz'));
        } else {
          this.bassNote(T(0) + human(), rootM, spb * 1.8, 0.9, 'jazz');
          this.bassNote(T(2) + human(), rootM + ch.fifth, spb * 1.7, 0.8, 'jazz');
        }
        this.comp(info, [
          [{ b: 0, d: 1.4 }, { b: 1 + off, d: 0.7 }],
          [{ b: 0, d: 0.9 }, { b: 2 + off, d: 0.6 }, { b: 3 + off, d: 0.6, next: true }],
          [{ b: 1 + off, d: 1.6 }, { b: 3 + off, d: 0.7, next: true }],
          [{ b: 0, d: 3.4 }],
          [{ b: 0.0, d: 0.5 }, { b: 1 + off, d: 0.5 }, { b: 2 + off, d: 1.2 }]
        ], 0.0, 0.5);
      } else if (st.id === 'lofi') {
        const lag = lofiLag;
        this.kick(T(0) + human(), 0.7); if (chance(0.7)) this.kick(T(2 + 0.5 + sw * 0.1) + lag, 0.55); if (chance(0.3)) this.kick(T(3.75), 0.4);
        this.snare(T(1) + lag, 0.55); this.snare(T(3) + lag, 0.6); if (chance(0.3)) this.snare(T(3.75) + lag, 0.25, true);
        for (let i = 0; i < 8; i++) { const b = i / 2 + (i % 2 ? sw * 0.12 : 0); if (chance(0.88)) this.hat(T(b) + lag + human(), i % 2 ? 0.28 : 0.45, false, false); }
        if (info.barIn === 0 && chance(0.4)) this.hat(T(3.5) + lag, 0.5, true);
        this.bassNote(T(0) + lag, rootM, spb * 1.9, 0.85, 'lofi');
        if (chance(0.55)) this.bassNote(T(2.5) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 1.2, 0.7, 'lofi');
        if (this.cfg.vinyl) for (let i = 0; i < 4; i++) if (chance(0.5)) this.tick(T(rnd(0, 4)), rnd(0.05, 0.16));
        this.comp(info, [
          [{ b: 0, d: 2.6 }, { b: 2.5, d: 1.4 }],
          [{ b: 0, d: 1.8 }, { b: 2, d: 1.8 }],
          [{ b: 0, d: 3.8 }],
          [{ b: 0.5, d: 1.5 }, { b: 2 + 0.5, d: 1.3 }, { b: 3.5, d: 0.5, next: true }]
        ], lofiLag, 0.45, { roll: 0.022 });
      } else if (st.id === 'rnb') {
        this.kick(T(0), 0.78); if (chance(0.5)) this.kick(T(2.75), 0.5);
        this.snap(T(2) + 0.012, 0.5); if (chance(0.3)) this.snap(T(1) + 0.012, 0.22);
        for (let i = 0; i < 8; i++) if (chance(0.7)) this.shaker(T(i / 2) + human(), i % 2 ? 0.3 : 0.5);
        if (chance(0.25)) this.rim(T(3.5), 0.4);
        this.bassNote(T(0), rootM, spb * 2.9, 0.95, 'rnb'); if (chance(0.45)) this.bassNote(T(3), rootM + (chance(0.5) ? 12 : ch.fifth), spb * 0.9, 0.7, 'rnb');
        this.comp(info, [
          [{ b: 0, d: 3.9, att: 0.07 }],
          [{ b: 0, d: 2.2, att: 0.05 }, { b: 2.5, d: 1.5 }],
          [{ b: 0, d: 3.9, att: 0.09 }, { b: 3.5, d: 0.5, next: true }]
        ], 0.01, 0.42, { roll: 0.03 });
      } else { // funk
        const s16 = n => T(n / 4 + ((n % 2) ? sw * 0.04 : 0));
        const kicks = pick([[0, 7, 10], [0, 3, 10], [0, 6, 10, 13], [0, 3, 7, 10]]);
        for (let n = 0; n < 16; n++) { const accent = n % 4 === 0 ? 0.55 : (n % 2 === 0 ? 0.4 : 0.22); if (chance(0.93)) this.hat(s16(n) + human(), accent, n === 14 && chance(0.35)); }
        kicks.forEach(n => this.kick(s16(n), 0.85));
        this.snare(s16(4), 0.85); this.snare(s16(12), 0.9);
        [6, 9, 14, 15].forEach(n => { if (chance(0.3)) this.snare(s16(n), 0.22, true); });
        kicks.forEach((n, i) => this.bassNote(s16(n), (i === kicks.length - 1 && chance(0.4)) ? rootM + 12 : (chance(0.2) ? rootM + ch.fifth : rootM), spb * 0.22, 0.9, 'funk'));
        if (chance(0.5)) this.bassNote(s16(15), rootM + 10 > 50 ? rootM : rootM + 10, spb * 0.2, 0.6, 'funk');
        const pats = [[0, 3, 6, 10], [3, 6, 11, 14], [0, 2, 7, 10, 12], [2, 5, 9, 13], [0, 7, 10]];
        const cells = pats.map(p => p.map(n => ({ b: n / 4, d: 0.2 })));
        this.comp(info, cells, 0, 0.55, { roll: 0.006 });
      }
    }
    comp(info, cells, lag, vel, o) {
      // landing / sustained bars get a held chord
      const spb = info.spb; let cell;
      const variety = this.cfg.variety;
      if (info.sustain) cell = [{ b: 0, d: Math.min(3.8, info.chordBarsLeft * 4 - 0.2) }];
      else if (variety === 0) cell = cells[(this.form) % cells.length];
      else cell = pick(cells);
      cell.forEach(h => {
        const ch = h.next ? (info.next || info.chord) : info.chord;
        const t = info.t0 + h.b * spb + lag + (Math.random() - 0.5) * 0.02;
        this.chordHit(Math.max(info.t0 - 0.2 * spb, t), ch, h.d * spb, vel * (0.85 + Math.random() * 0.3), { roll: o && o.roll, att: h.att });
      });
    }
  }

  Object.assign(CT, { QUAL, STYLES, RUNG_NAME, buildLoop, tempoFor, Band, voicing, chordName, RUNG_TEMPO_OFFSET });
  if (typeof module !== 'undefined') module.exports = CT;
})();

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
    { key: 'sweep', track: 'play', cat: 'Guitar', title: 'Sweeps', kind: 'sweep', mode: 'play', degs: ['R', '3', '5'], core: true, blurb: 'Play every one of a degree, low to high, then back down.', how: 'Play every note of the asked degree in the shape, one at a time, lowest pitch to highest. Then play them back down. The dots on screen fill in as each note is heard.' },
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

  Object.assign(CT, { SCREEN, PLAY, SCR, screenFrontier, planScreen, needFor, STEPS, stepDef, CORE, ADV, isMastered, coreDone, unitUnlocked, stepUnlocked, frontier, planGuitar, evalSegment, recordResult, stepStatus, unitProgress, tierOf, tierKey, median });
  if (typeof module !== 'undefined') module.exports = CT;
})();

'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mod = (n, m) => ((n % m) + m) % m;
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const BLOCK = { degree: 3, name: 4, build: 2, sweep: 2, land: 2, task: 1 };
  const KNOB = { tapFlash: 380, between: 520, playTimeout: 9000, sweepTimeout: 14000 };

  function degPC(root, deg, chordOrQ) {
    if (deg === 'R') return mod(root, 12);
    if (deg === '5') return mod(root + (chordOrQ && chordOrQ.fifth ? chordOrQ.fifth : 7), 12);
    const third = chordOrQ && typeof chordOrQ === 'object' ? chordOrQ.third : CT.thirdInt(chordOrQ);
    return mod(root + third, 12);
  }

  function weightsFor(unitId, degs, speedMs) {
    const rec = CT.log.all().filter(r => r.u === unitId && degs.indexOf(r.g) >= 0 && (r.d === 'find' || r.d === 'call' || r.d === 'name')).slice(-90);
    return degs.map(dg => {
      const rs = rec.filter(r => r.g === dg);
      if (rs.length < 4) return 1;
      const acc = rs.filter(r => r.c).length / rs.length;
      const ms = CT.median(rs.map(r => r.ms / Math.max(1, r.n || 1)));
      return 1 + 0.8 * clamp(ms / speedMs - 1, 0, 2) + 3 * (1 - acc);
    });
  }
  function weightedPick(items, ws) {
    let tot = ws.reduce((a, b) => a + b, 0), r = Math.random() * tot;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }

  // ---- simple metronome for the call-and-response drills ----
  class Metro {
    constructor(ctx) { this.ctx = ctx; this.timer = null; }
    start(bpm) {
      this.stop(); const c = this.ctx, spb = 60 / bpm; let t = c.currentTime + 0.1, n = 0;
      this.gain = c.createGain(); this.gain.gain.value = 0.5; this.gain.connect(c.destination);
      this.timer = setInterval(() => {
        while (t < c.currentTime + 0.25) {
          const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = n % 4 === 0 ? 1500 : 1000;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(n % 4 === 0 ? 0.3 : 0.18, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          o.connect(g); g.connect(this.gain); o.start(t); o.stop(t + 0.07); t += spb; n++;
        }
      }, 40);
    }
    stop() { if (this.timer) clearInterval(this.timer); this.timer = null; try { this.gain && this.gain.disconnect(); } catch (e) { } }
  }

  class Session {
    constructor(cfg, env) {
      this.cfg = cfg; this.env = env; this.id = cfg.id || uid(); cfg.id = this.id;
      this.settings = env.getSettings();
      this.segIdx = -1; this.seg = null; this.prompt = null; this.status = 'ready';
      this.segState = cfg.segments.map(s => ({ usedMs: 0, n: 0, loops: 0, prompts: s.prompts ? s.prompts.slice() : [], replay: !!s.prompts, used: [] }));
      this.activeMs = 0; this.startedAt = Date.now(); this.lastTick = 0; this.timers = new Set();
      this.view = {}; this.micOK = false; this.inputMode = cfg.input; this.notes = []; this.clockOff = 0;
      this.pausedFor = null; this.metro = null; this.tiersBefore = {};
      this.sessBand = {};
    }
    // ---------------------------------------------------------------- lifecycle
    after(ms, fn) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); return id; }
    clearTimers() { this.timers.forEach(t => clearTimeout(t)); this.timers.clear(); }
    needsPlay() { return this.cfg.segments.some(s => { const sp = this.specOf(s); return sp.mode === 'play' || sp.mode === 'both' || sp.kind === 'sweep' || sp.kind === 'land' || sp.kind === 'jam'; }); }
    specOf(seg) { return seg.spec || CT.stepDef(seg.stepKey) || { kind: 'jam', mode: 'play', rung: 1 }; }
    async start(resumeAt) {
      const env = this.env, st = this.settings;
      if (env.ctx && env.ctx.state !== 'running') { try { await env.ctx.resume(); } catch (e) { } }
      if (this.needsPlay() && this.cfg.input === 'mic') {
        try { await env.mic.start(); this.micOK = true; this.micOff = env.mic.onNote(n => this.onNote(n)); env.mic.onFail = m => this.micFailed(m); }
        catch (e) { this.micOK = false; this.inputMode = 'self'; this.view.notice = 'Microphone unavailable, switched to self-grading.'; }
      } else if (this.cfg.input === 'self') this.inputMode = 'self';
      this.status = 'running';
      this.segIdx = (resumeAt != null) ? resumeAt : 0;
      this.lastTick = nowMs();
      this.tick = setInterval(() => this.onTick(), 200);
      this.beginSegment();
    }
    micFailed(msg) { if (this.status === 'running' && this.inputMode === 'mic') { this.pause(); this.view.notice = msg + '. Session paused.'; this.emit(); } }
    onTick() {
      const t = nowMs(), dt = t - this.lastTick; this.lastTick = t;
      if (this.status !== 'running') return;
      const live = (this.prompt && !this.prompt.resolved) || (this.land && this.land.running);
      if (live && this.seg) { this.segState[this.segIdx].usedMs += dt; this.activeMs += dt; }
      const budget = this.seg ? this.seg.sec * 1000 : 0;
      if (this.seg && this.seg.count) this.view.countLeft = Math.max(0, this.seg.count - (this.segState[this.segIdx] ? this.segState[this.segIdx].n : 0));
      this.view.msLeft = Math.max(0, budget - (this.segState[this.segIdx] ? this.segState[this.segIdx].usedMs : 0));
      this.view.elapsed = this.activeMs;
      // keep the mic honest
      if (this.inputMode === 'mic' && this.cfg.input === 'mic' && this.env.mic && this.land && this.land.running && !this.env.mic.alive && !this.view.notice) this.micFailed('Microphone stopped');
      this.emit();
    }
    emit() { this.view.status = this.status; this.view.id = this.id; if (this.env.onChange) this.env.onChange(this.view, this); }
    pause() {
      if (this.status !== 'running') return;
      this.status = 'paused'; this.clearTimers();
      if (this.prompt && !this.prompt.resolved) this.prompt.interrupted = true;
      if (this.land && this.land.running) this.landPause();
      if (this.metro) this.metro.stop();
      this.persist(); this.emit();
    }
    async resume() {
      if (this.status !== 'paused') return;
      if (this.env.ctx && this.env.ctx.state !== 'running') { try { await this.env.ctx.resume(); } catch (e) { } }
      if (this.inputMode === 'mic' && this.env.mic && !this.env.mic.alive) {
        try { this.env.mic.stop(); await this.env.mic.start(); this.micOff = this.env.mic.onNote(n => this.onNote(n)); } catch (e) { this.inputMode = 'self'; this.view.notice = 'Microphone unavailable, switched to self-grading.'; }
      }
      this.view.notice = null; this.status = 'running'; this.lastTick = nowMs();
      const spec = this.specOf(this.seg);
      if (spec.kind === 'land' || spec.kind === 'jam') { this.landStart(true); }
      else { this.view.countdown = 3; this.emit(); this.after(900, () => { this.view.countdown = null; this.newPrompt(); }); }
      this.emit();
    }
    cancel(save) {
      this.status = 'cancelled'; this.clearTimers(); this.teardown();
      const meta = this.meta(true);
      if (save && this.segState.some(s => s.n > 0)) { meta.status = 'partial'; CT.sessionsStore.save(meta); CT.log.flush(); }
      else { CT.log.replace(CT.log.all().filter(r => r.s !== this.id)); CT.sessionsStore.remove(this.id); }
      CT.activeStore.set(null);
      this.emit();
    }
    teardown() {
      if (this.tick) clearInterval(this.tick); this.tick = null;
      if (this.metro) this.metro.stop();
      if (this.land) { this.landStop(); }
      if (this.micOff) { this.micOff(); this.micOff = null; }
      if (this.env.mic) { this.env.mic.setMinGate(0); if (this.env.mic.running) this.env.mic.stop(); }
    }
    meta(incomplete) {
      return {
        id: this.id, ts: this.startedAt, end: Date.now(), kind: this.cfg.kind, title: this.cfg.title, incomplete: !!incomplete, status: incomplete ? 'incomplete' : 'done',
        activeMs: Math.round(this.activeMs), cfg: this.cleanCfg(), style: this.cfg.style, input: this.inputMode, quality: this.cfg.quality, instrument: this.settings.instrument,
        segs: this.segState.map((s, i) => ({ unitId: this.cfg.segments[i].unitId, stepKey: this.cfg.segments[i].stepKey, n: s.n, sec: this.cfg.segments[i].sec }))
      };
    }
    cleanCfg() {
      const c = JSON.parse(JSON.stringify(this.cfg)); delete c.id;
      c.segments.forEach((s, i) => { s.prompts = undefined; s.recorded = this.segState[i].used; });
      return c;
    }
    persist() {
      CT.log.flush();
      CT.activeStore.set({ cfg: this.cfg, segIdx: this.segIdx, segState: this.segState, activeMs: this.activeMs, startedAt: this.startedAt, id: this.id, inputMode: this.inputMode, tiersBefore: this.tiersBefore, sessBand: this.sessBand });
    }
    static restore(saved, env) {
      const s = new Session(saved.cfg, env); s.id = saved.id; s.cfg.id = saved.id;
      s.segState = saved.segState; s.activeMs = saved.activeMs; s.startedAt = saved.startedAt; s.segIdx = saved.segIdx; s.tiersBefore = saved.tiersBefore || {};
      s.inputMode = saved.inputMode || s.cfg.input; s.sessBand = saved.sessBand || {}; s.status = 'paused';
      s.seg = s.cfg.segments[s.segIdx]; s.restored = true;
      return s;
    }
    // ---------------------------------------------------------------- segments
    beginSegment() {
      this.seg = this.cfg.segments[this.segIdx]; const ss = this.segState[this.segIdx];
      if (!this.seg) return this.finish();
      const spec = this.specOf(this.seg);
      this.view = Object.assign({}, this.view, { segIdx: this.segIdx, segCount: this.cfg.segments.length, segTitle: this.seg.title || spec.title, role: this.seg.role, kind: spec.kind, mode: spec.mode, budgetMs: this.seg.sec * 1000, notice: this.view.notice });
      if (spec.mode === 'play' || spec.mode === 'both' || spec.kind === 'sweep') {
        if (this.settings.metronomeCall && spec.kind !== 'land' && spec.kind !== 'jam' && this.env.ctx) {
          const bpm = clamp(60 + (this.settings.tempoAdj || 0), 40, 100);
          this.metro = this.metro || new Metro(this.env.ctx); this.metro.start(bpm);
        }
      } else if (this.metro) this.metro.stop();
      ss.keyBag = null; ss.block = null;
      if (spec.kind === 'land' || spec.kind === 'jam') { this.landInit(); this.landStart(false); }
      else { this.view.intro = true; this.emit(); this.after(this.view.noIntro ? 0 : 400, () => { this.view.intro = false; this.newPrompt(); }); }
    }
    endSegment() {
      this.clearTimers(); this.prompt = null; if (this.metro) this.metro.stop(); if (this.land) this.landStop();
      this.segIdx++;
      if (this.segIdx >= this.cfg.segments.length) return this.finish();
      this.view.transition = this.cfg.segments[this.segIdx].title || '';
      this.emit();
      this.after(1200, () => { this.view.transition = null; this.beginSegment(); });
    }
    budgetDone() { const ss = this.segState[this.segIdx]; return this.seg.count ? ss.n >= this.seg.count : ss.usedMs >= this.seg.sec * 1000; }

    // ---------------------------------------------------------------- placements
    pickPlacement(seg, kind) {
      const st = this.settings, ss = this.segState[this.segIdx];
      if (ss.block && ss.block.left > 0 && ss.block.pl) { ss.block.left--; return ss.block.pl; }
      const qs = this.cfg.quality === 'mix' ? ['major', 'minor'] : [this.cfg.quality];
      let pool = [];
      const unitIds = seg.unitId === 'ALL' ? CT.UNITS.map(u => u.id) : [seg.unitId];
      qs.forEach(q => unitIds.forEach(uid => { pool = pool.concat(CT.pool(uid, q, { limit: CT.limitFor(st), open: !!this.cfg.open })); }));
      if (!pool.length) return null;
      let pl;
      if (st.keyOrder === 'random' || seg.unitId === 'ALL') {
        if (!ss.keyBag || !ss.keyBag.length) {
          ss.keyBag = pool.slice().sort(() => Math.random() - 0.5);
          if (ss.last && ss.keyBag.length > 1 && ss.keyBag[ss.keyBag.length - 1].id === ss.last) ss.keyBag.unshift(ss.keyBag.pop());
        }
        pl = ss.keyBag.pop();
      } else {
        const sorted = pool.slice().sort(st.keyOrder === 'fifths' ? (a, b) => ((a.key * 7) % 12) - ((b.key * 7) % 12) || (a.q < b.q ? -1 : 1) : (a, b) => a.key - b.key || (a.q < b.q ? -1 : 1));
        ss.walk = (ss.walk == null ? -1 : ss.walk) + 1; pl = sorted[ss.walk % sorted.length];
      }
      ss.last = pl.id;
      ss.block = { left: (BLOCK[kind] || 3) - 1, pl };
      return pl;
    }
    // ---------------------------------------------------------------- prompts
    newPrompt() {
      if (this.status !== 'running') return;
      const seg = this.seg, spec = this.specOf(seg), ss = this.segState[this.segIdx];
      if ((ss.replay && !ss.prompts.length) || (!ss.replay && this.budgetDone() && ss.n >= 1)) return this.endSegment();
      let pl, deg, desc = null;
      if (ss.replay) {
        desc = ss.prompts.shift();
        pl = CT.placement(desc.u === 'ALL' ? 'C' : desc.u, desc.k, desc.q, { limit: CT.limitFor(this.settings), open: !!this.cfg.open }) || this.pickPlacement(seg, spec.kind);
        deg = desc.g;
      } else {
        pl = this.pickPlacement(seg, spec.kind);
        if (!pl) { this.view.notice = 'No usable positions for this setup. Try another instrument limit or shape.'; this.emit(); return; }
        const degs = spec.degs || ['R', '3', '5'];
        deg = spec.kind === 'task' ? spec.tasks.join('') : degs.length > 1 ? weightedPick(degs, weightsFor(seg.unitId, degs, this.settings.speedMs)) : degs[0];
        if (spec.kind === 'name') deg = null;
      }
      const p = this.prompt = { kind: spec.kind, mode: spec.mode, pl, deg, t0: nowMs(), found: new Set(), wrong: 0, resolved: false, phase: 'tap', wrongCells: [], desc: null };
      if (spec.kind === 'task') {
        p.order = spec.tasks.slice(); p.phaseIdx = 0; p.phaseWrong = 0; p.phaseT = nowMs(); p.qn = ss.n + 1;
        p.targets = pl.tones.filter(t => p.order.indexOf(t.deg) >= 0); p.deg = p.order[0]; p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg, tk: spec.key };
      } else if (spec.kind === 'name') {
        const tone = (desc && desc.tone) ? pl.tones.find(t => t.s === desc.tone[0] && t.f === desc.tone[1]) : weightedPick(pl.tones, pl.tones.map(t => weightsFor(seg.unitId, [t.deg], this.settings.speedMs)[0]));
        p.tone = tone; p.deg = tone.deg; p.targets = [tone]; p.phase = 'answer'; p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: tone.deg, tone: [tone.s, tone.f] };
      } else if (spec.kind === 'build') {
        p.targets = pl.tones.slice(); p.deg = 'M'; p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: 'M' };
      } else if (spec.kind === 'sweep') {
        p.targets = CT.tonesByDeg(pl, deg); p.phase = 'sweep'; p.dirs = ['up', 'down'];
        p.expected = CT.sortedUniqueMidi(p.targets); p.dirIdx = 0; p.seqIdx = 0; p.sweepErr = 0; p.sweepT = nowMs(); p.noteMs = [];
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg };
      } else {
        p.targets = CT.tonesByDeg(pl, deg); p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg };
        if (spec.mode === 'play') { p.phase = 'play'; this.startPlayPhase(); }
      }
      p.targetPCs = deg && deg !== 'M' && spec.kind !== 'task' ? [degPC(pl.key, p.deg, pl.q)] : [];
      ss.used.push(p.desc);
      this.setView();
      this.afterPromptShown();
    }
    setView() {
      const p = this.prompt, pl = p.pl, spec = this.specOf(this.seg), v = this.view;
      v.pl = pl; v.deg = p.deg; v.phase = p.phase; v.targets = p.targets; v.found = Array.from(p.found); v.wrongCells = p.wrongCells;
      v.kind = spec.kind; v.mode = spec.mode; v.tone = p.tone || null; v.promptNo = this.segState[this.segIdx].n + 1;
      v.feedback = null; v.selfGrade = false; v.listening = false; v.detected = v.detected || null; v.revealed = false;
      v.resolved = false;
      const q = pl.q, w = CT.degWord(p.deg, q), wp = CT.degWordPlural(p.deg, q);
      v.sub = pl.label + '  ·  ' + pl.shapeLabel;
      if (spec.kind === 'task') {
        const od = p.order, d0 = od[p.phaseIdx];
        v.text = 'Find all the ' + CT.degWordPlural(d0, q);
        v.task = { order: od, idx: p.phaseIdx, labels: od.map(d => CT.degWordPlural(d, q)) };
      } else if (spec.kind === 'degree') {
        if (spec.mode === 'screen') v.text = 'Find the ' + wp;
        else if (spec.mode === 'play') { v.text = 'Play a ' + w; v.listening = this.inputMode === 'mic'; v.selfGrade = this.inputMode === 'self'; }
        else v.text = p.phase === 'tap' ? 'Find every ' + w : 'Now play one';
      } else if (spec.kind === 'name') v.text = 'What is this note?';
      else if (spec.kind === 'build') v.text = 'Tap every chord tone';
      else if (spec.kind === 'sweep') {
        v.text = 'Play the ' + wp + (p.dirs[p.dirIdx] === 'up' ? ', low to high' : ', high to low'); v.listening = this.inputMode === 'mic'; v.selfGrade = this.inputMode === 'self';
        v.seq = p.expected.map(m => CT.noteNameFlat(m)); v.seqIdx = p.seqIdx; v.dir = p.dirs[p.dirIdx];
      }
      v.noteCount = p.targets.length;
      this.emit();
    }
    afterPromptShown() { /* hook */ }
    startPlayPhase() {
      const p = this.prompt; p.tPlay = nowMs(); p.wrongNotes = []; p.phase = 'play'; this.clockSync();
      p.to = this.after(KNOB.playTimeout, () => { if (!p.resolved) this.finishPlay(false, null); });
    }
    clockSync() { if (this.env.ctx) this.clockOff = nowMs() - this.env.ctx.currentTime * 1000; }
    // ---- screen taps
    tap(s, f) {
      const p = this.prompt; if (!p || p.resolved || this.status !== 'running') return;
      if (p.kind === 'name' || p.phase !== 'tap') return;
      const key = s + ':' + f;
      if (p.found.has(key)) return;
      let hit = p.targets.find(t => t.s === s && t.f === f);
      if (hit && p.kind === 'task' && hit.deg !== p.order[p.phaseIdx]) hit = null;
      if (hit) {
        p.found.add(key);
        this.view.found = Array.from(p.found); this.view.lastTap = { s, f, ok: true, t: nowMs() };
        if (p.kind === 'task') {
          const d0 = p.order[p.phaseIdx], need = p.targets.filter(t => t.deg === d0);
          if (need.every(t => p.found.has(t.s + ':' + t.f))) this.completePhase(need);
        } else if (p.found.size === p.targets.length) this.completeFind();
      } else {
        p.wrong++; if (p.kind === 'task') p.phaseWrong++; p.wrongCells.push({ s, f, t: nowMs() }); if (p.wrongCells.length > 6) p.wrongCells.shift();
        this.view.lastTap = { s, f, ok: false, t: nowMs() }; this.view.wrongCells = p.wrongCells;
      }
      this.emit();
    }
    reveal() {
      const p = this.prompt; if (!p || p.resolved) return;
      if (p.kind === 'degree' && p.phase === 'play') return this.finishPlay(false, null, this.inputMode === 'self');
      if (p.kind === 'sweep') { p.dirIdx = p.dirs.length - 1; return this.finishSweepDir(false, this.inputMode === 'self'); }
      p.wrong += 2; if (p.kind === 'task') p.phaseWrong += 2; this.view.revealed = true; this.emit();
      this.after(1600, () => { this.view.revealed = false; this.emit(); });
    }
    rec(extra) {
      const seg = this.seg, p = this.prompt, st = this.settings;
      const base = { t: Date.now(), s: this.id, sg: this.segIdx, u: p ? p.pl.unit : seg.unitId, k: p ? p.pl.key : 0, q: p && p.pl.q === 'minor' ? 'm' : 'M', ins: st.instrument, step: seg.stepKey || null, i: 'screen' };
      const r = Object.assign(base, extra); CT.log.add(r); return r;
    }
    completePhase(need) {
      const p = this.prompt, d0 = p.order[p.phaseIdx], ms = Math.round(nowMs() - p.phaseT);
      const tone = need[0];
      this.rec({ d: 'find', g: d0, c: p.phaseWrong === 0 ? 1 : 0, ms, e: p.phaseWrong, n: need.length, qn: p.qn, tk: this.specOf(this.seg).key, u: p.pl.unit });
      p.phaseIdx++; p.phaseWrong = 0; p.phaseT = nowMs();
      if (p.phaseIdx >= p.order.length) { this.resolve(p.wrong === 0, p.wrong === 0 ? 'Clean' : p.wrong + (p.wrong === 1 ? ' miss' : ' misses'), Math.round(nowMs() - p.t0)); return; }
      p.deg = p.order[p.phaseIdx]; this.view.deg = p.deg; this.view.task.idx = p.phaseIdx;
      this.view.text = 'Now all the ' + CT.degWordPlural(p.deg, p.pl.q); this.view.feedback = null; this.emit();
    }
    completeFind() {
      const p = this.prompt, spec = this.specOf(this.seg), ms = Math.round(nowMs() - p.t0);
      const isBuild = spec.kind === 'build';
      this.rec({ d: isBuild ? 'build' : 'find', g: p.deg, c: p.wrong === 0 ? 1 : 0, ms, e: p.wrong, n: p.targets.length, bo: spec.mode === 'both' ? 1 : undefined });
      if (spec.mode === 'both') {
        p.phase = 'play'; p.resolvedFind = true; this.startPlayPhase();
        this.view.phase = 'play'; this.view.text = 'Now play one'; this.view.listening = this.inputMode === 'mic'; this.view.selfGrade = this.inputMode === 'self';
        this.emit(); return;
      }
      this.resolve(p.wrong === 0, p.wrong === 0 ? 'Clean' : p.wrong + (p.wrong === 1 ? ' miss' : ' misses'), ms);
    }
    answer(deg) {
      const p = this.prompt; if (!p || p.resolved || p.kind !== 'name') return;
      const ms = Math.round(nowMs() - p.t0), ok = deg === p.tone.deg;
      this.rec({ d: 'name', g: p.tone.deg, c: ok ? 1 : 0, ms, e: ok ? 0 : 1, n: 1, p: ok ? undefined : deg });
      this.view.answered = deg;
      this.resolve(ok, ok ? 'Right' : 'It was the ' + CT.degWord(p.tone.deg, p.pl.q), ms);
    }
    // ---- mic notes
    onNote(n) {
      if (this.status !== 'running') return;
      this.notes.push(n); if (this.notes.length > 80) this.notes.shift();
      this.view.detected = { name: CT.noteName(n.midi), midi: n.midi, cents: n.cents, t: nowMs() };
      const p = this.prompt;
      if (this.land && this.land.running) { this.emit(); return; }
      if (!p || p.resolved) { this.emit(); return; }
      const tPerf = n.t * 1000 + this.clockOff;
      if (p.kind === 'sweep' && p.phase === 'sweep') return this.sweepNote(n, tPerf);
      if (p.kind === 'degree' && p.phase === 'play') {
        if (tPerf < p.tPlay + 140) return;
        const strict = this.settings.strictOctave && !this.cfg.open;
        const ok = p.targets.some(t => t.midi % 12 === n.midi % 12 && (!strict || t.midi === n.midi));
        if (ok) this.finishPlay(true, Math.round(tPerf - p.tPlay));
        else { p.wrongNotes.push(mod(n.midi - p.pl.key, 12)); this.view.detected.ok = false; this.emit(); }
      }
    }
    selfGrade(ok) {
      const p = this.prompt;
      if (this.land && this.land.ask) { return this.landSelfGrade(ok); }
      if (!p || p.resolved) return;
      if (p.kind === 'degree' && p.phase === 'play') this.finishPlay(ok, Math.round(nowMs() - p.tPlay), true);
      else if (p.kind === 'sweep') this.sweepSelf(ok);
    }
    finishPlay(ok, ms, self) {
      const p = this.prompt; if (!p || p.resolved) return;
      if (p.to) { clearTimeout(p.to); this.timers.delete(p.to); }
      const used = ms == null ? KNOB.playTimeout : ms;
      this.rec({ d: 'call', g: p.deg, c: ok ? 1 : 0, ms: used, e: (p.wrongNotes || []).length, n: 1, i: self ? 'self' : 'mic', p: (p.wrongNotes || []).length ? p.wrongNotes : undefined, bo: this.specOf(this.seg).mode === 'both' ? 1 : undefined });
      this.view.revealed = !ok; this.view.found = ok ? [] : p.targets.map(t => t.s + ':' + t.f);
      this.resolve(ok, ok ? (used / 1000).toFixed(1) + ' s' : (self ? 'Missed' : 'Not heard in time'), used);
    }
    // ---- sweeps
    sweepNote(n, tPerf) {
      const p = this.prompt; const dir = p.dirs[p.dirIdx];
      const seq = dir === 'up' ? p.expected : p.expected.slice().reverse();
      if (tPerf < p.sweepT + 120) return;
      const want = seq[p.seqIdx], strict = this.settings.strictOctave;
      const ok = strict ? n.midi === want : mod(n.midi, 12) === mod(want, 12);
      if (ok) { p.seqIdx++; p.noteMs.push(tPerf); this.view.seqIdx = p.seqIdx; this.view.detected.ok = true; if (p.seqIdx >= seq.length) return this.finishSweepDir(true); }
      else { if (mod(n.midi, 12) !== mod(seq[Math.max(0, p.seqIdx - 1)], 12) || p.seqIdx === 0) { p.sweepErr++; this.view.detected.ok = false; } }
      this.emit();
    }
    sweepSelf(ok) { this.finishSweepDir(ok, true); }
    finishSweepDir(ok, self) {
      const p = this.prompt, dir = p.dirs[p.dirIdx], total = p.expected.length;
      const ms = Math.round(nowMs() - p.sweepT);
      this.rec({ d: 'sweep', g: p.deg, c: p.sweepErr === 0 && ok ? 1 : 0, ms: ok ? ms : KNOB.sweepTimeout, e: p.sweepErr + (ok ? 0 : 1), n: total, i: self ? 'self' : 'mic', dir });
      p.dirIdx++;
      if (p.dirIdx >= p.dirs.length) { this.resolve(ok && p.sweepErr === 0, 'Sweep done', ms); return; }
      p.seqIdx = 0; p.sweepErr = 0; p.sweepT = nowMs(); p.noteMs = [];
      this.clockSync(); this.setView();
    }
    resolve(ok, text, ms) {
      const p = this.prompt; p.resolved = true; p.phase = 'result';
      const ss = this.segState[this.segIdx]; ss.n++;
      this.view.feedback = { ok, text, ms }; this.view.resolved = true; this.view.phase = 'result';
      this.view.revealed = this.view.revealed || !ok; this.view.found = ok && p.kind !== 'name' && p.kind !== 'sweep' ? p.targets.map(t => t.s + ':' + t.f) : this.view.found;
      if (!ok && p.kind !== 'sweep') this.view.found = p.targets.map(t => t.s + ':' + t.f);
      this.emit(); this.persistSoft();
      this.after(ok ? KNOB.between : KNOB.between + 700, () => { this.view.revealed = false; this.newPrompt(); });
    }
    persistSoft() { const ss = this.segState[this.segIdx]; if (ss.n % 3 === 0) this.persist(); }

    // ---------------------------------------------------------------- landing
    landInit() {
      const spec = this.specOf(this.seg), st = this.settings, ss = this.segState[this.segIdx];
      const rung = spec.rung || 1, style = this.cfg.style;
      const tiers = CT.progressStore.tiers();
      const tier = this.cfg.tierOverride != null ? this.cfg.tierOverride : CT.tierOf(tiers, this.seg.unitId, rung);
      this.tiersBefore[CT.tierKey(this.seg.unitId, rung)] = tier;
      const tempo = this.cfg.tempo ? this.cfg.tempo : CT.tempoFor(style, rung, tier, st.tempoAdj);
      const variety = st.variety === 'auto' ? (this.cfg.gated && rung === 1 && spec.plan === 'fixed' ? 0 : 1) : +st.variety;
      this.land = {
        rung, spec, tempo, tier, spb: 60 / tempo, running: false, loopIdx: ss.loops || 0, bars: [], events: [], curLoop: null, nextLoop: null,
        variety, richness: st.richness, swing: st.swing >= 0 ? st.swing : CT.STYLES[style].swing, jam: spec.kind === 'jam', targetLoops: 0, ask: null, evalQ: [], lastDeg: null, endAt: null
      };
      const loopSec = this.land.spb * 4 * (rung === 1 ? st.loopBars : (rung === 2 ? 4 : (rung === 3 ? 4 : 4 * st.barsEach)));
      this.land.loopSec = loopSec;
      this.land.targetLoops = Math.max(3, Math.round(this.seg.sec / loopSec));
      if (this.seg.loops) this.land.targetLoops = this.seg.loops;
      this.land.loopsBudget = this.land.targetLoops;
    }
    buildLoopFor(idx) {
      const L = this.land, st = this.settings, ss = this.segState[this.segIdx];
            // key block: new placement every 2 loops
      let pl;
      if (idx % 2 === 0 || !L.curPl) { ss.block = null; pl = this.pickPlacement(this.seg, 'land'); L.curPl = pl; }
      else pl = L.curPl;
      if (!pl) return null;
      const loop = CT.buildLoop({ rung: L.rung, quality: pl.q, key: pl.key, variety: L.variety, richness: L.richness, loopBars: st.loopBars, barsEach: st.barsEach, sess: this.sessBand });
      loop.pl = pl; loop.idx = idx;
      // landings and their targets
      let bar = 0; loop.landings = [];
      loop.chords.forEach((c, ci) => {
        c.startBar = bar; if (c.land) loop.landings.push({ chordIdx: ci, bar });
        bar += c.bars;
      });
      let degs = [];
      loop.landings.forEach(l => {
        let d;
        if (L.spec.plan === 'fixed') d = L.spec.deg;
        else { do { d = pick(['R', '3', '5']); } while (d === L.lastDeg && Math.random() < 0.7); }
        L.lastDeg = d; l.deg = d; degs.push(d);
      });
      loop.plan = degs;
      return loop;
    }
    landStart(isResume) {
      const L = this.land, env = this.env, st = this.settings, ctx = env.ctx;
      if (!ctx) return;
      const style = this.cfg.style;
      const micMode = this.inputMode === 'mic';
      let keysGain = 1;
      if (micMode && st.keysWithMic === 'quiet') keysGain = 0.4; if (micMode && st.keysWithMic === 'off') keysGain = 0;
      const band = env.band; band.open({ style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: st.vinyl, keysGain, variety: L.variety });
      band.form = Math.floor(Math.random() * 4);
      if (micMode && env.mic) env.mic.setMinGate(st.bleedRms ? st.bleedRms * 2.5 : 0);
      L.running = true; L.events = []; L.bars = []; L.evalQ = []; L.ask = null; L.curLoop = null; L.nextLoop = null; L.prevLoop = null; L.curPl = isResume ? L.curPl : null;
      L.nextBarT = ctx.currentTime + 0.35; L.countIn = this.settings.countIn; L.barCounter = 0; L.loopStartBar = 0; L.loopBarIdx = 0;
      L.curLoop = this.buildLoopFor(L.loopIdx);
      if (!L.curLoop) { this.view.notice = 'No usable positions for this setup.'; L.running = false; return this.emit(); }
      L.nextLoop = null; this.clockSync();
      this.view.kind = L.jam ? 'jam' : 'land'; this.view.phase = 'land'; this.view.pl = L.curLoop.pl;
      this.view.land = { tempo: L.tempo, rung: L.rung, plan: L.spec.plan };
      if (this.landTimer) clearInterval(this.landTimer);
      this.landTimer = setInterval(() => this.landTick(), 25);
      this.emit();
    }
    landPause() {
      const L = this.land; if (!L) return;
      L.running = false; if (this.landTimer) clearInterval(this.landTimer); this.landTimer = null;
      this.env.band.close();
      // the loop in progress is replayed from its start
      this.segState[this.segIdx].loops = L.loopIdx;
    }
    landStop() {
      const L = this.land; if (!L) return;
      L.running = false; if (this.landTimer) clearInterval(this.landTimer); this.landTimer = null;
      if (this.env.band) this.env.band.close(); this.land = null;
    }
    landTick() {
      const L = this.land, ctx = this.env.ctx; if (!L || !L.running || this.status !== 'running') return;
      const now = ctx.currentTime;
      // schedule bars ahead
      let guard = 0;
      while (L.nextBarT - now < 0.4 && guard++ < 4) {
        if (L.ending) break;
        this.landScheduleBar();
      }
      // reveals + evaluation
      for (const ev of L.events) {
        if (ev.state === 'pending' && now >= ev.evalAt) this.landEvaluate(ev);
      }
      // advance view
      const cur = this.landCurrentBar(now);
      this.view.land.cur = cur ? { loopIdx: cur.loopIdx, bar: cur.barInLoop, countIn: cur.countIn, chordIdx: cur.chordIdx } : null;
      if (L.ending && !L.events.some(e => e.state === 'pending') && now > L.endAt) { this.landFinishSegment(); }
    }
    landScheduleBar() {
      const L = this.land, st = this.settings, ctx = this.env.ctx, band = this.env.band, spb = L.spb;
      const t0 = L.nextBarT;
      if (L.countIn) {
        band.scheduleBar({ t0, spb, chord: L.curLoop.chords[0], next: L.curLoop.chords[0], countIn: true, swing: L.swing });
        L.countInT = t0; L.bars.push({ t0, countIn: true, loopIdx: L.loopIdx, barInLoop: -1 });
        L.countIn = false; L.nextBarT = t0 + 4 * spb; return;
      }
      const loop = L.curLoop, b = L.loopBarIdx;
      if (b === 0) loop.startT = t0;
      // find chord for this bar
      let ci = 0; for (let i = 0; i < loop.chords.length; i++) if (b >= loop.chords[i].startBar) ci = i;
      const chord = loop.chords[ci], barIn = b - chord.startBar, left = chord.bars - barIn;
      let nextChord;
      if (b + 1 < loop.bars) { const nb = b + 1; let nci = 0; for (let i = 0; i < loop.chords.length; i++) if (nb >= loop.chords[i].startBar) nci = i; nextChord = loop.chords[nci]; }
      else {
        if (!L.nextLoop && L.loopIdx + 1 < L.loopsBudget) L.nextLoop = this.buildLoopFor(L.loopIdx + 1);
        nextChord = L.nextLoop ? L.nextLoop.chords[0] : loop.chords[0];
      }
      // landing event at chord start
      const landing = loop.landings.find(l => l.bar === b);
      if (landing && !L.jam) {
        const target = L.spec.plan === 'fixed' ? landing.deg : landing.deg;
        const idealB = t0, offFrac = 0.5 + L.swing / 6, idealA = t0 - spb * (1 - offFrac);
        const ev = { t: t0, idealA, deg: target, chord, loopIdx: L.loopIdx, bar: b, state: 'pending', pl: loop.pl, evalAt: t0 + spb * 0.75, mode: st.timing, spb, plan: L.spec.plan, key: loop.pl.key, q: loop.pl.q, revealAt: L.spec.plan === 'live' ? t0 - 2 * spb : -1 };
        ev.pcs = [degPC(chord.root, target, chord)];
        L.events.push(ev);
        // sustain landing chord
      }
      const sustain = !!landing || (chord.land && barIn === 0 && chord.bars > 1);
      band.cfg.variety = L.variety;
      band.scheduleBar({ t0, spb, chord, next: nextChord, barIn, chordBarsLeft: left, sustain: !!landing && chord.bars >= 1 && L.rung !== 4 ? true : (L.rung === 4 ? barIn === 0 && Math.random() < 0.3 : false), swing: L.swing, brush: Math.random() < 0.25, walking: L.tempo < 200 && (L.variety > 0 ? Math.random() < 0.6 : (this.sessBand.walk = this.sessBand.walk == null ? Math.random() < 0.5 : this.sessBand.walk)) });
      L.bars.push({ t0, loopIdx: L.loopIdx, barInLoop: b, chordIdx: ci, countIn: false });
      if (L.bars.length > 24) L.bars.shift();
      L.loopBarIdx++; L.nextBarT = t0 + 4 * spb;
      if (L.loopBarIdx >= loop.bars) {
        // loop complete
        this.segState[this.segIdx].loops = L.loopIdx + 1;
        L.loopIdx++; L.loopBarIdx = 0; L.prevLoop = L.curLoop;
        if (L.loopIdx >= L.loopsBudget || (this.budgetDone() && L.loopIdx >= 3 && !L.jam) || (L.jam && this.budgetDone())) {
          L.ending = true; L.endAt = L.nextBarT + 0.2; return;
        }
        L.curLoop = L.nextLoop || this.buildLoopFor(L.loopIdx); L.nextLoop = null;
        if (!L.curLoop) { L.ending = true; L.endAt = L.nextBarT; }
        else this.persistSoft();
      }
    }
    landCurrentBar(now) {
      const L = this.land; let cur = null;
      for (const b of L.bars) if (now >= b.t0) cur = b;
      return cur;
    }
    landSnapshot() {
      const L = this.land, ctx = this.env.ctx; if (!L) return null;
      const now = ctx.currentTime, cur = this.landCurrentBar(now), spb = L.spb;
      const beat = cur ? clamp((now - cur.t0) / spb, 0, 3.999) : null;
      const loops = [L.prevLoop, L.curLoop, L.nextLoop].filter(Boolean), targets = [];
      loops.forEach(loop => {
        let base = loop.startT;
        if (base == null) {
          if (loop === L.nextLoop && L.curLoop && L.curLoop.startT != null) base = L.curLoop.startT + L.curLoop.bars * 4 * spb;
          else if (loop === L.curLoop && L.countInT != null) base = L.countInT + 4 * spb;
        }
        if (base == null) return;
        loop.landings.forEach(l => {
          const t = base + l.bar * 4 * spb, ev = L.events.find(e => e.loopIdx === loop.idx && e.bar === l.bar);
          targets.push({ loopIdx: loop.idx, bar: l.bar, t, deg: l.deg, chord: loop.chords[l.chordIdx], ev, hidden: L.spec.plan === 'live' && now < t - 2 * spb });
        });
      });
      targets.sort((a, b) => a.t - b.t);
      const nextTarget = targets.find(t => t.t > now - spb * 0.8) || null;
      let loop = L.curLoop;
      if (cur && !cur.countIn) loop = loops.find(l => l.idx === cur.loopIdx) || L.curLoop;
      return { now, cur, beat, spb, tempo: L.tempo, loop, targets, nextTarget, countIn: !!(cur && cur.countIn), ask: L.ask, jam: L.jam, plan: L.spec.plan, rung: L.rung, loopIdx: L.loopIdx, loopsTotal: L.loopsBudget };
    }
    landEvaluate(ev) {
      const L = this.land, spb = ev.spb;
      ev.state = 'done';
      const mode = ev.mode;
      const winA = [ev.idealA - 0.3 * spb, ev.idealA + 0.3 * spb], winB = [ev.t - 0.35 * spb, ev.t + 0.6 * spb];
      const inWin = n => (mode === 'beat' && n.t >= winB[0] && n.t <= winB[1]) || (mode === 'anticip' && n.t >= winA[0] && n.t <= winA[1]) || (mode === 'either' && n.t >= winA[0] && n.t <= winB[1]);
      const notes = this.notes.filter(inWin);
      const strict = this.settings.strictOctave;
      const matchRange = ev.pl.tones.map(t => t.midi);
      const okNote = n => ev.pcs.indexOf(mod(n.midi, 12)) >= 0 && (!strict || (n.midi >= Math.min.apply(null, matchRange) && n.midi <= Math.max.apply(null, matchRange)));
      const good = notes.filter(okNote);
      const micMode = this.inputMode === 'mic';
      const spec = this.seg;
      if (!micMode) {
        // self grading: ask once the landing has passed
        L.ask = ev; ev.state = 'ask'; ev.askUntil = ev.t + spb * 5; this.view.ask = true; this.emit();
        this.after(spb * 4.2 * 1000, () => { if (ev.state === 'ask') { ev.state = 'skipped'; L.ask = null; this.view.ask = false; this.emit(); } });
        return;
      }
      let rec;
      if (good.length) {
        let best = null, bd = 1e9;
        good.forEach(n => { [ev.t, ev.idealA].forEach((ideal, k) => { if (mode === 'beat' && k === 1) return; if (mode === 'anticip' && k === 0) return; const d = Math.abs(n.t - ideal); if (d < bd) { bd = d; best = { n, ideal, k }; } }); });
        const off = Math.round((best.n.t - best.ideal) * 1000);
        ev.result = { ok: true, off, an: best.k === 1 ? 'a' : 'b', note: CT.noteName(best.n.midi) };
        rec = { c: 1, off, an: ev.result.an };
      } else {
        const wrong = notes.length ? notes[0] : null;
        ev.result = { ok: false, note: wrong ? CT.noteName(wrong.midi) : null };
        rec = { c: 0, p: wrong ? mod(wrong.midi - ev.chord.root, 12) : undefined, an: mode === 'anticip' ? 'a' : 'b' };
      }
      this.landRecord(ev, rec, 'mic');
    }
    landSelfGrade(ok) {
      const L = this.land, ev = L && L.ask; if (!ev) return;
      ev.state = 'done'; L.ask = null; this.view.ask = false;
      ev.result = { ok, self: true };
      this.landRecord(ev, { c: ok ? 1 : 0, an: this.settings.timing === 'anticip' ? 'a' : 'b' }, 'self');
    }
    landRecord(ev, rec, how) {
      const L = this.land, ss = this.segState[this.segIdx];
      CT.log.add(Object.assign({ t: Date.now(), s: this.id, sg: this.segIdx, d: 'land', u: this.seg.unitId, k: ev.key, q: ev.q === 'minor' ? 'm' : 'M', g: ev.deg, i: how, ins: this.settings.instrument, step: this.seg.stepKey || null, st: this.cfg.style, tp: L.tempo, rung: L.rung, ch: ev.chord.roman, lp: ev.loopIdx, n: 1, e: rec.c ? 0 : 1 }, rec));
      ss.n++;
      ss.used.push({ u: this.seg.unitId, k: ev.key, q: ev.q, g: ev.deg });
      this.view.feedback = { ok: !!rec.c, text: ev.result && ev.result.ok ? (CT.degWord(ev.deg, ev.q) + ' ' + (ev.result.off == null ? '' : (Math.abs(ev.result.off) <= 40 ? 'on time' : (ev.result.off < 0 ? Math.abs(ev.result.off) + ' ms early' : ev.result.off + ' ms late')))) : (ev.result && ev.result.note ? 'Played ' + ev.result.note : 'Missed'), t: nowMs() };
      this.emit();
    }
    landFinishSegment() {
      const L = this.land; if (!L || L.finishing) return; L.finishing = true;
      this.landStop(); this.endSegment();
    }
    // ---------------------------------------------------------------- finish
    finish() {
      this.clearTimers(); this.teardown(); this.status = 'done';
      const st = this.settings, prog = CT.progressStore.get(), tiers = CT.progressStore.tiers();
      CT.log.flush();
      const all = CT.log.all().filter(r => r.s === this.id);
      const results = [];
      this.cfg.segments.forEach((seg, i) => {
        const spec = this.specOf(seg), atts = all.filter(r => r.sg === i);
        if (spec.kind === 'jam') { results.push({ title: seg.title || 'Jam', n: 0, jam: true, sec: Math.round(this.segState[i].usedMs / 1000) }); return; }
        const ev = CT.evalSegment(spec, atts, st);
        const r = { unitId: seg.unitId, stepKey: seg.stepKey, title: seg.title || spec.title, role: seg.role, ev, spec: { kind: spec.kind } };
        if (this.cfg.gated && seg.stepKey && CT.stepDef(seg.stepKey)) {
          const e = CT.recordResult(prog, seg.unitId, CT.stepDef(seg.stepKey), ev, this.id, st);
          const need = CT.needFor(CT.stepDef(seg.stepKey), st); r.need = need; r.mastered = e.mastered; r.recentPass = e.sessions.slice(-need).filter(x => x.pass).length;
          if (spec.kind === 'land' && ev.valid && ev.pass) {
            const k = CT.tierKey(seg.unitId, spec.rung), cur = CT.tierOf(tiers, seg.unitId, spec.rung);
            if (cur < 4) { tiers[k] = cur + 1; r.tierUp = cur + 1; }
          }
        }
        results.push(r);
      });
      CT.progressStore.save(prog); CT.progressStore.saveTiers(tiers);
      const meta = this.meta(false); meta.results = results.map(r => ({ title: r.title, unitId: r.unitId, stepKey: r.stepKey, n: r.ev ? r.ev.n : 0, acc: r.ev ? r.ev.acc : 0, speed: r.ev ? r.ev.speed : null, pass: r.ev ? r.ev.pass : false, valid: r.ev ? r.ev.valid : false }));
      CT.sessionsStore.save(meta); CT.activeStore.set(null);
      this.results = results; this.view.results = results; this.emit();
      if (this.env.onDone) this.env.onDone(results, this);
    }
  }

  Object.assign(CT, { Session, Metro, degPC });
  if (typeof module !== 'undefined') module.exports = CT;
})();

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
    scr.forEach(r => { good += r.n || 1; tot += (r.n || 1) + (r.e || 0); });
    oth.forEach(r => { good += r.c ? 1 : 0; tot += 1; });
    return tot ? good / tot : null;
  }
  function speedOf(rs) {
    const v = [];
    rs.forEach(r => {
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
  function degPlural(dg) { return dg === 'R' ? 'roots' : dg === '3' ? '3rds' : '5ths'; }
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
      if (vert) g += `<text x="20" y="${yOf(f) + 5}" fill="#5f6b79" font-size="13" font-weight="600" text-anchor="middle">${f}</text>`;
      else g += `<text x="${xOf(f)}" y="${top + 5 * sp + 24}" fill="#5f6b79" font-size="13" font-weight="600" text-anchor="middle">${f}</text>`;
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
  function isLandscape() { return window.matchMedia && window.matchMedia('(orientation: landscape)').matches; }
  function boardOrient(settings) {
    if (settings.board === 'vertical') return 'v'; if (settings.board === 'horizontal') return 'h';
    return isLandscape() ? 'h' : 'v';
  }
  const fmtMs = ms => ms == null ? '–' : (ms / 1000).toFixed(1) + ' s';
  const pct = x => x == null ? '–' : Math.round(x * 100) + '%';
  const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtDate = t => { const d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };

  CT.ui = { $, $$, esc, DEGCOL, DEGHEX, boardSVG, boardOrient, fmtMs, pct, mmss, fmtDate, isLandscape };
  if (typeof module !== 'undefined') module.exports = CT;
})();

'use strict';
(function () {
  const U = CT.ui, { $, $$, esc, DEGCOL, boardSVG, boardOrient, fmtMs, pct, mmss, fmtDate } = U;
  const A = {
    tab: 'practice', pathway: null, settings: CT.settings(), unitSel: null, sheet: null, session: null, ctx: null, mic: null, band: null,
    free: { drill: null, task: 't3', degs: ['3'], unit: 'ALL', quality: 'major', count: 20, rung: 1, plan: 'announced', deg: '3' },
    logDays: 7, result: null, wake: null, lastSig: '', landSig: '', boardSig: '', pendingMinutes: null, cal: {}
  };
  window.A = A;
  const ICON = {
    practice: '<svg viewBox="0 0 24 24"><path d="M4 18V6M9 18V6M14 18V6M19 18V6M3 8h18M3 13h18"/></svg>',
    free: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></svg>',
    log: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };
  const TABS = [['practice', 'Practice'], ['free', 'Free'], ['log', 'Log'], ['settings', 'Settings']];
  const parseV = v => (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v);
  function setS(path, val) {
    const p = path.split('.'); let o = A.settings;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val; CT.saveSettings(A.settings);
  }
  const getS = path => path.split('.').reduce((o, k) => o[k], A.settings);
  const chip = (act, attrs, label, on, extra) => `<button class="chip${on ? ' on' : ''}${extra || ''}" data-act="${act}" ${attrs}>${label}</button>`;
  const seg = (act, key, opts, cur) => `<div class="seg">${opts.map(o => `<button class="${String(o[0]) === String(cur) ? 'on' : ''}" data-act="${act}" data-k="${key}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const sw = (key, label, sub) => `<div class="switch" data-act="toggle" data-k="${key}"><div><div>${label}</div>${sub ? `<div class="small">${sub}</div>` : ''}</div><div class="tg${getS(key) ? ' on' : ''}"></div></div>`;
  const range = (key, label, min, max, step, fmt) => `<div class="field"><label>${label} <span class="small" id="rv-${key.replace('.', '-')}">${fmt ? fmt(getS(key)) : getS(key)}</span></label><input type="range" data-act="range" data-k="${key}" data-f="${fmt ? '1' : ''}" min="${min}" max="${max}" step="${step}" value="${getS(key)}"></div>`;
  const RANGEFMT = { speedMs: v => (v / 1000).toFixed(1) + ' s', tempoAdj: v => (v > 0 ? '+' : '') + v + ' bpm', swing: v => v < 0 ? 'style default' : Math.round(v * 100) + '%', accPct: v => v + '%', micOffsetMs: v => v + ' ms', brightness: v => Math.round(v * 100) + '%', reverb: v => Math.round(v * 100) + '%' };
  const fmtFor = k => RANGEFMT[k.split('.').pop()] || null;

  // ------------------------------------------------------------------ audio plumbing
  function ensureAudio() {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = new AC({ latencyHint: 'interactive' });
      A.mic = new CT.MicInput(A.ctx, () => A.settings);
      A.band = new CT.Band(A.ctx);
    }
    if (A.ctx.state !== 'running') { try { A.ctx.resume(); } catch (e) { } }
  }
  async function wakeLock(on) {
    try {
      if (on && A.settings.wakeLock && navigator.wakeLock) A.wake = await navigator.wakeLock.request('screen');
      else if (A.wake) { await A.wake.release(); A.wake = null; }
    } catch (e) { }
  }

  const TASK_LIST = () => CT.SCREEN;
  const screenDrill = d => d === 'find' || d === 'name' || d === 'build';
  const unitName = id => id === 'ALL' ? 'Mixed shapes' : CT.unitById(id).name;
  const COUNTS = [10, 20, 30, 40, 50];
  // ------------------------------------------------------------------ HOME
  function qualityLabel(q) { return q === 'major' ? 'Major' : q === 'minor' ? 'Minor' : 'Mix'; }
  const PATHS = {
    screen: { name: 'Screen', line: 'Tap chord tones on a fretboard diagram. No guitar needed.' },
    guitar: { name: 'Guitar', line: 'Play chord tones on your guitar. The app listens through the mic, or you mark each answer yourself.' }
  };
  const micReady = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const MIC_NOTE = 'The mic only works when the app is opened from an https web address. Here it will switch to self-grading: you play the note, then tap Got it or Missed.';
  const LEGEND = `<div class="legend"><span><i style="background:var(--R)"></i>Root</span><span><i style="background:var(--T)"></i>3rd</span><span><i style="background:var(--F)"></i>5th</span></div>`;
  function titleHTML() {
    let h = `<div class="title"><div class="logo"><i style="background:var(--R)"></i><i style="background:var(--T)"></i><i style="background:var(--F)"></i></div><h1>Target Notes</h1>
      <div class="sub" style="font-size:15px">Learn where the root, 3rd and 5th of every chord sit inside the five CAGED shapes.</div></div>`;
    const act = CT.activeStore.get();
    if (act) h += `<div class="card"><div class="row"><div class="grow"><b>Session paused</b><div class="small">${esc(act.cfg.title || 'Practice')}</div></div><button class="btn primary sm" data-act="resume-active">Resume</button><button class="btn sm ghost" data-act="drop-active">✕</button></div></div>`;
    h += `<h2>Choose your pathway</h2>`;
    ['screen', 'guitar'].forEach(k => {
      const P = PATHS[k];
      h += `<button class="card path${A.settings.pathway === k ? ' last' : ''}" data-act="pick-path" data-v="${k}"><div class="row"><div class="grow"><b style="font-size:19px">${P.name}</b><div class="sub" style="margin-top:3px">${P.line}</div></div><span class="small" style="font-size:20px">›</span></div></button>`;
    });
    h += `<h2>How it works</h2><div class="card read">
      <p>Each question names a chord, like <b>A major</b>, and a CAGED shape, like <b>E shape</b>. The diagram shows the frets that shape covers. Strings run left to right from low E to high e, and fret numbers are on the side.</p>
      <p>Your job is to find the chord tones inside that window. Colours stay the same everywhere:</p>${LEGEND}
      <p>Each session is a set number of prompts, 20 by default, which you can change before you start. Screen levels are untimed: score 90% or better to pass. On Guitar, timing counts: each note has to be played promptly, and landings over the band have to hit the beat.</p>
      <p>You can switch pathway any time from the Practice tab.</p></div>`;
    return h;
  }
  function homeHTML() {
    const st = A.settings, prog = CT.progressStore.get(), act = CT.activeStore.get();
    const path = A.pathway || 'screen', P = PATHS[path];
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7 });
    let h = `<div class="row"><div class="grow"><h1>Target Notes</h1><div class="sub">${P.name} pathway${S.streak ? ' · ' + S.streak + '-day streak' : ''}</div></div><button class="btn sm" data-act="change-path">Switch to ${path === 'screen' ? 'Guitar' : 'Screen'}</button></div><div class="sep"></div>`;
    if (act) {
      const seg = act.cfg.segments[act.segIdx] || act.cfg.segments[0];
      h += `<div class="card"><div class="row"><div class="grow"><b>Session paused</b><div class="small">${esc(act.cfg.title || 'Practice')}</div></div><button class="btn primary sm" data-act="resume-active">Resume</button><button class="btn sm ghost" data-act="drop-active">✕</button></div></div>`;
    }
    const countField = `<div class="field"><label>Prompts</label>${seg('set', 'promptCount', COUNTS.map(c => [c, String(c)]), st.promptCount)}</div>`;
    const qualField = `<div class="field"><label>Chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>`;
    if (path === 'screen') {
      const fs = CT.screenFrontier(prog);
      if (fs) {
        const s0 = CT.stepDef(fs.stepKey), done = CT.SCREEN.filter(x => CT.isMastered(prog, 'ALL', x.key)).length;
        h += `<div class="card hero"><div class="small">LEVEL ${done + 1} OF ${CT.SCREEN.length}</div><div class="big-n" style="font-size:24px;margin:2px 0">${esc(s0.title)}</div><div class="how">${esc(s0.how)}</div>
          <div class="small" style="margin-top:6px">Pass with ${st.accPct}% of taps correct over at least 10 prompts.</div>
          ${countField}${qualField}
          <button class="btn primary block" data-act="start-screen">Start ${st.promptCount} prompts</button></div>`;
      } else h += `<div class="card hero"><b>All screen levels passed</b><div class="sub">Retake any level below, or try the Free tab.</div></div>`;
    } else {
      const f = CT.frontier(prog, st);
      if (!micReady() && st.input === 'mic') h += `<div class="notice">${MIC_NOTE}</div>`;
      if (f) {
        const u = CT.unitById(f.unitId), s = CT.stepDef(f.stepKey), stt = CT.stepStatus(prog, f.unitId, f.stepKey, st);
        h += `<div class="card hero"><div class="small">NEXT UP · ${esc(u.name.toUpperCase())} POSITION</div><div class="big-n" style="font-size:24px;margin:2px 0">${esc(s.title)}</div><div class="how">${esc(s.how)}</div>
          <div class="row" style="margin-top:8px"><span class="small">Passing sessions needed</span><span class="pips">${pips(stt)}</span></div>
          <div class="small" style="margin-top:6px">A session passes at ${st.accPct}% accuracy ${s.kind === 'land' ? 'with landings averaging within 170 ms of the beat' : 'with each note played within ' + ((st.speedMs + 500) / 1000).toFixed(1) + ' s'}.</div>
          ${countField}
          <div class="field"><label>How answers are checked</label>${seg('set', 'input', [['mic', 'Mic listens'], ['self', 'I mark them']], st.input)}</div>
          <div class="sep"></div><button class="btn primary block" data-act="start-guitar">Start ${st.promptCount} prompts</button></div>`;
        if (st.input === 'mic' && !st.calibrated) h += `<div class="small" style="margin:-2px 4px 10px">First time with the mic? Run Settings › Calibrate microphone so it can tell your guitar from room noise.</div>`;
      } else h += `<div class="card hero"><b>Every guitar step is mastered</b><div class="sub">Retake any step below, or use the Free tab.</div></div>`;
    }
    // path
    const f = CT.frontier(prog, st), fs = CT.screenFrontier(prog);
    h += `<h2>All ${path === 'screen' ? 'levels' : 'steps'}</h2>`;
    const sel = A.unitSel || (f ? f.unitId : CT.UNITS[0].id);
    if (path === 'guitar') h += `<div class="small" style="margin:-2px 2px 8px">Positions unlock in order. Tap one to see its steps.</div><div class="unitrow">${CT.UNITS.map((u, i) => {
      const unl = CT.unitUnlocked(prog, i, st), up = CT.unitProgress(prog, u.id);
      return `<button class="unit${u.id === sel ? ' on' : ''}${unl ? '' : ' lock'}" data-act="unit" data-u="${u.id}"><b>${u.name}</b><span>${up.coreDone}/${up.coreTotal}${up.advDone ? ' +' + up.advDone : ''}${unl ? '' : ' · locked'}</span><div class="meter"><i style="width:${Math.round(up.core * 100)}%"></i></div></button>`;
    }).join('')}</div>`;
    h += `<div class="card" style="padding:4px 12px">`;
    let lastCat = '';
    (path === 'guitar' ? CT.PLAY : CT.SCREEN).forEach(s => {
      const pu = path === 'guitar' ? sel : 'ALL';
      const cat = s.cat === 'Land' ? 'Land on the beat · ' + CT.RUNG_NAME[s.rung] : 'Find it on the guitar';
      if (path === 'guitar' && cat !== lastCat) { h += `<div class="small" style="padding:10px 4px 2px;letter-spacing:.06em">${cat.toUpperCase()}</div>`; lastCat = cat; }
      const t = CT.stepStatus(prog, pu, s.key, st), isF = f && f.unitId === pu && f.stepKey === s.key || (path === 'screen' && fs && fs.stepKey === s.key);
      const dot = t.mastered ? '<div class="dot m">✓</div>' : (t.unlocked ? `<div class="dot o">${isF ? '▸' : ''}</div>` : '<div class="dot l">·</div>');
      const last = t.last ? `Last: ${pct(t.last.acc)} · ${t.last.n} prompts` : esc(s.blurb);
      h += `<button class="step" data-act="open-step" data-u="${pu}" data-k="${s.key}">${dot}<div class="grow"><div style="font-weight:600">${esc(s.title)}${t.unlocked && !t.mastered && s.track !== 'screen' ? `<span class="pips">${pips(t)}</span>` : ''}</div><div class="small">${last}</div></div><span class="small">›</span></button>`;
    });
    h += `</div>`;
    return h;
  }
  function pips(t) { let s = ''; for (let i = 0; i < t.need; i++) s += `<i class="${i < t.recentPass ? 'p' : ''}"></i>`; return s; }

  // ------------------------------------------------------------------ FREE
  const DRILLS = [
    ['find', 'Find tasks', 'screen', 'Tap the asked chord tones on the diagram. Pick which task below.'],
    ['name', 'Name the note', 'screen', 'One fret is marked with a ?. Tap Root, 3rd or 5th to say which chord tone it is.'],
    ['build', 'Rebuild the chord', 'screen', 'Tap every root, 3rd and 5th in the shape, in any order.'],
    ['call', 'Call and response', 'guitar', 'The screen names a chord tone. Play it on the guitar inside the shown shape.'],
    ['both', 'Find, then play', 'guitar', 'Tap every note of the asked degree on the diagram, then play one of them on the guitar.'],
    ['sweep', 'Sweeps', 'guitar', 'Play every note of one degree in the shape, low to high, then back down.'],
    ['land', 'Land on the beat', 'guitar', 'A backing band plays. Play the target chord tone so it sounds on beat 1 of the chord.']
  ];
  function freeHTML() {
    const f = A.free, st = A.settings, path = A.pathway || 'screen';
    const list = DRILLS.filter(d => d[2] === path);
    if (!f.drill || !list.some(d => d[0] === f.drill)) f.drill = list[0][0];
    const multi = ['call', 'both', 'sweep'].indexOf(f.drill) >= 0;
    const scr = screenDrill(f.drill); const eu = (!scr && f.unit === 'ALL') ? 'C' : f.unit;
    let h = `<h1>Free practice</h1><div class="sub">Pick any drill, position and settings. Results are logged but don't unlock levels.</div>`;
    h += `<h2>Drill</h2><div class="card" style="padding:4px 12px">${list.map(d => `<button class="step" data-act="free-set" data-k="drill" data-v="${d[0]}"><div class="dot${f.drill === d[0] ? ' m' : ''}">${f.drill === d[0] ? '✓' : ''}</div><div class="grow"><div style="font-weight:600">${d[1]}</div><div class="small">${d[3]}</div></div></button>`).join('')}</div>`;
    if (f.drill === 'find') h += `<h2>Task</h2><div class="chips">${CT.SCREEN.map(t => chip('free-task', `data-v="${t.key}"`, esc(t.title), f.task === t.key)).join('')}</div>`;
    h += `<h2>Position</h2><div class="chips">${(scr ? [{ id: 'ALL', name: 'Mixed shapes' }] : []).concat(CT.UNITS).map(u => chip('free-set', `data-k="unit" data-v="${u.id}"`, u.name, eu === u.id)).join('')}</div>`;
    h += `<div class="field"><label>Chord quality</label>${seg('free-set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], f.quality)}</div>`;
    if (multi) h += `<div class="field"><label>Degrees to ask for</label><div class="chips">${['R', '3', '5'].map(d => chip('free-deg', `data-v="${d}"`, `<span class="dg-${d}">${d === '3' && f.quality === 'minor' ? '♭3' : d}</span>`, f.degs.indexOf(d) >= 0)).join('')}</div></div>`;
    if (f.drill === 'land') {
      h += `<h2>Backing track</h2><div class="field"><label>Loop</label><div class="chips">${[1, 2, 3, 4].map(r => chip('free-set', `data-k="rung" data-v="${r}"`, CT.RUNG_NAME[r], f.rung === r)).join('')}</div></div>`;
      h += `<div class="field"><label>Targets</label>${seg('free-set', 'plan', [['fixed', 'One degree'], ['announced', 'Shown ahead'], ['live', 'Called live']], f.plan)}</div>`;
      if (f.plan === 'fixed') h += `<div class="field"><label>Degree</label><div class="chips">${['R', '3', '5'].map(d => chip('free-set', `data-k="deg" data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, f.deg === d)).join('')}</div></div>`;
      h += `<div class="field"><label>Style</label><div class="chips">${Object.values(CT.STYLES).map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id)).join('')}</div></div>`;
      h += `<div class="field"><label>Where to land</label>${seg('set', 'timing', [['beat', 'On beat 1'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>`;
      h += range('tempoAdj', 'Tempo adjust', -20, 30, 1, RANGEFMT.tempoAdj);
      if (f.rung === 1) h += `<div class="field"><label>Loop length</label>${seg('set', 'loopBars', [[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], st.loopBars)}</div>`;
      if (f.rung === 4) h += `<div class="field"><label>Bars per chord</label>${seg('set', 'barsEach', [[1, '1 bar'], [2, '2 bars']], st.barsEach)}</div>`;
    }
    h += `<h2>Session</h2><div class="field"><label>${f.drill === 'land' ? 'Landings' : 'Prompts'}</label>${seg('free-set', 'count', COUNTS.map(c => [c, String(c)]), f.count)}</div>`;
    if (!scr) {
      h += `<div class="field"><label>How answers are checked</label>${seg('set', 'input', [['mic', 'Mic listens'], ['self', 'I mark them']], st.input)}</div>`;
      if (!micReady() && st.input === 'mic') h += `<div class="notice">${MIC_NOTE}</div>`;
    }
    h += `<div class="sep"></div><button class="btn primary block" data-act="free-start">Start ${f.count} ${f.drill === 'land' ? 'landings' : 'prompts'}</button><div class="sep"></div>`;
    return h;
  }
  function freeCfg() {
    const f = A.free, st = A.settings;
    const specs = { find: { kind: 'task', mode: 'screen', tasks: (CT.stepDef(f.task) || CT.stepDef('t3')).tasks, key: f.task }, call: { kind: 'degree', mode: 'play' }, both: { kind: 'degree', mode: 'both' }, name: { kind: 'name', mode: 'screen' }, build: { kind: 'build', mode: 'screen' }, sweep: { kind: 'sweep', mode: 'play' }, land: { kind: 'land', mode: 'play', rung: f.rung, plan: f.plan, deg: f.deg } };
    const drill = f.drill || 'find';
    const spec = Object.assign({ degs: f.degs.length ? f.degs.slice() : ['3'] }, specs[drill]);
    if (drill === 'name' || drill === 'build') spec.degs = ['R', '3', '5'];
    const title = (drill === 'find' ? (CT.stepDef(f.task) || CT.stepDef('t3')).title : DRILLS.find(d => d[0] === drill)[1]) + (drill === 'land' ? ' · ' + CT.RUNG_NAME[f.rung] : '');
    const scr = screenDrill(drill), unitId = (!scr && f.unit === 'ALL') ? 'C' : f.unit;
    return { kind: 'free', title, quality: f.quality, style: st.style, input: scr ? 'self' : st.input, gated: false, segments: [{ unitId, stepKey: null, spec, sec: 36000, count: f.count || 20, role: 'main', title }] };
  }
  function packetCfg(plan) {
    const st = A.settings;
    const segs = plan.segs.map(s => {
      return { unitId: s.unitId, stepKey: s.stepKey, sec: s.sec, count: s.count, role: s.role, title: CT.stepDef(s.stepKey).title };
    });
    return { kind: 'guided', title: (plan.screen ? 'Screen' : CT.unitById(plan.unitId).name) + ' · ' + CT.stepDef(plan.main).title, quality: st.quality, style: st.style, input: st.input, gated: true, segments: segs };
  }

  // ------------------------------------------------------------------ LOG
  function heatColor(score) {
    if (score == null) return '';
    const hue = Math.round(8 + score * 140); return `background:hsl(${hue} 52% ${22 + score * 4}%);border-color:hsl(${hue} 45% 32%)`;
  }
  function sparkSVG(series) {
    if (!series || series.length < 2) return '<div class="small" style="padding:8px 2px">The trend line appears once you have two practice days in range.</div>';
    const W = 320, H = 72, pad = 6, n = series.length, maxN = Math.max.apply(null, series.map(s => s.n));
    const x = i => pad + (W - 2 * pad) * (n === 1 ? 0.5 : i / (n - 1));
    let g = '';
    series.forEach((s, i) => { const bh = Math.max(2, (s.n / maxN) * 22); g += `<rect x="${x(i) - 4}" y="${H - bh - 2}" width="8" height="${bh}" rx="2" fill="#1e2832"/>`; });
    const pts = series.map((s, i) => s.acc == null ? null : [x(i), pad + (1 - Math.max(0, (s.acc - 0.5) / 0.5)) * (H - 2 * pad - 8)]).filter(Boolean);
    g += `<polyline fill="none" stroke="#3ddbb0" stroke-width="2.2" stroke-linejoin="round" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
    pts.forEach(p => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#3ddbb0"/>`; });
    return `<svg class="spark" viewBox="0 0 ${W} ${H}">${g}</svg><div class="small">Line: accuracy per day (50 to 100%). Bars: attempts.</div>`;
  }
  function logHTML() {
    const st = A.settings;
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: A.logDays, speedMs: st.speedMs });
    let h = `<h1>Log</h1><div class="sub">What the numbers say</div><div class="sep"></div>`;
    h += seg('log-days', 'd', [[1, 'Today'], [7, 'Week'], [30, 'Month'], ['all', 'All']], A.logDays);
    const dl = (a, b, unit, goodUp) => { if (a == null || b == null) return ''; const d = a - b; if (Math.abs(d) < (unit === '%' ? 0.01 : 100)) return '<span class="d">level</span>'; const up = d > 0; const good = goodUp ? up : !up; return `<span class="d ${good ? 'up' : 'down'}">${up ? '▲' : '▼'} ${unit === '%' ? Math.abs(Math.round(d * 100)) + ' pts' : fmtMs(Math.abs(d))}</span>`; };
    h += `<div class="sep"></div><div class="grid4"><div class="stat"><div class="l">Practice</div><div class="big-n">${S.minutes}<span class="small"> min</span></div><div class="d">${S.sessions} sessions · ${S.daysPracticed} days</div></div>
      <div class="stat"><div class="l">Accuracy</div><div class="big-n">${pct(S.acc)}</div>${dl(S.acc, S.pacc, '%', true)}</div>
      <div class="stat"><div class="l">Median response</div><div class="big-n">${fmtMs(S.speed)}</div>${dl(S.speed, S.pspeed, 's', false)}</div>
      <div class="stat"><div class="l">Landings</div><div class="big-n">${pct(S.land.acc)}</div><div class="d">${S.land.n} attempts${S.land.off != null && S.land.offN >= 5 ? ' · ' + (S.land.off > 0 ? '+' : '') + Math.round(S.land.off) + ' ms avg' : ''}</div></div></div>`;
    h += `<h2>Read-out</h2><div class="card read">${CT.interpret(S).map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
    h += `<h2>Position by degree</h2><div class="card"><div class="heat"><div></div><div class="h dg-R">Root</div><div class="h dg-3">3rd</div><div class="h dg-5">5th</div>`;
    CT.UNITS.forEach(u => {
      h += `<div class="u">${u.name}</div>`;
      ['R', '3', '5'].forEach(d => { const c = S.units[u.id][d]; h += `<div class="c" style="${heatColor(c.score)}">${c.n >= 3 && c.speed != null ? `<b>${(c.speed / 1000).toFixed(1)}s</b>${pct(c.acc)}` : '·'}</div>`; });
    });
    h += `</div><div class="small" style="margin-top:8px">Response time and accuracy per shape and chord tone. Green is quick and accurate, red is slow or error-prone. Cells fill in after 3 attempts.</div></div>`;
    h += `<h2>Trend</h2><div class="card">${sparkSVG(S.series)}</div>`;
    // history
    const hist = CT.sessionsStore.all().slice().reverse().slice(0, 30);
    h += `<h2>Sessions</h2><div class="card" style="padding:4px 12px">`;
    if (!hist.length) h += '<div class="small" style="padding:12px 2px">No sessions yet.</div>';
    hist.forEach(s => {
      const r = (s.results || []).filter(x => x.valid)[0];
      h += `<div class="hist"><div class="grow"><div style="font-weight:600">${esc(s.title || 'Practice')}</div><div class="small">${fmtDate(s.ts)} · ${Math.round((s.activeMs || 0) / 60000)} min ${s.incomplete ? '<span class="pill warn">partial</span>' : r ? (r.pass ? '<span class="pill ok">passed</span>' : '<span class="pill">scored</span>') : ''}${r ? ' · ' + pct(r.acc) : ''}</div></div>
        <button class="btn sm" data-act="hist-redo" data-id="${s.id}">Redo</button><button class="btn sm ghost" data-act="hist-replay" data-id="${s.id}">Replay</button><button class="btn sm ghost bad" data-act="hist-del" data-id="${s.id}">✕</button></div>`;
    });
    h += `</div>`;
    return h;
  }

  // ------------------------------------------------------------------ SETTINGS
  function settingsHTML() {
    const st = A.settings; let h = `<h1>Settings</h1><div class="sub">${CT.store.ok() ? 'Saved on this device' : 'Storage is blocked here. Export your data to keep it.'}</div>`;
    h += `<h2>Pathway</h2><div class="card"><div class="row"><div class="grow"><b>${PATHS[A.pathway || 'screen'].name}</b><div class="small">${PATHS[A.pathway || 'screen'].line}</div></div><button class="btn sm" data-act="change-path">Switch</button></div></div>`;
    h += `<h2>Instrument</h2><div class="card"><div class="field" style="margin-top:0"><label>Guitar</label>${seg('set', 'instrument', [['acoustic', 'Acoustic'], ['electric', 'Electric']], st.instrument)}</div><div class="small">Acoustic keeps every position at or below fret ${st.acousticLimit}. Electric goes up to fret ${st.electricLimit}. Positions that touch open strings are left out.</div>${range('electricLimit', 'Electric highest fret', 12, 22, 1)}</div>`;
    h += `<h2>Listening</h2><div class="card"><div class="field" style="margin-top:0"><label>How guitar answers are checked</label>${seg('set', 'input', [['mic', 'Mic listens'], ['self', 'I mark them']], st.input)}</div>${micReady() ? '' : `<div class="notice">${MIC_NOTE}</div>`}
      <button class="btn block" data-act="calibrate">Calibrate microphone</button><div class="small" style="margin-top:8px">${st.calibrated ? 'Calibrated. Use headphones for the backing track so the mic hears only your guitar.' : 'Run the calibration once, with the guitar plugged in or the phone near the guitar.'}</div>
      ${range('micOffsetMs', 'Timing offset', -150, 250, 5, RANGEFMT.micOffsetMs)}
      <div class="field"><label>Backing keys while the mic is on</label>${seg('set', 'keysWithMic', [['on', 'Full'], ['quiet', 'Quiet'], ['off', 'Muted']], st.keysWithMic)}</div>
      ${sw('strictOctave', 'Strict octave', 'Landings must fall within the position pitch range; sweeps must match octave')}</div>`;
    h += `<h2>Practice</h2><div class="card"><div class="field" style="margin-top:0"><label>Default chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>
      <div class="field"><label>Prompts per session</label>${seg('set', 'promptCount', COUNTS.map(c => [c, String(c)]), st.promptCount)}</div>
      <div class="field"><label>Key order</label>${seg('set', 'keyOrder', [['random', 'Random'], ['fifths', 'Circle of 5ths'], ['chromatic', 'Chromatic']], st.keyOrder)}</div>
      ${sw('showRoots', 'Show roots as anchors', 'Roots appear on the diagram while you hunt for 3rds and 5ths')}
      <div class="field"><label>Landing hints</label>${seg('set', 'hintLevel', [[0, 'Off'], [1, 'Early steps'], [2, 'Always']], st.hintLevel)}</div>
      ${sw('stayInPosition', 'Stay in position on chord changes', 'Off: the diagram follows each chord')}
      ${sw('countIn', 'Count-in bar before backing tracks')}${sw('metronomeCall', 'Metronome click during guitar prompts')}${sw('wakeLock', 'Keep the screen awake in sessions')}</div>`;
    h += `<h2>Mastery</h2><div class="card">${range('accPct', 'Accuracy needed', 70, 100, 1, RANGEFMT.accPct)}${range('speedMs', 'Response time per target', 1000, 4000, 100, RANGEFMT.speedMs)}
      <div class="field"><label>Clean sessions in a row</label>${seg('set', 'sessionsNeeded', [[1, '1'], [2, '2'], [3, '3']], st.sessionsNeeded)}</div>
      <div class="field"><label>Keys per session</label>${seg('set', 'minKeys', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], st.minKeys)}</div>
      <div class="small">Screen levels pass with one set at the accuracy above. Guitar steps need that many passing sessions in a row, covering at least that many keys, with each note played within the response time (plus half a second for the guitar). Landings must average within 170 ms of the beat.</div></div>`;
    h += `<h2>Landings</h2><div class="card"><div class="field" style="margin-top:0"><label>Where to land</label>${seg('set', 'timing', [['beat', 'On beat 1'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>
      <div class="small">Just before means playing the note on the swung "and" of beat 4, half a beat early, and letting it ring into the new chord.</div>
      <div class="field"><label>One-chord loop length</label>${seg('set', 'loopBars', [[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], st.loopBars)}</div>
      <div class="field"><label>Four-chord bars per chord</label>${seg('set', 'barsEach', [[1, '1 bar'], [2, '2 bars']], st.barsEach)}</div></div>`;
    h += `<h2>Backing track</h2><div class="card"><div class="field" style="margin-top:0"><label>Style</label><div class="chips">${Object.values(CT.STYLES).map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id)).join('')}</div><div class="small" style="margin-top:6px">${CT.STYLES[st.style].desc}</div></div>
      ${range('tempoAdj', 'Tempo adjust', -20, 30, 1, RANGEFMT.tempoAdj)}${range('swing', 'Swing', -1, 1, 0.05, RANGEFMT.swing)}
      ${['drums', 'bass', 'keys'].map(k => `<div class="field"><label>${k[0].toUpperCase() + k.slice(1)}</label><div class="row"><input class="grow" type="range" data-act="range" data-k="levels.${k}" min="0" max="1" step="0.05" value="${st.levels[k]}"><button class="chip${st.mute[k] ? '' : ' on'}" data-act="toggle" data-k="mute.${k}">${st.mute[k] ? 'Muted' : 'On'}</button></div></div>`).join('')}
      ${range('brightness', 'Rhodes brightness', 0, 1, 0.05, RANGEFMT.brightness)}${range('reverb', 'Reverb', 0, 1, 0.05, RANGEFMT.reverb)}
      <div class="field"><label>Chord richness</label>${seg('set', 'richness', [[0, 'Sevenths'], [1, 'Extended'], [2, 'Rich']], st.richness)}</div>
      <div class="field"><label>Variety</label>${seg('set', 'variety', [['auto', 'Auto'], [0, 'Fixed'], [1, 'Some'], [2, 'Lots']], st.variety)}</div>${sw('vinyl', 'Vinyl crackle in lo-fi')}
      <button class="btn block" data-act="demo-band">Hear the backing track</button></div>`;
    h += `<h2>Display</h2><div class="card"><div class="field" style="margin:0"><label>Fretboard orientation</label>${seg('set', 'board', [['auto', 'Auto'], ['vertical', 'Vertical'], ['horizontal', 'Horizontal']], st.board)}</div><div class="small" style="margin-top:6px">Auto follows the phone: vertical in portrait, horizontal in landscape.</div></div>`;
    h += `<h2>Data</h2><div class="card"><div class="row" style="flex-wrap:wrap"><button class="btn sm" data-act="export-json">Export JSON</button><button class="btn sm" data-act="export-csv">Export CSV</button><button class="btn sm" data-act="import">Import</button><button class="btn sm bad" data-act="wipe">Erase all</button></div><div class="small" style="margin-top:8px">${CT.log.all().length} attempts logged. The export can be pasted to Claude for a deeper read of your progress.</div></div>`;
    h += `<h2>Advanced</h2><div class="card">${sw('unlockAll', 'Unlock every step', 'Skips the mastery order')}<button class="btn block" data-act="open-mode" style="margin-top:6px">Open-position practice</button><div class="small" style="margin-top:6px">Only the five open shapes in their own keys, open strings included. Logged separately from the main program.</div></div>`;
    return h;
  }

  // ------------------------------------------------------------------ SHEETS
  function sheetHTML() {
    const sh = A.sheet; if (!sh) return '';
    const st = A.settings, prog = CT.progressStore.get();
    if (sh.type === 'step') {
      const s = CT.stepDef(sh.k), u = { name: unitName(sh.u) }, t = CT.stepStatus(prog, sh.u, sh.k, st), e = (prog[sh.u] && prog[sh.u][sh.k]) || { sessions: [] };
      const cnt = sh.count || st.promptCount;
      let h = `<div class="sheet"><h3>${esc(s.title)}</h3><div class="sub">${esc(u.name)}</div><div class="how" style="margin-top:8px">${esc(s.how)}</div><div class="hr"></div>`;
      if (s.track === 'screen') {
        h += `<div class="small">To pass: get ${st.accPct}% of your taps right over at least 10 prompts. Passing unlocks the next level. Any level can be retaken.</div>`;
        if (e.sessions.length) h += `<div style="margin-top:10px">${e.sessions.slice(-4).reverse().map(x => `<div class="row small" style="padding:3px 0"><span class="grow">${fmtDate(x.ts)}</span><span>${x.n} prompts</span><span style="min-width:48px;text-align:right">${pct(x.acc)}</span></div>`).join('')}</div>`;
        h += `<div class="field"><label>Prompts</label>${seg('step-count', 'c', COUNTS.map(c => [c, String(c)]), cnt)}</div>`;
        if (t.unlocked) h += `<button class="btn primary block" data-act="start-step" data-u="ALL" data-k="${sh.k}">${t.mastered ? 'Retake' : 'Start'}</button>`;
        else h += `<div class="notice">Locked until the level before it is passed.</div><button class="btn block" data-act="open-in-free" data-u="ALL" data-k="${sh.k}">Try it in Free practice</button>`;
        h += `<div class="sep"></div><button class="btn block ghost" data-act="close-sheet">Close</button></div>`; return h;
      }
      h += `<div class="small">To master: ${st.sessionsNeeded} session${st.sessionsNeeded > 1 ? 's' : ''} in a row at ${st.accPct}% or better, ${s.kind === 'land' ? 'landing within 170 ms of the beat on average' : 'playing each note within ' + ((st.speedMs + 500) / 1000).toFixed(1) + ' s'}, covering at least ${st.minKeys} keys.</div>`;
      if (e.sessions.length) h += `<div style="margin-top:10px">${e.sessions.slice(-4).reverse().map(x => `<div class="row small" style="padding:3px 0"><span class="grow">${fmtDate(x.ts)}</span><span>${pct(x.acc)}</span><span style="min-width:56px;text-align:right">${x.speed == null ? '' : (s.kind === 'land' ? Math.round(x.speed) + ' ms' : fmtMs(x.speed))}</span><span class="pill ${x.pass ? 'ok' : ''}">${x.pass ? 'passed' : 'not yet'}</span></div>`).join('')}</div>`;
      if (s.kind === 'land') { const tier = CT.tierOf(CT.progressStore.tiers(), sh.u, s.rung); h += `<div class="small" style="margin-top:8px">Tempo level ${tier + 1} of 5: ${CT.tempoFor(st.style, s.rung, tier, st.tempoAdj)} bpm in ${CT.STYLES[st.style].name}. It rises after each passing session.</div>`; }
      h += `<div class="field"><label>${s.kind === 'land' ? 'Landings' : 'Prompts'}</label>${seg('step-count', 'c', COUNTS.map(c => [c, String(c)]), cnt)}</div>`;
      if (t.unlocked) h += `<button class="btn primary block" data-act="start-step" data-u="${sh.u}" data-k="${sh.k}">${t.mastered ? 'Retake' : 'Practice'} this step</button>`;
      else h += `<div class="notice">Locked until the step before it is mastered.</div><button class="btn block" data-act="open-in-free" data-u="${sh.u}" data-k="${sh.k}">Try it in Free practice</button>`;
      h += `<div class="sep"></div><button class="btn block ghost" data-act="close-sheet">Close</button></div>`; return h;
    }
    if (sh.type === 'cal') {
      const c = A.cal;
      return `<div class="sheet"><h3>Calibrate microphone</h3><div class="sub">Four quick checks. Use headphones if you want the backing track in your ears.</div><div class="hr"></div>
        <div class="field"><label>1. Room noise</label><button class="btn block" data-act="cal-noise">Measure (stay quiet)</button><div class="small" id="cal1" style="margin-top:6px">${c.noise || ''}</div></div>
        <div class="field"><label>2. Play a note</label><button class="btn block" data-act="cal-note">Listen for 10 seconds</button><div class="det" style="margin-top:6px"><b id="calnote">–</b><span id="calcents"></span><div class="lvl"><i id="callvl"></i></div></div></div>
        <div class="field"><label>3. Backing bleed</label><button class="btn block" data-act="cal-bleed">Play backing and measure</button><div class="small" id="cal3" style="margin-top:6px">${c.bleed || ''}</div></div>
        <div class="field"><label>4. Timing, tap-along</label><button class="btn block" data-act="cal-timing">Play any note on each click (8 clicks)</button><div class="small" id="cal4" style="margin-top:6px">${c.timing || ''}</div></div>
        <button class="btn primary block" data-act="close-sheet">Done</button></div>`;
    }
    if (sh.type === 'text') return `<div class="sheet"><h3>${esc(sh.title)}</h3><div class="small">${esc(sh.sub || '')}</div><textarea id="txt" style="width:100%;height:220px;margin-top:10px;background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:10px;font:12px/1.4 ui-monospace,Menlo,monospace" ${sh.readonly ? 'readonly' : ''}>${esc(sh.text || '')}</textarea><div class="row" style="margin-top:10px">${sh.import ? '<button class="btn primary grow" data-act="do-import">Import</button>' : '<button class="btn primary grow" data-act="copy-txt">Copy</button><button class="btn grow" data-act="save-txt" data-name="' + esc(sh.filename || 'export.txt') + '">Save file</button>'}<button class="btn ghost" data-act="close-sheet">Close</button></div></div>`;
    if (sh.type === 'confirm') return `<div class="sheet"><h3>${esc(sh.title)}</h3><div class="sub">${esc(sh.sub || '')}</div><div class="sep"></div><button class="btn bad block" data-act="${sh.act}" data-id="${sh.id || ''}">${esc(sh.label)}</button><div class="sep"></div><button class="btn ghost block" data-act="close-sheet">Cancel</button></div>`;
    return '';
  }
  function showSheet(s) { A.sheet = s; renderSheet(); }
  function renderSheet() { const r = $('#sheetroot'); r.innerHTML = A.sheet ? `<div class="sheet-bg" data-act="bg">${sheetHTML()}</div>` : ''; }

  // ------------------------------------------------------------------ ROUTER
  function render() {
    if (A.session) { $('#sessroot').hidden = false; $('#app').classList.add('insess'); }
    else { $('#sessroot').hidden = true; $('#app').classList.remove('insess'); }
    if (A.result) { $('#view').innerHTML = resultHTML(); $('#tabs').hidden = true; return; }
    if (!A.pathway && !A.session) { $('#view').innerHTML = titleHTML(); $('#view').scrollTop = 0; $('#tabs').hidden = true; return; }
    $('#tabs').hidden = !!A.session;
    const body = A.tab === 'practice' ? homeHTML() : A.tab === 'free' ? freeHTML() : A.tab === 'log' ? logHTML() : settingsHTML();
    const sc = $('#view').scrollTop; $('#view').innerHTML = body; $('#view').scrollTop = sc;
    $('#tabs').innerHTML = TABS.map(t => `<button class="${A.tab === t[0] ? 'on' : ''}" data-act="tab" data-v="${t[0]}">${ICON[t[0]]}${t[1]}</button>`).join('');
  }

  // ------------------------------------------------------------------ SESSION UI
  function startSession(cfg, resumeSaved) {
    ensureAudio(); A.result = null;
    const env = { ctx: A.ctx, mic: A.mic, band: A.band, getSettings: () => A.settings, onChange: sessChange, onDone: sessDone };
    const s = resumeSaved ? CT.Session.restore(resumeSaved, env) : new CT.Session(cfg, env);
    A.session = s; A.lastSig = ''; A.landSig = ''; A.boardSig = '';
    wakeLock(true); render(); renderSession(s.view, s);
    if (resumeSaved) { s.emit(); return; }
    s.start().then(() => { A.mic.onLevel(rms => { const el = $('#lvl'); if (el) el.style.width = Math.min(100, rms * 900) + '%'; }); s.emit(); });
    if (!A.raf) A.raf = requestAnimationFrame(frame);
  }
  function sessDone(results, s) { A.result = { results, session: s }; wakeLock(false); A.session = null; render(); window.scrollTo(0, 0); $('#view').scrollTop = 0; }
  function sessChange(v, s) {
    if (A.session !== s) return;
    const sig = [v.status, v.segIdx, v.promptNo, v.phase, (v.found || []).length, (v.wrongCells || []).length, v.feedback && v.feedback.text, v.revealed, v.text, v.seqIdx, v.selfGrade, v.listening, v.notice, v.detected && v.detected.t, v.countdown, v.transition, v.ask, v.answered, v.intro].join('|');
    if (sig !== A.lastSig) { A.lastSig = sig; renderSession(v, s); }
    else { const t = $('#timer'); if (t) t.textContent = timerText(v, s); const b = $('#budget'); if (b) b.style.width = budgetPct(v, s) + '%'; }
  }
  function timerText(v, s) { const seg = s.cfg.segments[s.segIdx]; if (!seg) return ''; if (seg.count) { const n = s.segState[s.segIdx].n; return Math.min(n + 1, seg.count) + ' / ' + seg.count; } return mmss(v.msLeft != null ? v.msLeft : seg.sec * 1000); }
  function budgetPct(v, s) { const seg = s.cfg.segments[s.segIdx]; if (!seg) return 0; const ss = s.segState[s.segIdx]; if (seg.count) return Math.min(100, ss.n / seg.count * 100); const used = ss.usedMs; return Math.min(100, used / (seg.sec * 1000) * 100); }
  function helpText(v, s, spec) {
    const mic = s.inputMode === 'mic';
    if (v.kind === 'land') return mic ? 'Play the target so it sounds as the highlighted bar starts. The app listens for it.' : 'Play the target as the highlighted bar starts, then tap Landed it or Missed.';
    if (v.kind === 'task') return 'Tap each one on the diagram. Show me reveals them and counts as a miss.';
    if (v.kind === 'name') return 'Which chord tone is the note marked ?';
    if (v.kind === 'build') return 'Tap every root, 3rd and 5th in the shape.';
    if (v.kind === 'sweep') return mic ? 'Play them one at a time. Each dot below fills in when the mic hears it.' : 'Play them one at a time, then mark how it went.';
    if (v.kind === 'degree' && v.phase === 'tap') return spec.mode === 'both' ? 'Tap each one on the diagram. Then play one on the guitar.' : 'Tap each one on the diagram.';
    if (v.kind === 'degree') return mic ? 'Play it on your guitar inside the shape, as quickly as you can. The note name shows when the mic hears it.' : 'Play it inside the shape, then mark it honestly.';
    return '';
  }
  function degBtn(d, q) { return `<button class="btn a-${d}" data-act="answer" data-v="${d}">${CT.degLabel(d, q)}</button>`; }
  function boardHTML(v, s) {
    const st = A.settings, pl = v.pl; if (!pl) return '';
    const orient = boardOrient(st); let dots = [], interactive = false;
    const q = pl.q, kind = v.kind;
    if (kind === 'land' || kind === 'jam') return landBoard(s);
    const rootsOn = st.showRoots && kind !== 'build' && kind !== 'name' && kind !== 'task' && v.deg !== 'R';
    if (rootsOn) CT.tonesByDeg(pl, 'R').forEach(t => dots.push({ s: t.s, f: t.f, kind: 'root' }));
    if (kind === 'name') {
      const t = v.tone;
      if (t) dots.push(v.resolved ? { s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, q) } : { s: t.s, f: t.f, kind: 'target' });
    } else {
      const foundSet = new Set(v.found || []);
      (v.targets || []).forEach(t => {
        const key = t.s + ':' + t.f;
        if (foundSet.has(key) && v.phase !== 'result') dots.push({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, q) });
        else if (v.phase === 'result' && foundSet.has(key)) dots.push({ s: t.s, f: t.f, kind: v.feedback && v.feedback.ok ? 'found' : 'hint', deg: t.deg, label: CT.degLabel(t.deg, q) });
        else if (v.revealed && v.kind !== 'sweep') dots.push({ s: t.s, f: t.f, kind: 'hint', deg: t.deg, label: CT.degLabel(t.deg, q) });
      });
      if ((kind === 'degree' || kind === 'build' || kind === 'task') && v.phase === 'tap') interactive = true;
      (v.wrongCells || []).forEach(w => { if (Date.now() - 0 && performance.now() - w.t < 700) dots.push({ s: w.s, f: w.f, kind: 'wrong' }); });
    }
    return boardSVG({ pl, orient, dots, interactive });
  }
  function landBoard(s) {
    const snap = s.landSnapshot ? s.landSnapshot() : null;
    const st = A.settings, orient = boardOrient(st);
    const base = (snap && snap.loop && snap.loop.pl) || s.view.pl; if (!base) return '';
    let pl = base, dots = [];
    const next = snap && snap.nextTarget;
    if (next) {
      const ch = next.chord;
      if (!st.stayInPosition) { const mp = CT.movePlacement(s.seg.unitId, ch.root, ch.third === 3 ? 'minor' : 'major', { limit: CT.limitFor(st) }); if (mp) pl = mp; }
      const win = CT.chordTonesInWindow(ch.root, ch.third, Math.max(1, pl.lo), pl.hi);
      if (st.showRoots && next.deg !== 'R') win.filter(t => t.deg === 'R').forEach(t => dots.push({ s: t.s, f: t.f, kind: 'root' }));
      const spec = s.specOf(s.seg);
      const hint = st.hintLevel === 2 || (st.hintLevel === 1 && spec.plan !== 'live' && (s.cfg.gated ? (spec.rung === 1) : true));
      if (hint && !next.hidden) win.filter(t => t.deg === next.deg).forEach(t => dots.push({ s: t.s, f: t.f, kind: 'hint', deg: t.deg, label: CT.degLabel(t.deg, ch.third === 3 ? 'minor' : 'major') }));
    }
    return boardSVG({ pl, orient, dots, interactive: false });
  }
  function landPanel(s) {
    const snap = s.landSnapshot(); if (!snap || !snap.loop) return { html: '', sig: '' };
    const loop = snap.loop, cur = snap.cur, now = snap.now;
    let bars = '', bi = 0;
    const tgByBar = {}; (snap.targets || []).filter(t => t.loopIdx === loop.idx).forEach(t => { tgByBar[t.bar] = t; });
    loop.chords.forEach(c => {
      for (let k = 0; k < c.bars; k++, bi++) {
        const t = tgByBar[bi]; let tg = '';
        if (t) { const lab = (t.hidden ? '?' : CT.degLabel(t.deg, c.third === 3 ? 'minor' : 'major')); tg = `<div class="tg2" style="color:${t.hidden ? 'var(--dim)' : DEGCOL[t.deg]}">${lab}</div>`; }
        else tg = '<div class="tg2"></div>';
        const isCur = cur && !cur.countIn && cur.loopIdx === loop.idx && cur.barInLoop === bi;
        const res = t && t.ev && t.ev.result ? (t.ev.result.ok ? ' hit' : ' miss') : '';
        bars += `<div class="b${isCur ? ' cur' : ''}${snap.countIn ? ' cn' : ''}${res}"><div class="cn">${k === 0 ? esc(c.name) : '…'}</div>${tg}</div>`;
      }
    });
    const beat = snap.beat == null ? -1 : Math.floor(snap.beat);
    let beats = ''; for (let i = 0; i < 4; i++) beats += `<i class="${i === beat ? 'on' : ''}${i === 0 ? ' one' : ''}"></i>`;
    const nt = snap.nextTarget; let tgt = '';
    if (snap.jam) tgt = `<div class="target"><div class="big">Jam</div><div class="small">Free play. Nothing is scored.</div></div>`;
    else if (snap.countIn) tgt = `<div class="target"><div class="big">Count-in</div><div class="small">${snap.tempo} bpm</div></div>`;
    else if (nt) {
      const q = nt.chord.third === 3 ? 'minor' : 'major';
      tgt = nt.hidden ? `<div class="target"><div class="big" style="color:var(--dim)">Target coming…</div><div class="small">Called two beats before the chord</div></div>` : `<div class="target"><div class="big" style="color:${DEGCOL[nt.deg]}">${CT.degWord(nt.deg, q)} of ${esc(nt.chord.name)}</div><div class="small">${A.settings.timing === 'anticip' ? 'Land it on the "and" of 4' : A.settings.timing === 'either' ? 'On beat 1, or the "and" of 4' : 'Land it on beat 1'}</div></div>`;
    }
    const v = s.view; const fb = v.feedback && performance.now() - v.feedback.t < 2200 ? `<div class="fb ${v.feedback.ok ? 'ok' : 'bad'}">${v.feedback.ok ? '✓' : '✗'} ${esc(v.feedback.text)}</div>` : '<div class="fb"></div>';
    let ask = '';
    if (snap.ask) ask = `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Landed it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>`;
    const html = `<div class="chart">${tgt}<div class="bars">${bars}</div><div class="beats">${beats}</div>${fb}${ask}</div>`;
    const sig = [loop.idx, cur && cur.barInLoop, cur && cur.countIn, beat, nt && nt.deg, nt && nt.hidden, nt && nt.loopIdx + ':' + nt.bar, !!snap.ask, v.feedback && v.feedback.t, (snap.targets || []).map(t => (t.ev && t.ev.result ? 1 : 0) + (t.hidden ? 'h' : '')).join('')].join('|');
    return { html, sig, boardSig: [nt && nt.chord.root, nt && nt.deg, nt && nt.hidden, loop.idx].join('|') };
  }
  function renderSession(v, s) {
    const root = $('#sessroot'); if (!A.session) { root.innerHTML = ''; return; }
    const seg = s.cfg.segments[Math.max(0, s.segIdx)] || s.cfg.segments[0]; const spec = s.specOf(seg), land = v.kind === 'land' || v.kind === 'jam';
    const q = v.pl ? v.pl.q : 'major';
    const wide = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    let ctl = '';
    if (spec.kind === 'name') ctl = `<div class="fb ${v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : ''}">${v.feedback ? esc(v.feedback.text) : ''}</div><div class="ansrow">${['R', '3', '5'].map(d => degBtn(d, q)).join('')}</div>`;
    else if (spec.kind === 'sweep') {
      ctl = `<div class="seq">${(v.seq || []).map((n, i) => `<span class="${i < (v.seqIdx || 0) ? 'd' : ''}">${i < (v.seqIdx || 0) ? n : '·'}</span>`).join('')}</div>`;
      ctl += v.selfGrade ? `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Got it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>` : micRow(v) + showMe(v);
    } else if (land) ctl = '<div id="landpanel"></div>';
    else if (v.phase === 'play' || (spec.mode === 'play')) {
      ctl = `<div class="fb ${v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : ''}">${v.feedback ? esc(v.feedback.text) : ''}</div>` + (v.selfGrade ? `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Got it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>` : v.phase === 'tap' ? `<div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="reveal">Show me</button></div>` : micRow(v) + showMe(v));
    } else ctl = `<div class="fb ${v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : ''}">${v.feedback ? esc(v.feedback.text) : ''}</div><div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="reveal">Show me</button></div>`;
    const role = v.role === 'review' ? '<span class="pill warn">review</span> ' : v.role === 'jam' ? '<span class="pill">jam</span> ' : '';
    let ov = '';
    if (v.status === 'paused') ov = `<div class="ov"><div class="big-n">Paused</div>${v.notice ? `<div class="notice">${esc(v.notice)}</div>` : ''}<button class="btn primary" data-act="s-resume">Resume</button><button class="btn" data-act="s-finish">Finish now and score it</button><button class="btn" data-act="s-save">Save partial and leave</button><button class="btn bad ghost" data-act="s-discard">Discard session</button></div>`;
    else if (v.countdown) ov = `<div class="ov"><div class="num">${v.countdown}</div><div class="sub">Ready</div></div>`;
    else if (v.transition) ov = `<div class="ov"><div class="sub">Next</div><div class="big-n" style="font-size:26px">${esc(v.transition)}</div></div>`;
    root.innerHTML = `<div class="sess"><div class="shead"><button class="iconbtn" data-act="s-pause" aria-label="Pause"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button><div class="st">${role}${esc(seg.title || spec.title || '')}</div><div id="timer">${timerText(v, s)}</div></div><div class="budget"><i id="budget" style="width:${budgetPct(v, s)}%"></i></div>
      <div class="lcol"><div class="prompt">${v.notice && v.status !== 'paused' ? `<div class="notice">${esc(v.notice)}</div>` : ''}<div class="sub">${esc(v.sub || (v.pl ? v.pl.label + ' · ' + v.pl.shapeLabel : ''))}</div><div class="big">${esc(v.text || (land ? (v.kind === 'jam' ? 'Jam' : 'Land on the beat') : ''))}</div>${v.status !== 'paused' && !v.countdown ? `<div class="help">${esc(helpText(v, s, spec))}</div>` : ''}${v.task && v.task.order.length > 1 ? `<div class="phases">${v.task.labels.map((l, i) => `<span class="ph${i < v.task.idx ? ' d' : i === v.task.idx ? ' on' : ''}">${i < v.task.idx ? '✓ ' : ''}${l}</span>`).join('')}</div>` : ''}</div>${land && !wide ? '' : `<div class="ctl-slot">${ctl}</div>`}</div>
      <div class="rcol"><div class="boardwrap" id="boardbox">${boardHTML(v, s)}</div>${land && !wide ? `<div class="controls">${ctl}</div>` : ''}</div>${ov}</div>`;
    if (land) { A.landSig = ''; A.boardSig = ''; updateLand(); }
  }
  function showMe(v) { return v.resolved ? '' : `<div class="row" style="justify-content:center;margin-top:6px"><button class="btn sm ghost" data-act="reveal">Show me</button></div>`; }
  function micRow(v) {
    const d = v.detected; const age = d ? performance.now() - d.t : 9e9;
    return `<div class="det"><span>${A.session && A.session.inputMode === 'mic' ? 'Listening' : ''}</span><b>${d && age < 1800 ? CT.noteName(d.midi) : '·'}</b><span>${d && age < 1800 ? (d.cents > 0 ? '+' : '') + d.cents + '¢' : ''}</span><div class="lvl"><i id="lvl"></i></div></div>`;
  }
  function updateLand() {
    const s = A.session; if (!s || !s.land) return;
    const p = landPanel(s); if (!p.html) return;
    const el = $('#landpanel');
    if (el && p.sig !== A.landSig) { A.landSig = p.sig; el.innerHTML = p.html; const sub = $('.prompt .sub'), sn = s.landSnapshot(); if (sub && sn && sn.loop) sub.textContent = sn.loop.pl.label + ' \u00B7 ' + sn.loop.pl.shapeLabel; }
    const bb = $('#boardbox');
    if (bb && p.boardSig !== A.boardSig) { A.boardSig = p.boardSig; bb.innerHTML = landBoard(s); }
  }
  function frame() {
    A.raf = null;
    if (A.session) {
      if (A.session.land && A.session.status === 'running') updateLand();
      else if (A.session.view && A.session.view.wrongCells && A.session.view.wrongCells.length) { const bb = $('#boardbox'); if (bb && A.session.view.kind !== 'land') bb.innerHTML = boardHTML(A.session.view, A.session); }
      A.raf = requestAnimationFrame(frame);
    }
  }

  // ------------------------------------------------------------------ RESULT
  function resultHTML() {
    const R = A.result, st = A.settings, s = R.session;
    let h = `<h1>Session done</h1><div class="sub">${esc(s.cfg.title || '')}</div><div class="sep"></div>`;
    R.results.forEach(r => {
      if (r.jam) { h += `<div class="card"><b>${esc(r.title)}</b><div class="small">${Math.round(r.sec / 60 * 10) / 10} min of free play logged.</div></div>`; return; }
      const ev = r.ev;
      const chipc = !ev.valid ? '<span class="pill warn">too short to score</span>' : ev.pass ? '<span class="pill ok">passed</span>' : '<span class="pill">not yet</span>';
      let line = '';
      if (ev.valid) {
        line = `<div class="grid4" style="margin-top:8px"><div class="stat"><div class="l">${r.spec.kind === 'land' ? 'On target' : 'Accuracy'}</div><div class="big-n">${pct(ev.acc)}</div></div><div class="stat"><div class="l">${ev.speedKind === 'off' ? 'Timing' : 'Response'}</div><div class="big-n">${ev.speed == null ? '–' : ev.speedKind === 'off' ? Math.round(ev.speed) + ' ms' : fmtMs(ev.speed)}</div></div></div>`;
        if (!ev.pass) line += `<div class="small" style="margin-top:8px">${ev.note === 'accuracy' ? 'Accuracy needs to reach ' + st.accPct + '%.' : ev.note === 'speed' ? 'Aim for under ' + ((st.speedMs + 500) / 1000).toFixed(1) + ' s per note.' : ev.note === 'timing' ? 'Landings need to sit within 170 ms of the beat.' : ev.note === 'keys' ? 'Cover at least ' + st.minKeys + ' keys in one session (this one covered ' + ev.keys + ').' : ''}</div>`;
      } else line = `<div class="small" style="margin-top:6px">${ev.n} answered. A session needs at least ${r.spec.kind === 'land' ? 6 : r.spec.kind === 'task' ? 10 : 8} to be scored.</div>`;
      if (r.mastered) line += `<div class="notice" style="margin-top:8px;background:#0f3b30;color:var(--acc)">Step mastered</div>`;
      else if (r.recentPass != null && ev.valid) line += `<div class="small" style="margin-top:8px">${r.spec.kind === 'task' ? 'Pass the set to unlock the next level.' : 'Passing sessions in a row: ' + r.recentPass + ' of ' + (r.need || st.sessionsNeeded)}</div>`;
      if (r.tierUp != null) line += `<div class="small" style="margin-top:4px;color:var(--acc)">Tempo level up: next time at ${CT.tempoFor(st.style, r.spec.rung || CT.stepDef(r.stepKey).rung, r.tierUp, st.tempoAdj)} bpm.</div>`;
      h += `<div class="card"><div class="row"><div class="grow"><b>${esc(r.title)}</b><div class="small">${unitName(r.unitId)}${r.role === 'review' ? ' · review' : ''}</div></div>${chipc}</div>${line}</div>`;
    });
    h += `<button class="btn primary block" data-act="res-done">Done</button><div class="sep"></div><div class="row"><button class="btn grow" data-act="res-redo">Redo same setup</button><button class="btn grow" data-act="res-replay">Same prompts</button></div>`;
    if (s.cfg.kind === 'guided' && (s.cfg.segments[0].unitId === 'ALL' ? CT.screenFrontier(CT.progressStore.get()) : CT.frontier(CT.progressStore.get(), st))) h += `<div class="sep"></div><button class="btn block" data-act="res-next">Next session</button>`;
    return h;
  }

  // ------------------------------------------------------------------ calibration
  async function calNoise() {
    ensureAudio(); const el = () => $('#cal1');
    try { await A.mic.start(); el().textContent = 'Measuring…'; const floor = await A.mic.measureNoise(1600); A.settings.gate = Math.max(0.012, Math.min(0.09, floor * 4)); A.settings.calibrated = true; CT.saveSettings(A.settings); A.cal.noise = 'Noise floor ' + (floor * 1000).toFixed(1) + '. Note gate set to ' + (A.settings.gate * 1000).toFixed(0) + '.'; el().textContent = A.cal.noise; }
    catch (e) { el().textContent = 'Microphone not available: ' + e.message; }
  }
  async function calNote() {
    ensureAudio();
    try { await A.mic.start(); } catch (e) { $('#calnote').textContent = '!'; return; }
    const off = A.mic.onNote(n => { const a = $('#calnote'); if (a) { a.textContent = CT.noteName(n.midi); $('#calcents').textContent = (n.cents > 0 ? '+' : '') + n.cents + '¢'; } });
    const off2 = A.mic.onLevel(r => { const l = $('#callvl'); if (l) l.style.width = Math.min(100, r * 900) + '%'; });
    setTimeout(() => { off(); off2(); }, 10000);
  }
  async function calBleed() {
    ensureAudio(); const el = $('#cal3');
    try { await A.mic.start(); } catch (e) { el.textContent = 'Microphone not available'; return; }
    el.textContent = 'Playing… stay quiet.';
    const st = A.settings, band = A.band; band.open({ style: st.style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: st.vinyl, keysGain: st.keysWithMic === 'quiet' ? 0.4 : st.keysWithMic === 'off' ? 0 : 1, variety: 1 });
    const loop = CT.buildLoop({ rung: 1, quality: 'major', key: 2, richness: 1, variety: 1, loopBars: 2, sess: {} }), spb = 60 / CT.tempoFor(st.style, 1, 2, 0);
    let t = A.ctx.currentTime + 0.2; for (let b = 0; b < 2; b++) { band.scheduleBar({ t0: t, spb, chord: loop.chords[0], next: loop.chords[0], barIn: b, chordBarsLeft: 2 - b, swing: CT.STYLES[st.style].swing, sustain: b === 0, walking: true }); t += 4 * spb; }
    let mx = 0; const tStart = A.ctx.currentTime + 0.6; const off = A.mic.onLevel(r => { if (A.ctx.currentTime > tStart) mx = Math.max(mx, r); });
    setTimeout(() => { off(); band.close(); A.settings.bleedRms = mx; CT.saveSettings(A.settings); A.cal.bleed = mx > 0.03 ? 'The mic hears the backing clearly (' + (mx * 1000).toFixed(0) + '). Headphones are strongly advised.' : 'Little bleed detected (' + (mx * 1000).toFixed(0) + '). Good to go.'; if ($('#cal3')) $('#cal3').textContent = A.cal.bleed; }, 4200);
  }
  async function calTiming() {
    ensureAudio(); const el = $('#cal4');
    try { await A.mic.start(); } catch (e) { el.textContent = 'Microphone not available'; return; }
    const spb = 60 / 72, t0 = A.ctx.currentTime + 1.2, clicks = []; const notes = [];
    A.settings.micOffsetMs = 0;
    const off = A.mic.onNote(n => notes.push(n.t));
    for (let i = 0; i < 12; i++) { const t = t0 + i * spb; const o = A.ctx.createOscillator(), g = A.ctx.createGain(); o.frequency.value = i % 4 === 0 ? 1500 : 1000; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(A.ctx.destination); o.start(t); o.stop(t + 0.07); clicks.push(t); }
    el.textContent = 'Click, click… play a note on each one.';
    setTimeout(() => {
      off(); const diffs = [];
      notes.forEach(n => { let best = null; clicks.slice(4).forEach(c => { if (best == null || Math.abs(n - c) < Math.abs(n - best)) best = c; }); if (best != null && Math.abs(n - best) < spb * 0.45) diffs.push((n - best) * 1000); });
      if (diffs.length < 4) { el.textContent = 'Not enough notes heard. Try again, a little louder.'; return; }
      diffs.sort((a, b) => a - b); const med = diffs[Math.floor(diffs.length / 2)];
      A.settings.micOffsetMs = Math.round(Math.max(-150, Math.min(250, med))); CT.saveSettings(A.settings);
      A.cal.timing = 'You average ' + Math.round(med) + ' ms ' + (med >= 0 ? 'behind' : 'ahead of') + ' the click. Offset set to ' + A.settings.micOffsetMs + ' ms.'; el.textContent = A.cal.timing;
    }, (1.2 + 12 * spb + 0.8) * 1000);
  }
  function demoBand() {
    ensureAudio(); if (A.demo) { clearInterval(A.demo.timer); A.band.close(); A.demo = null; return; }
    const st = A.settings; A.band.open({ style: st.style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: st.vinyl, keysGain: 1, variety: 2 });
    const sess = {}, tempo = CT.tempoFor(st.style, 3, 2, st.tempoAdj), spb = 60 / tempo; let t = A.ctx.currentTime + 0.2, bar = 0, loop = null, bi = 0;
    const tick = () => {
      while (t < A.ctx.currentTime + 0.5) {
        if (!loop || bi >= loop.bars) { loop = CT.buildLoop({ rung: 3, quality: 'major', key: Math.floor(Math.random() * 12), richness: st.richness, variety: 2, sess }); bi = 0; loop.chords.forEach((c, i) => { c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0); }); }
        let ci = 0; loop.chords.forEach((c, i) => { if (bi >= c.startBar) ci = i; });
        const c = loop.chords[ci], nx = loop.chords[Math.min(ci + 1, loop.chords.length - 1)];
        A.band.scheduleBar({ t0: t, spb, chord: c, next: bi + 1 >= loop.bars ? loop.chords[0] : (loop.chords[ci + 1] && bi + 1 >= loop.chords[ci + 1].startBar ? loop.chords[ci + 1] : c), barIn: bi - c.startBar, chordBarsLeft: c.bars - (bi - c.startBar), swing: st.swing >= 0 ? st.swing : CT.STYLES[st.style].swing, sustain: c.land && bi === c.startBar, walking: Math.random() < 0.6, brush: Math.random() < 0.2 });
        t += 4 * spb; bi++;
      }
    };
    A.demo = { timer: setInterval(tick, 50) }; tick();
    setTimeout(() => { if (A.demo) demoBand(); }, 24000);
  }

  // ------------------------------------------------------------------ events
  function startScreen(count, key) {
    const prog = CT.progressStore.get(); const plan = CT.planScreen(prog, A.settings, count, key);
    const cfg = packetCfg(plan); cfg.input = 'self'; startSession(cfg);
  }
  function startGuitar(count, unitOverride) {
    const prog = CT.progressStore.get(), plan = CT.planGuitar(prog, A.settings, count, unitOverride);
    if (!plan) return;
    const cfg = packetCfg(plan); startSession(cfg);
  }
  function download(name, text, mime) {
    try { const b = new Blob([text], { type: mime || 'text/plain' }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); return true; } catch (e) { return false; }
  }
  function redoFrom(id, exact) {
    const m = CT.sessionsStore.all().find(x => x.id === id); if (!m) return;
    const cfg = JSON.parse(JSON.stringify(m.cfg)); delete cfg.id;
    cfg.segments.forEach(sg => { if (exact && sg.recorded && sg.recorded.length) sg.prompts = sg.recorded.slice(); else sg.prompts = undefined; delete sg.recorded; });
    if (exact) cfg.title = (cfg.title || '') + ' (replay)';
    cfg.input = A.settings.input === 'self' ? 'self' : cfg.input;
    A.tab = 'practice'; startSession(cfg);
  }
  function onClick(e) {
    const el = e.target.closest('[data-act]'); if (!el) {
      const hit = e.target.closest && e.target.closest('.hit'); return;
    }
    const act = el.dataset.act, d = el.dataset;
    if (act === 'bg') { if (e.target === el) { A.sheet = null; renderSheet(); } return; }
    switch (act) {
      case 'tab': A.tab = d.v; render(); break;
      case 'set': { const v = parseV(d.v); setS(d.k, v); if (d.k === 'quality' || d.k === 'input' || d.k === 'style') { render(); } else render(); break; }
      case 'pick-path': A.pathway = d.v; setS('pathway', d.v); A.tab = 'practice'; A.free.drill = null; render(); $('#view').scrollTop = 0; break;
      case 'change-path': A.pathway = null; A.sheet = null; renderSheet(); render(); break;
      case 'toggle': setS(d.k, !getS(d.k)); if (A.sheet) renderSheet(); render(); break;
      case 'unit': A.unitSel = d.u; render(); break;
      case 'open-step': showSheet({ type: 'step', u: d.u, k: d.k, count: A.settings.promptCount }); break;
      case 'close-sheet': A.sheet = null; renderSheet(); break;
      case 'start-guitar': startGuitar(A.settings.promptCount); break;
      case 'start-screen': startScreen(A.settings.promptCount); break;
      case 'step-count': A.sheet.count = +d.v; renderSheet(); break;
      case 'free-task': A.free.task = d.v; render(); break;
      case 'start-step': {
        const n = A.sheet && A.sheet.count || A.settings.promptCount;
        if (d.u === 'ALL') { A.sheet = null; renderSheet(); startScreen(n, d.k); break; }
        const s = CT.stepDef(d.k); A.sheet = null; renderSheet();
        const cfg = { kind: 'guided', title: CT.unitById(d.u).name + ' · ' + s.title, quality: A.settings.quality, style: A.settings.style, input: A.settings.input, gated: true, segments: [{ unitId: d.u, stepKey: d.k, sec: 36000, count: n, role: 'main', title: s.title }] };
        startSession(cfg); break;
      }
      case 'open-in-free': { A.sheet = null; renderSheet(); const s = CT.stepDef(d.k); A.free.unit = d.u; A.free.drill = s.kind === 'task' ? 'find' : s.kind === 'land' ? 'land' : s.kind === 'degree' ? (s.mode === 'screen' ? 'find' : s.mode === 'play' ? 'call' : 'both') : s.kind === 'name' ? 'name' : s.kind === 'build' ? 'build' : 'sweep'; if (s.degs) A.free.degs = s.degs.slice(); if (s.kind === 'task') { A.free.task = s.key; } if (s.kind === 'land') { A.free.rung = s.rung; A.free.plan = s.plan; A.free.deg = s.deg || '3'; } A.tab = 'free'; render(); break; }
      case 'resume-active': { const sv = CT.activeStore.get(); if (sv) { if (!A.pathway) { const sp = sv.cfg.segments[0].spec || CT.stepDef(sv.cfg.segments[0].stepKey) || {}; A.pathway = sp.mode === 'screen' ? 'screen' : 'guitar'; } startSession(null, sv); } break; }
      case 'drop-active': CT.activeStore.set(null); render(); break;
      case 'free-set': A.free[d.k] = parseV(d.v); render(); break;
      case 'free-count': A.free.count = +d.v; render(); break;
      case 'free-deg': { const i = A.free.degs.indexOf(d.v); if (i >= 0) { if (A.free.degs.length > 1) A.free.degs.splice(i, 1); } else A.free.degs.push(d.v); render(); break; }
      case 'free-start': startSession(freeCfg()); break;
      case 'log-days': A.logDays = d.v === 'all' ? 'all' : +d.v; render(); break;
      case 'hist-redo': redoFrom(d.id, false); break;
      case 'hist-replay': redoFrom(d.id, true); break;
      case 'hist-del': showSheet({ type: 'confirm', title: 'Delete this session?', sub: 'Its attempts leave the log and the summaries.', label: 'Delete', act: 'do-hist-del', id: d.id }); break;
      case 'do-hist-del': CT.sessionsStore.remove(d.id); A.sheet = null; renderSheet(); render(); break;
      case 'calibrate': A.cal = {}; showSheet({ type: 'cal' }); break;
      case 'cal-noise': calNoise(); break;
      case 'cal-note': calNote(); break;
      case 'cal-bleed': calBleed(); break;
      case 'cal-timing': calTiming(); break;
      case 'demo-band': demoBand(); break;
      case 'export-json': { const t = CT.exportAll(); if (!download('target-notes-export.json', t, 'application/json')) showSheet({ type: 'text', title: 'Export', sub: 'Copy this and keep it somewhere safe.', text: t, readonly: true, filename: 'target-notes-export.json' }); else showSheet({ type: 'text', title: 'Export', sub: 'Saved as a file. The text is here too, if you want to copy it.', text: t, readonly: true, filename: 'target-notes-export.json' }); break; }
      case 'export-csv': { const t = CT.exportCSV(); showSheet({ type: 'text', title: 'CSV export', sub: 'One row per attempt.', text: t, readonly: true, filename: 'target-notes-log.csv' }); break; }
      case 'import': showSheet({ type: 'text', title: 'Import', sub: 'Paste a Target Notes JSON export. It replaces what is here.', text: '', import: true }); break;
      case 'do-import': { try { CT.importAll($('#txt').value); A.settings = CT.settings(); A.sheet = null; renderSheet(); render(); } catch (err) { alert('Could not import: ' + err.message); } break; }
      case 'copy-txt': { const t = $('#txt'); t.select(); try { document.execCommand('copy'); } catch (er) { } if (navigator.clipboard) navigator.clipboard.writeText(t.value).catch(() => { }); break; }
      case 'save-txt': download(d.name, $('#txt').value); break;
      case 'wipe': showSheet({ type: 'confirm', title: 'Erase everything?', sub: 'Log, sessions, progress and tempo levels are removed. Settings stay.', label: 'Erase all data', act: 'do-wipe' }); break;
      case 'do-wipe': CT.wipe(); A.sheet = null; renderSheet(); render(); break;
      case 'open-mode': A.sheet = null; startOpenMode(); break;
      // session controls
      case 's-pause': A.session && A.session.pause(); break;
      case 's-resume': A.session && A.session.resume(); break;
      case 's-finish': if (A.session) { const s = A.session; s.status = 'running'; s.finish(); } break;
      case 's-save': if (A.session) { A.session.cancel(true); endSession(); } break;
      case 's-discard': if (A.session) { A.session.cancel(false); endSession(); } break;
      case 'answer': A.session && A.session.answer(d.v); break;
      case 'got': A.session && A.session.selfGrade(true); break;
      case 'miss': A.session && A.session.selfGrade(false); break;
      case 'reveal': A.session && A.session.reveal(); break;
      case 'res-done': A.result = null; render(); break;
      case 'res-redo': { const id = A.result.session.id; A.result = null; redoFrom(id, false); break; }
      case 'res-replay': { const id = A.result.session.id; A.result = null; redoFrom(id, true); break; }
      case 'res-next': { const sc = A.result.session.cfg.segments[0]; A.result = null; if (sc.unitId === 'ALL') startScreen(sc.count || A.settings.promptCount); else startGuitar(sc.count || A.settings.promptCount); break; }
    }
  }
  function endSession() { A.session = null; wakeLock(false); A.tab = 'practice'; render(); }
  function startOpenMode() {
    const unit = A.free.unit; const u = CT.unitById(unit);
    if (u.shapes.length !== 1) { alert('Open-position practice uses single shapes. Pick C, A, G, E or D in Free practice first.'); return; }
    const cfg = { kind: 'free', title: 'Open position · ' + u.name, quality: A.settings.quality === 'mix' ? 'major' : A.settings.quality, style: A.settings.style, input: A.settings.input, gated: false, open: true, segments: [{ unitId: unit, stepKey: null, spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] }, sec: 36000, count: A.settings.promptCount, role: 'main', title: 'Open shape · ' + u.name }] };
    startSession(cfg);
  }
  function onInput(e) {
    const el = e.target; if (el.dataset.act !== 'range') return;
    const v = parseFloat(el.value); setS(el.dataset.k, v);
    const f = fmtFor(el.dataset.k), lab = $('#rv-' + el.dataset.k.replace('.', '-')); if (lab) lab.textContent = f ? f(v) : v;
  }
  function onPointer(e) {
    const hit = e.target.closest && e.target.closest('.hit'); if (!hit || !A.session) return;
    e.preventDefault(); A.session.tap(+hit.dataset.s, +hit.dataset.f);
  }
  function init() {
    A.settings = CT.settings();
    document.addEventListener('click', onClick); document.addEventListener('input', onInput);
    document.addEventListener('pointerdown', onPointer, { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && A.session && A.session.status === 'running') A.session.pause(); });
    window.addEventListener('orientationchange', () => { setTimeout(() => { if (A.session) { A.lastSig = ''; A.session.emit(); } else render(); }, 200); });
    window.addEventListener('resize', () => { if (A.session) { A.lastSig = ''; A.landSig = ''; A.boardSig = ''; A.session.emit(); } });
    window.addEventListener('pagehide', () => CT.log.flush());
    render();
    try { if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { }
  }
  A.render = render; A.endSession = endSession; A.startSession = startSession; A.freeCfg = freeCfg; A.packetCfg = packetCfg; A.ensureAudio = ensureAudio; A.startScreen = startScreen; A.startGuitar = startGuitar;
  CT.app = A;
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})();

