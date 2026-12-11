'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const mod = (n, m) => ((n % m) + m) % m;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // approx N(0,1)

  // ---------------------------------------------------------------- swing
  // Where the swung eighth falls, as a fraction of the beat. Drummers swing
  // harder at slow tempos (about 2.6:1 at 100 bpm and below) and flatten
  // toward even eighths as tempo rises (about 1.9:1 at 200, 1.5:1 at 270).
  // sw (0..1) scales from straight eighths to that full ratio.
  function swingFrac(sw, spb) {
    const bpm = 60 / spb;
    const full = clamp(0.72 - (bpm - 100) * 0.0007, 0.6, 0.72);
    return 0.5 + clamp(sw, 0, 1) * (full - 0.5);
  }
  // seventh (or sixth) above the root for a quality
  const sevOf = q => (q.startsWith('maj') || q === 'mmaj7') ? 11 : ((q === '69' || q === 'm6') ? 9 : 10);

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

  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  let sharpKey = false; // set per loop from the key signature
  function chordName(root, q) { return (sharpKey ? SHARP_NAMES : FLAT_NAMES)[mod(root, 12)] + QUAL[q].sfx; }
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
    sharpKey = minor ? [7, 2, 9, 4, 11].indexOf(mod(key + 3, 12)) >= 0 : [7, 2, 9, 4, 11, 6].indexOf(mod(key, 12)) >= 0;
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
    jazz: { id: 'jazz', name: 'Jazz', base: 62, step: 7, swing: 1.0, lp: 2500, trem: 0.18, tremRate: 4.2, wobble: 0, wet: 0.4, room: 0.26, vinyl: false, desc: 'Swing ride, walking bass, Rhodes comping' },
    lofi: { id: 'lofi', name: 'Lo-fi', base: 62, step: 5, swing: 0.45, lp: 1600, trem: 0.1, tremRate: 3.1, wobble: 9, wet: 0.42, room: 0.24, vinyl: true, desc: 'Dusty, laid back, tape wobble' },
    rnb: { id: 'rnb', name: 'Dreamy R&B', base: 56, step: 4, swing: 0.2, lp: 2100, trem: 0.28, tremRate: 2.4, wobble: 5, wet: 0.52, room: 0.26, vinyl: false, desc: 'Slow, spacious, long Rhodes' },
    funk: { id: 'funk', name: 'Funk', base: 84, step: 5, swing: 0.1, lp: 3000, trem: 0.05, tremRate: 5, wobble: 0, wet: 0.24, room: 0.2, vinyl: false, desc: 'Tight 16ths, syncopated kick, stabs' }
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

  // ---------------------------------------------------------------- ride samples
  // Rendered once into buffers from measurements of a dark 22" medium ride (reference recording):
  // medium stroke is broad and flat from about 1.4 to 5.6 kHz with a low wash near 400 Hz, takes
  // about 15 ms to bloom, holds its body, and loses the top end above 9 kHz within about 0.15 s.
  // The bell is a few strong tones between 1.7 and 3.9 kHz that ring longer.
  function bp(sr, fc, q) {
    const w = 2 * Math.PI * fc / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
    return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  function bpRun(f, x) { const y = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; }
  function rideBuffer(ctx, kind, seed) {
    const sr = ctx.sampleRate, sec = kind === 'bell' ? 2.6 : 2.2, len = Math.floor(sr * sec), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let rs = (seed * 2654435761) >>> 0; const R = () => { rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; };
    const db = x => Math.pow(10, x / 20);
    const PT = kind === 'stick' ? Math.pow(2, 3 / 12) : 1;   // stick ride tuned 3 semitones above the reference
    const bands = kind === 'stick'
      ? [[432, 10, 0, 1.0], [640, 2.6, -12, 0.5], [1500, 0.9, -14, 0.55], [3200, 0.9, -10, 0.42], [6000, 1.0, -11, 0.22], [8500, 1.0, -16, 0.08], [12000, 0.8, -7, 0.035]]
      : kind === 'bell'
      ? [[450, 1.5, -20, 0.9], [1500, 1.0, -22, 0.7], [3000, 1.0, -12, 0.5], [6000, 1.0, -24, 0.2]]
      : [[440, 3.2, -3, 1.4], [1500, 0.9, -9, 0.95], [3200, 0.9, -6, 0.62], [6000, 1.0, -9, 0.27], [10500, 0.9, -11, 0.06]];
    const parts = kind === 'bell'
      ? [[1674, -12, 1.6], [1981, -8, 1.8], [2579, 0, 1.5], [3106, -1, 1.3], [3908, -7, 0.9], [5146, -14, 0.5]]
      : [[1949, -4, 1.0], [2099, -5, 0.9], [2299, -6, 0.9], [2627, -6, 0.8], [3085, -2, 0.75], [3295, -3, 0.7], [4247, 0, 0.55], [5313, -8, 0.4], [6541, -6, 0.3], [7101, -7, 0.25]];
    const partGain = kind === 'bell' ? 0.5 : (kind === 'stick' ? 0.1 : 0.07);
    const F = bands.map(b => Object.assign(bp(sr, Math.min(b[0] * PT, sr * 0.45) * (0.97 + 0.06 * R()), b[1]), { e: db(b[2]) * 3, k: Math.exp(-1 / (sr * b[3] * (0.9 + 0.2 * R()))) }));
    // partials as rotating phasors with per-sample decay, so the loop needs no sin/exp calls
    const P = parts.map(p => { const w = 2 * Math.PI * p[0] * PT * (0.99 + 0.02 * R()) / sr, ph = R() * 6.283, a = db(p[1]) * partGain;
      return { c: Math.cos(w), s: Math.sin(w), re: a * Math.cos(ph), im: a * Math.sin(ph), k: Math.exp(-1 / (sr * p[2] * (0.85 + 0.3 * R()))) }; });
    const ka = Math.exp(-1 / (sr * (kind === 'bell' ? 0.003 : (kind === 'stick' ? 0.007 : 0.006))));
    let pk = 0, att = 1;
    for (let i = 0; i < len; i++) {
      const n = R() * 2 - 1; let v = 0;
      for (let j = 0; j < F.length; j++) { const f = F[j]; v += bpRun(f, n) * f.e; f.e *= f.k; }
      for (let j = 0; j < P.length; j++) { const q = P[j], re = q.re * q.c - q.im * q.s; q.im = (q.re * q.s + q.im * q.c) * q.k; q.re = re * q.k; v += q.im; }
      v *= 1 - att; att *= ka; d[i] = v; const a = v < 0 ? -v : v; if (a > pk) pk = a;
    }
    if (kind === 'stick') {
      // a little definition on top of the wash: a quiet bell-tone ping and a short stick tick
      const ping = [[1981, 0.5], [2579, 1], [3106, 0.8], [3908, 0.35]].map(q => ({ w: 2 * Math.PI * q[0] * PT * (0.995 + 0.01 * R()) / sr, a: q[1], ph: R() * 6.283 }));
      const tick = bp(sr, 4300 * PT, 1.3), kp = Math.exp(-1 / (sr * 0.32)), kt = Math.exp(-1 / (sr * 0.005)), kr = Math.exp(-1 / (sr * 0.0012));
      const PING = pk * 0.18, TICK = pk * 1.3;
      let ep = 1, et = 1, er = 1;
      for (let i = 0; i < len && ep > 1e-4; i++) {
        let pv = 0; for (const q of ping) pv += Math.sin(q.ph + q.w * i) * q.a;
        const tv = bpRun(tick, R() * 2 - 1);
        d[i] += (1 - er) * (pv * PING * ep + tv * TICK * et); ep *= kp; et *= kt; er *= kr;
      }
      pk = 0; for (let i = 0; i < len; i++) { const a = d[i] < 0 ? -d[i] : d[i]; if (a > pk) pk = a; }
    }
    const fade = Math.floor(sr * 0.05);
    for (let i = 0; i < len; i++) { d[i] /= pk; if (i > len - fade) d[i] *= (len - i) / fade; }
    return buf;
  }

  // ---------------------------------------------------------------- band
  class Band {
    constructor(ctx) {
      this.ctx = ctx; this.noiseBuf = null; this.prevVoicing = null; this.out = null; this.cfg = null; this.form = 0;
      // build the ride samples off the critical path (about 60 ms on a laptop)
      if (typeof setTimeout !== 'undefined' && !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext)) setTimeout(() => { try { this.rideBufs(); } catch (e) { } }, 0);
    }
    makeNoise() {
      const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    makeIR(sec, decay, pre) {
      const c = this.ctx, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate), p0 = Math.floor((pre || 0) * c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = p0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
      return b;
    }
    // cfg: {style, levels:{drums,bass,keys}, mute:{...}, brightness, reverb, vinyl, keysGain (mic duck 0..1)}
    open(cfg) {
      // instruments are switched per style now (CT.styleOpts), so the old global mutes no longer apply
      cfg = Object.assign({}, cfg, { mute: { drums: false, bass: false, keys: false } });
      const c = this.ctx; this.cfg = cfg; const st = STYLES[cfg.style];
      if (!this.noiseBuf) this.noiseBuf = this.makeNoise();
      if (!this.ir) this.ir = this.makeIR(2.4, 2.8);
      const master = c.createGain(); master.gain.value = 0.5;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.03; comp.release.value = 0.25;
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
      // comping guitar: hollow-body archtop, neck pickup, tone rolled off (voiced from Yash's reference:
      // energy sits at 80 to 320 Hz, about -27 dB by 1 kHz, -35 dB by 3 kHz). Same level control (and mic
      // ducking) as the keys, no tremolo, and a generous reverb send so it sits back in the mix.
      const GT = { jazz: 2600, lofi: 2300, rnb: 2800, funk: 4200 }[cfg.style] || 2600;
      const ghp = c.createBiquadFilter(); ghp.type = 'highpass'; ghp.frequency.value = 60; ghp.Q.value = 0.5;
      const glp = c.createBiquadFilter(); glp.type = 'lowpass'; glp.frequency.value = GT * (0.75 + 0.4 * cfg.brightness); glp.Q.value = 0.5;
      const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 180; body.Q.value = 0.9; body.gain.value = 2;
      this.gtrIn = c.createGain(); this.gtrDry = keysLevel; this.gtrIn.connect(ghp); ghp.connect(body); body.connect(glp); glp.connect(keysLevel);
      const gs = c.createGain(); gs.gain.value = 1.3; glp.connect(gs); gs.connect(conv);
      const dr = c.createGain(); dr.gain.value = 0.12; this.drums.connect(dr); dr.connect(conv);
      this.roomIn = null;
      if (st.room) {
        // short, darkened room so the kit and bass sit in a space instead of dry in the speaker
        if (!this.roomIR) this.roomIR = this.makeIR(1.1, 3.6, 0.008);
        const room = c.createConvolver(); room.buffer = this.roomIR;
        const rlp = c.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 5200;
        const rhp = c.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 160;
        const rg = c.createGain(); rg.gain.value = st.room * (cfg.reverb / 0.35);
        const ds = c.createGain(); ds.gain.value = 1; this.drums.connect(ds); ds.connect(room);
        this.roomIn = c.createGain(); this.roomIn.gain.value = cfg.mute.drums ? 0 : cfg.levels.drums; this.roomIn.connect(room);
        const bs = c.createGain(); bs.gain.value = 0.35; this.bass.connect(bs); bs.connect(room);
        room.connect(rhp); rhp.connect(rlp); rlp.connect(rg); rg.connect(master);
      }
      if (st.wobble) {
        this.wob = c.createOscillator(); this.wob.frequency.value = 0.45; this.wobG = c.createGain(); this.wobG.gain.value = st.wobble;
        this.wob.connect(this.wobG); this.wob.start();
      } else this.wobG = null;
      this.master = master; this.lfo = lfo; this.nodes = [lfo, this.wob];
      this.prevVoicing = null; this.style = st;
      // jazz feel state lives for the whole tune: sticks or brushes, walking or two-feel, timing drift
      this.barNo = 0; this.brushes = null; this.walkFeel = null; this.sprinkled = false; this.bassPrev = null; this.bassPlanned = null;
      this.drifts = {}; this.lastCell = -1; this.pendingCrash = false;
      this.feelBar = 0; this.drumBar = 0; this.funkKicks = null; this.motif = null; this.motifLeft = 0; this.prevShell = null; this.gPlay = 0; this.gRest = 0; this.compCell = null; this.opts = this.readOpts();
      // render the guitar's notes ahead of time, a few per tick, so the first chords don't stall the scheduler
      if (this.opts.comp === 'guitar' && typeof setTimeout !== 'undefined' && !(typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext)) {
        let m = this.style.id === 'funk' ? 52 : 40; const top = m + 28; const warm = () => { if (m <= top) { this.gtrBuf(m++); setTimeout(warm, 20); } }; setTimeout(warm, 0);
      }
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
      f.type = 'highpass'; f.frequency.value = pedal ? 2800 : 4200; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = pedal ? 6500 : 8000;
      this.env(g, t, v * 0.28, 0.0015, d); n.connect(f); f.connect(lp); lp.connect(g); g.connect(this.drums);
    }
    rideBufs() {
      if (!this._ride || this._ride.sr !== this.ctx.sampleRate) {
        const c = this.ctx;
        this._ride = { sr: c.sampleRate, med: [1, 2, 3, 4].map(k => rideBuffer(c, 'med', k)), stick: [7, 8, 9, 10].map(k => rideBuffer(c, 'stick', k)) };
      }
      return this._ride;
    }
    ride(t, v, soft) {
      // soft = the darker, washier stroke chosen as the brush sound; otherwise the stick ride
      // matched to his reference medium stroke. Each hit picks one of a few rendered variations.
      const c = this.ctx, R = this.rideBufs(), set = soft ? R.med : R.stick;
      const s = c.createBufferSource(); s.buffer = set[Math.floor(Math.random() * set.length)];
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = soft ? 3800 + 4200 * v : 7000 + 9000 * v; lp.Q.value = 0.4;
      const g = c.createGain(); g.gain.value = v * (soft ? 0.044 : 0.04);
      s.connect(lp); lp.connect(g); g.connect(this.drums); s.start(t);
    }
    crash(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 1.6), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain();
      hp.type = 'highpass'; hp.frequency.value = 2400; lp.type = 'lowpass'; lp.frequency.value = 7000;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.24, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.drums);
    }
    jazzKick(t, v) {
      // small, higher-tuned jazz bass drum, felt more than heard when feathered
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.09);
      this.env(g, t, v, 0.006, 0.38); o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.45);
      const n = this.noiseSrc(t, 0.03), lp = c.createBiquadFilter(), ng = c.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 900; this.env(ng, t, v * 0.25, 0.001, 0.025); n.connect(lp); lp.connect(ng); ng.connect(this.drums);
    }
    brushSweep(t, dur, v) {
      // left-hand circle: a swell of filtered noise across the beat
      const c = this.ctx, n = this.noiseSrc(t, dur + 0.1), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(2800, t + dur * 0.6); f.frequency.linearRampToValueAtTime(2100, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.011, t + dur * 0.55); g.gain.linearRampToValueAtTime(v * 0.004, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      n.connect(f); f.connect(g); g.connect(this.drums);
      if (this.roomIn) { const s = c.createGain(); s.gain.value = 2.2; g.connect(s); s.connect(this.roomIn); }
    }
    brush(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.4), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 0.6; this.env(g, t, v * 0.026, 0.025, 0.16); n.connect(f); f.connect(g); g.connect(this.drums);
      if (this.roomIn) { const s = c.createGain(); s.gain.value = 2.2; g.connect(s); s.connect(this.roomIn); }
    }
    shaker(t, v) {
      const c = this.ctx, n = this.noiseSrc(t, 0.1), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 4800; f.Q.value = 0.9; this.env(g, t, v * 0.15, 0.014, 0.07); n.connect(f); f.connect(g); g.connect(this.drums);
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
      // round bass for every style; ring = how long the note takes to fade, bright = pluck amount
      const P = { jazz: { ring: 0.5, bright: 1 }, lofi: { ring: 0.9, bright: 0.6 }, rnb: { ring: 1.2, bright: 0.4 }, funk: { ring: 0.3, bright: 1.3 } }[style] || { ring: 0.6, bright: 1 };
      this.roundBass(t, midi, dur, v, P.ring, P.bright);
    }
    roundBass(t, midi, dur, v, ring, bright) {
      // mostly sine with a quieter octave partial so it reads on small speakers without pushing the low end into distortion
      const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.setValueAtTime(260 + 520 * v * bright, t); lp.frequency.setTargetAtTime(240, t + 0.005, 0.06);
      const end = t + Math.max(0.12, dur * 0.85), pk = v * 0.62;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.012);
      g.gain.setTargetAtTime(pk * 0.08, t + 0.02, ring * 0.45);
      g.gain.setTargetAtTime(0.0001, end, 0.03);
      const s = c.createOscillator(); s.type = 'sine'; s.frequency.value = f;
      const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = 0.22;
      const tr = c.createOscillator(), tg = c.createGain(); tr.type = 'triangle'; tr.frequency.value = f; tg.gain.value = 0.3;
      s.connect(g); o2.connect(g2); g2.connect(g); tr.connect(tg); tg.connect(lp); lp.connect(g); g.connect(this.bass);
      const stop = end + 0.25; [s, o2, tr].forEach(o => { o.start(t); o.stop(stop); });
    }
    rhodes(t, midi, dur, vel, att) {
      const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), car = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), vg = c.createGain();
      car.type = 'sine'; car.frequency.value = f; mo.type = 'sine'; mo.frequency.value = f;
      const br = this.cfg.brightness, idx = f * (0.6 + 1.1 * vel) * (0.4 + br);
      mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.12), t + 0.55);
      mo.connect(mg); mg.connect(car.frequency);
      const a = att || 0.009, end = t + Math.max(dur, 0.12);
      vg.gain.setValueAtTime(0.0001, t); vg.gain.linearRampToValueAtTime(vel * 0.2, t + a);
      vg.gain.exponentialRampToValueAtTime(vel * 0.11, t + a + 0.9);
      vg.gain.setValueAtTime(vel * 0.11 * Math.exp(-Math.max(0, end - t - a) * 0.8), end); vg.gain.setTargetAtTime(0.0001, end, 0.14);
      car.connect(vg); vg.connect(this.keysIn);
      if (this.wobG) { this.wobG.connect(car.detune); this.wobG.connect(mo.detune); }
      // tine bark
      const ti = c.createOscillator(), tg = c.createGain(); ti.type = 'sine'; ti.frequency.value = Math.min(f * 7, 9000);
      tg.gain.setValueAtTime(vel * 0.02, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); ti.connect(tg); tg.connect(this.keysIn);
      car.start(t); mo.start(t); ti.start(t); const stop = end + 0.9; car.stop(stop); mo.stop(stop); ti.stop(t + 0.12);
    }
    chordHit(t, chord, dur, vel, o) {
      o = o || {};
      if (this.opts && this.opts.comp === 'guitar') return this.strum(t, o.shell || this.shellVoicing(chord, dur), dur, vel, o);
      const notes = voicing(chord, this.prevVoicing, this.cfg.variety === 0 ? this.form : null);
      this.prevVoicing = notes;
      const roll = o.roll != null ? o.roll : 0.011;
      notes.forEach((m, i) => this.rhodes(t + i * roll + (Math.random() - 0.5) * 0.004, m, dur, vel * (0.88 + Math.random() * 0.24), o.att));
    }

    // ---- comping guitar. Shell voicings: root low on the 6th or 5th string with the 3rd and 7th above
    // (1-7-3 or 1-3-7), sometimes a 5th or 9th on top for longer chords, chosen for the smallest move.
    shellVoicing(chord, dur) {
      const R = chord.root, th = chord.third, sv = sevOf(chord.q), prev = this.prevShell;
      const forms = [[0, sv, th + 12], [0, th, sv]];
      const cands = [];
      for (let r = 40; r <= 51; r++) {
        if (mod(r - R, 12)) continue;
        forms.forEach((f, fi) => { if (fi === 1 && r < 45) return; cands.push(f.map(x => r + x)); });
      }
      let best = cands[0], bc = 1e9;
      cands.forEach(v => {
        let cost = Math.random() * 1.2 + Math.abs(v[0] - 44) * 0.3;
        if (prev) for (let i = 0; i < 3; i++) cost += Math.abs(v[i] - prev[i]) * (i ? 0.7 : 0.4);
        if (cost < bc) { bc = cost; best = v; }
      });
      this.prevShell = best;
      const v = best.slice();
      if (this.style.id === 'funk') for (let i = 0; i < v.length; i++) v[i] += 12;   // funk sits an octave up
      if (dur > 0.6 && chance(0.35)) {
        const top = v[2] + mod((R + (chance(0.5) ? chord.fifth : 14)) - v[2], 12);
        if (top - v[2] >= 2 && top <= 67) v.push(top);
      }
      return v;
    }
    strum(t, notes, dur, vel, o) {
      // fingers or a soft pick: the root first, the upper notes a breath later and a little softer
      const roll = clamp((o.roll != null ? o.roll : 0.009) * 1.2, 0.004, 0.016);
      this.pickScrape(Math.max(this.ctx.currentTime, t - 0.004), vel, roll * notes.length);
      notes.forEach((m, i) => this.guitarNote(t + i * roll + (Math.random() - 0.5) * 0.003, m, dur, vel * (i === 0 ? 0.62 : 0.8 + Math.random() * 0.2), o.att));
    }
    pickScrape(t, vel, span) {
      // the pick dragging across the wound strings: a short, falling band of noise ahead of the notes
      const c = this.ctx, n = this.noiseSrc(t, 0.08), f = c.createBiquadFilter(), g = c.createGain(), len = Math.max(0.025, span + 0.02);
      f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(4200 + 800 * Math.random(), t); f.frequency.exponentialRampToValueAtTime(2200, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.06, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.03);
      n.connect(f); f.connect(g); g.connect(this.gtrDry);
    }
    guitarNote(t, midi, dur, vel, att) {
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), end = t + Math.max(0.1, dur);
      src.buffer = this.gtrBuf(midi);
      // a rounded attack, a little quicker when played harder; held notes ring until the next chord
      const pk = vel * 0.7, a = att ? clamp(att, 0.012, 0.04) : 0.022 - 0.01 * clamp(vel, 0, 1);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a);
      g.gain.setTargetAtTime(0.0001, end, dur < 0.4 ? 0.035 : 0.09);
      src.connect(g); g.connect(this.gtrIn); src.start(t); src.stop(end + 0.6);
    }
    gtrBuf(midi) {
      // additive string: a strong fundamental, the 2nd about 7 dB down and the rest far below (measured
      // from the reference), each partial dying faster the higher it is, plus a soft finger thump
      this.gbufs = this.gbufs || {};
      if (this.gbufs[midi]) return this.gbufs[midi];
      const c = this.ctx, sr = c.sampleRate, f0 = 440 * Math.pow(2, (midi - 69) / 12), len = Math.floor(sr * 2.8);
      const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
      // partial levels: measured for the first ten; above that a slow roll-off with the body's 1.4 to 2.8 kHz lift
      const A = [0, -7, -22, -25, -30, -35, -39, -43, -46, -50], Bq = 0.00008, tau1 = 1.5 - (midi - 40) * 0.02;
      for (let h = 11; h <= 40; h++) A.push(-50 - (h - 10) * 0.6);
      const P = [];
      A.forEach((db0, i) => {
        const h = i + 1, fh = f0 * h * Math.sqrt(1 + Bq * h * h); if (fh > 4800) return;
        const db = db0 + (fh > 1400 && fh < 2800 ? 12 : fh >= 2800 ? 8 : 0);
        const w = 2 * Math.PI * fh / sr, ph = Math.random() * 6.283, a = Math.pow(10, db / 20);
        const tau = tau1 / (1 + 1.1 * i), k = Math.exp(-1 / (sr * tau));
        // the upper partials start brighter and settle within about 80 ms (the pluck)
        const b = i >= 2 ? a * 2.2 : 0, kb = Math.exp(-1 / (sr * 0.08));
        P.push({ c: Math.cos(w), s: Math.sin(w), re: Math.cos(ph), im: Math.sin(ph), a, k, b, kb });
      });
      let lpn = 0, th = 0.25;
      const kth = Math.exp(-1 / (sr * 0.012));
      for (let i = 0; i < len; i++) {
        let v = 0;
        for (let j = 0; j < P.length; j++) {
          const q = P[j], re = q.re * q.c - q.im * q.s; q.im = q.re * q.s + q.im * q.c; q.re = re;
          v += q.im * (q.a + q.b); q.a *= q.k; q.b *= q.kb;
        }
        lpn += ((Math.random() * 2 - 1) - lpn) * 0.04; v += lpn * th; th *= kth;
        d[i] = v;
      }
      let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i]));
      const fade = Math.floor(sr * 0.08);
      for (let i = 0; i < len; i++) d[i] = d[i] / pk * 0.5 * (i > len - fade ? (len - i) / fade : 1);
      return (this.gbufs[midi] = buf);
    }
    // ---- one bar of backing. info: {t0, spb, chord, next, barIn, last, swing, countIn}
    // The style's options (feel, instruments, cymbal, comping) are read every bar, so a change made
    // while the band plays is heard within about half a second.
    scheduleBar(info) {
      const st = this.style, T = b => info.t0 + b * info.spb;
      if (info.countIn) { this.barNo = 0; this.feelBar = 0; this.drumBar = 0; for (let b = 0; b < 4; b++) this.click(T(b), b === 0); return; }
      const o = this.opts = this.readOpts();
      if (st.id === 'jazz') this.jazzSetup(info);
      this.compCell = o.comp !== 'none' ? this.compPart(info) : null;
      if (o.drums) this.inFeel(info, o.feel, d => this.drumPart(d, o));
      if (o.bass) this.bassPart(info, o.feel);
      if (st.id === 'lofi' && this.cfg.vinyl) for (let i = 0; i < 4; i++) if (chance(0.5)) this.tick(T(rnd(0, 4)), rnd(0.05, 0.16));
      this.feelBar++; this.barNo++;
    }
    readOpts() {
      const o = CT.styleOpts ? CT.styleOpts(this.style.id) : null;
      return o || { feel: 'four', drums: true, bass: true, comp: 'keys', cymbal: null };
    }
    // Run a groove part in the chosen feel. four: as written. half: the pattern stretched over two
    // bars, so the backbeat lands on 3. double: the pattern twice per bar, as if at twice the tempo.
    inFeel(info, feel, fn) {
      const spb = info.spb;
      if (feel === 'double') { fn(Object.assign({}, info, { spb: spb / 2 })); fn(Object.assign({}, info, { spb: spb / 2, t0: info.t0 + 2 * spb, barIn: 1, half2: true })); }
      else if (feel === 'half') { if (this.feelBar % 2 === 0) fn(Object.assign({}, info, { spb: spb * 2 })); }
      else fn(info);
    }
    drumPart(d, o) {
      const id = this.style.id, cy = o.cymbal;
      if (id === 'jazz') this.jazzDrums(d, cy);
      else if (id === 'lofi') this.lofiDrums(d, cy);
      else if (id === 'rnb') this.rnbDrums(d, cy);
      else this.funkDrums(d, cy);
      this.drumBar++;
    }
    lofiDrums(d, cy) {
      const spb = d.spb, T = b => d.t0 + b * spb, off = swingFrac(d.swing, spb), lag = 0.018, human = () => (Math.random() - 0.5) * 0.012;
      this.kick(T(0) + human(), 0.7); if (chance(0.7)) this.kick(T(2 + off) + lag, 0.55); if (chance(0.3)) this.kick(T(3.75), 0.4);
      this.snare(T(1) + lag, 0.55); this.snare(T(3) + lag, 0.6); if (chance(0.3)) this.snare(T(3.75) + lag, 0.25, true);
      if (cy === 'hat') {
        for (let i = 0; i < 8; i++) { const b = Math.floor(i / 2) + (i % 2 ? off : 0); if (chance(0.88)) this.hat(T(b) + lag + human(), i % 2 ? 0.28 : 0.45, false, false); }
        if (d.barIn === 0 && chance(0.4)) this.hat(T(3.5) + lag, 0.5, true);
      } else if (cy === 'ride') {
        for (let b = 0; b < 4; b++) this.ride(T(b) + lag + human(), b % 2 ? 0.5 : 0.42);
        [1, 3].forEach(b => { if (chance(0.8)) this.ride(T(b + off) + lag + human(), 0.3); });
      }
    }
    rnbDrums(d, cy) {
      const spb = d.spb, T = b => d.t0 + b * spb, human = () => (Math.random() - 0.5) * 0.012;
      this.kick(T(0), 0.78); if (chance(0.5)) this.kick(T(2.75), 0.5);
      this.snap(T(2) + 0.012, 0.5); if (chance(0.3)) this.snap(T(1) + 0.012, 0.22);
      if (cy === 'shaker') { for (let i = 0; i < 8; i++) if (chance(0.7)) this.shaker(T(i / 2) + human(), i % 2 ? 0.3 : 0.5); }
      else if (cy === 'hat') { for (let i = 0; i < 8; i++) if (chance(0.85)) this.hat(T(i / 2) + 0.01 + human(), i % 2 ? 0.2 : 0.32, false, false); }
      else if (cy === 'ride') { for (let b = 0; b < 4; b++) this.ride(T(b) + 0.01 + human(), b % 2 ? 0.42 : 0.36); }
      if (chance(0.25)) this.rim(T(3.5), 0.4);
    }
    funkDrums(d, cy) {
      const spb = d.spb, T = b => d.t0 + b * spb, sw = d.swing, human = () => (Math.random() - 0.5) * 0.012;
      const s16 = n => T(n / 4 + ((n % 2) ? sw * 0.04 : 0));
      const kicks = this.funkKicks = pick([[0, 7, 10], [0, 3, 10], [0, 6, 10, 13], [0, 3, 7, 10]]);
      if (cy === 'hat') for (let n = 0; n < 16; n++) { const accent = n % 4 === 0 ? 0.55 : (n % 2 === 0 ? 0.4 : 0.22); if (chance(0.93)) this.hat(s16(n) + human(), accent, n === 14 && chance(0.35)); }
      else if (cy === 'ride') for (let n = 0; n < 16; n += 2) this.ride(s16(n) + human(), n % 4 === 0 ? 0.5 : 0.36);
      kicks.forEach(n => this.kick(s16(n), 0.85));
      this.snare(s16(4), 0.85); this.snare(s16(12), 0.9);
      [6, 9, 14, 15].forEach(n => { if (chance(0.3)) this.snare(s16(n), 0.22, true); });
    }

    // ---- comping, at the written bar length in every feel so the chords change in the right place
    compPart(info) {
      const id = this.style.id, spb = info.spb, off = swingFrac(info.swing, spb);
      if (id === 'jazz') {
        const O = 0.5 + (off - 0.5) * 0.85;   // comping swings a little lighter than the ride, and sits a touch behind
        return this.comp(info, [
          [{ b: 0, d: 0.9, v: 0.85 }, { b: 1 + O, d: 0.45, v: 1.0, roll: 0.004 }],                  // Charleston
          [{ b: O, d: 0.45, v: 1.05, roll: 0.004 }, { b: 2, d: 1.1, v: 0.85 }],                      // reverse Charleston
          [{ b: 1 + O, d: 1.5, v: 1.0 }, { b: 3 + O, d: 0.6, v: 1.05, next: true }],
          [{ b: 0, d: 3.4, v: 0.8 }],
          [{ b: 1, d: 0.35, v: 0.95, roll: 0.003 }, { b: 2 + O, d: 0.5, v: 1.0, roll: 0.004 }],
          [{ b: 0, d: 0.9, v: 0.85 }, { b: 2 + O, d: 0.5, v: 1.05 }, { b: 3 + O, d: 0.6, v: 1.0, next: true }],
          [{ b: 3 + O, d: 0.7, v: 1.05, next: true }],
          [{ b: O, d: 0.4, v: 1.0, roll: 0.004 }, { b: 1 + O, d: 0.4, v: 0.9, roll: 0.004 }, { b: 3, d: 0.8, v: 0.9 }]
        ].concat(this.opts && this.opts.comp === 'guitar' ? [
          [{ b: 0, d: 0.95, v: 0.9 }, { b: 1, d: 0.95, v: 1.0 }, { b: 2, d: 0.95, v: 0.88 }, { b: 3, d: 0.95, v: 1.0 }],   // four to the bar
          [{ b: 0, d: 1.9, v: 0.9 }, { b: 2, d: 0.95, v: 0.95 }, { b: 3, d: O, v: 0.9 }, { b: 3 + O, d: 0.6, v: 1.0, next: true }],
          [{ b: 0, d: 0.95, v: 0.9 }, { b: 1, d: O, v: 1.0 }, { b: 1 + O, d: 1.4, v: 0.95 }, { b: 3, d: 0.95, v: 0.9 }]
        ] : []), 0.014, 0.36, { roll: 0.009, jit: 0.008, drift: () => this.drift('keys', 0.003) });
      }
      if (id === 'lofi') return this.comp(info, [
        [{ b: 0, d: 2.6 }, { b: 2 + off, d: 1.4 }],
        [{ b: 0, d: 1.8 }, { b: 2, d: 1.8 }],
        [{ b: 0, d: 3.8 }],
        [{ b: off, d: 1.5 }, { b: 2 + off, d: 1.3 }, { b: 3 + off, d: 0.5, next: true }]
      ], 0.018, 0.34, { roll: 0.022 });
      if (id === 'rnb') return this.comp(info, [
        [{ b: 0, d: 3.9, att: 0.07 }],
        [{ b: 0, d: 2.2, att: 0.05 }, { b: 2.5, d: 1.5 }],
        [{ b: 0, d: 3.9, att: 0.09 }, { b: 3.5, d: 0.5, next: true }]
      ], 0.01, 0.33, { roll: 0.03 });
      const pats = [[0, 3, 6, 10], [3, 6, 11, 14], [0, 2, 7, 10, 12], [2, 5, 9, 13], [0, 7, 10]];
      return this.comp(info, pats.map(p => p.map(n => ({ b: n / 4, d: 0.2 }))), 0, 0.4, { roll: 0.008 });
    }

    // ---- bass. Jazz: walking or two-feel in four, two-feel in half time, walking eighths in double time.
    bassPart(info, feel) {
      const id = this.style.id, spb = info.spb;
      if (id === 'jazz') {
        const Tof = d => b => d.t0 + b * d.spb;
        if (feel === 'double') {
          const a = Object.assign({}, info, { spb: spb / 2, chordBarsLeft: 2 }), b = Object.assign({}, info, { spb: spb / 2, t0: info.t0 + 2 * spb, barIn: 1 });
          this.walkBass(a, Tof(a), swingFrac(info.swing, a.spb)); this.walkBass(b, Tof(b), swingFrac(info.swing, b.spb));
        } else {
          const off = swingFrac(info.swing, spb);
          if (feel === 'four' && this.walkNow) this.walkBass(info, Tof(info), off); else this.twoFeel(info, Tof(info), off);
        }
        return;
      }
      if (feel === 'half') return this.halfBass(info);
      this.inFeel(info, feel, d => this.styleBass(d));
    }
    styleBass(d) {
      const id = this.style.id, spb = d.spb, T = b => d.t0 + b * spb, ch = d.chord, rootM = 36 + mod(ch.root, 12), off = swingFrac(d.swing, spb);
      if (id === 'lofi') {
        const lag = 0.018;
        this.bassNote(T(0) + lag, rootM, spb * 1.9, 0.85, 'lofi');
        if (chance(0.55)) this.bassNote(T(2 + off) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 1.2, 0.7, 'lofi');
      } else if (id === 'rnb') {
        this.bassNote(T(0), rootM, spb * 2.9, 0.95, 'rnb'); if (chance(0.45)) this.bassNote(T(3), rootM + (chance(0.5) ? 12 : ch.fifth), spb * 0.9, 0.7, 'rnb');
      } else {
        const s16 = n => T(n / 4 + ((n % 2) ? d.swing * 0.04 : 0));
        const kicks = (this.opts.drums && this.opts.feel === 'four' && this.funkKicks) || pick([[0, 7, 10], [0, 3, 10], [0, 6, 10, 13], [0, 3, 7, 10]]);
        kicks.forEach((n, i) => this.bassNote(s16(n), (i === kicks.length - 1 && chance(0.4)) ? rootM + 12 : (chance(0.2) ? rootM + ch.fifth : rootM), spb * 0.22, 0.9, 'funk'));
        if (chance(0.5)) this.bassNote(s16(15), rootM + 10 > 50 ? rootM : rootM + 10, spb * 0.2, 0.6, 'funk');
      }
    }
    halfBass(info) {
      // one long root per bar with a pickup now and then, under the stretched groove
      const id = this.style.id, spb = info.spb, T = b => info.t0 + b * spb, ch = info.chord, rootM = 36 + mod(ch.root, 12), lag = id === 'lofi' ? 0.018 : 0;
      this.bassNote(T(0) + lag, rootM, spb * (id === 'funk' ? 1.2 : 2.8), 0.9, id);
      if (chance(0.5)) this.bassNote(T(3.5) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 0.45, 0.6, id);
    }
    comp(info, cells, lag, vel, o) {
      // landing / sustained bars get a held chord
      o = o || {};
      const spb = info.spb; let cell;
      const variety = this.cfg.variety;
      if (info.sustain) cell = [{ b: 0, d: Math.min(3.8, info.chordBarsLeft * 4 - 0.2) }];
      else if (variety === 0) cell = cells[(this.form) % cells.length];
      else if (this.opts && this.opts.comp === 'guitar') cell = this.guitarCell(cells);
      else {
        let i = Math.floor(Math.random() * cells.length);
        if (i === this.lastCell && cells.length > 1) i = (i + 1 + Math.floor(Math.random() * (cells.length - 1))) % cells.length;
        this.lastCell = i; cell = cells[i];
      }
      const jit = o.jit != null ? o.jit : 0.02;
      const gtr = this.opts && this.opts.comp === 'guitar';
      let hits = cell.map(h => Object.assign({}, h));
      if (gtr && !info.sustain) {
        // guitar: most chords ring into the next one (legato), a few are cut short
        hits.forEach((h, k) => {
          const gap = (k + 1 < hits.length ? hits[k + 1].b : 4.3) - h.b;
          if (chance(0.75)) h.d = Math.max(h.d, Math.min(2.6, gap * 0.94));
        });
        // diminished passing chord a half step under the next root, on beat 4 before a change
        const nx = info.next;
        if (this.style.id === 'jazz' && hits.length && nx && nx.root !== info.chord.root && (info.chordBarsLeft || 1) <= 1 && chance(0.3)) {
          hits = hits.filter(h => h.b < 3 && !h.next);
          if (hits.length) hits[hits.length - 1].d = Math.min(hits[hits.length - 1].d, 3 - hits[hits.length - 1].b - 0.05);
          hits.push({ b: 3, d: 0.95, v: 0.95, dim: mod(nx.root - 1, 12) });
        }
      }
      hits.forEach(h => {
        const ch = h.next ? (info.next || info.chord) : info.chord;
        const t = info.t0 + h.b * spb + lag + (o.drift ? o.drift() : 0) + (Math.random() - 0.5) * jit;
        let shell = null;
        if (h.dim != null) { const p0 = this.prevShell ? this.prevShell[0] : 44; let r = p0 - 6 + mod(h.dim - (p0 - 6), 12); if (r < 40) r += 12; if (r > 51) r -= 12; shell = [r, r + 9, r + 15]; this.prevShell = shell; }
        this.chordHit(Math.max(info.t0 - 0.2 * spb, t), ch, h.d * spb, vel * (h.v || 1) * (0.88 + Math.random() * 0.24), { roll: h.roll != null ? h.roll : o.roll, att: h.att, shell });
      });
      return cell;
    }
    // guitar comping states a rhythm and comes back to it: a motif holds for a 2 or 4 bar phrase,
    // with an occasional one-bar answer (another cell) before it returns, then a new motif
    // guitar phrasing: play a short phrase (1 to 3 bars), then lay out for a bar or two with at most a
    // single chord, so there is air between ideas. Busy cells are thinned to two or three hits.
    guitarCell(cells) {
      if (this.gRest > 0) {
        this.gRest--;
        if (!chance(0.3)) return [];
        const h = cells[this.motif || 0][0]; return [Object.assign({}, h, { v: (h.v || 1) * 0.85, next: false })];
      }
      if (!(this.gPlay > 0)) { this.gPlay = pick([1, 1, 2, 2, 3]); this.motifLeft = 0; }
      const cell = this.motifCell(cells);
      if (--this.gPlay <= 0) this.gRest = pick([1, 1, 1, 2]);
      if (cell.length <= 1) return cell;
      if (cell.length === 2) return chance(0.3) ? [cell[0]] : cell;
      const keep = [cell[0]].concat(cell.slice(1).filter(() => chance(0.5)));
      if (keep.length < 2) keep.push(cell[1 + Math.floor(Math.random() * (cell.length - 1))]);
      return keep.sort((a, b) => a.b - b.b).slice(0, chance(0.7) ? 2 : 3);
    }
    motifCell(cells) {
      const n = cells.length;
      if (this.motif == null || this.motif >= n || this.motifLeft <= 0) {
        let i = Math.floor(Math.random() * n); if (i === this.motif && n > 1) i = (i + 1) % n;
        this.motif = i; this.motifLeft = chance(0.6) ? 4 : 2;
      }
      this.motifLeft--;
      if (this.motifLeft < 3 && n > 1 && chance(0.22)) return cells[(this.motif + 1 + Math.floor(Math.random() * (n - 1))) % n];
      return cells[this.motif];
    }
    // slow random walk per player, so timing wanders like a person instead of jittering like noise
    drift(key, sd) {
      const x = clamp((this.drifts[key] || 0) * 0.8 + gauss() * sd, -0.012, 0.012);
      this.drifts[key] = x; return x;
    }

    // ---- jazz: per-bar decisions shared by the drummer and the bassist
    jazzSetup(info) {
      const bpm = 60 / info.spb, cy = this.opts.cymbal;
      if (this.brushes == null) this.brushes = chance(bpm < 76 ? 0.4 : 0.15);
      this.br = cy === 'brushes' ? true : (cy === 'ride' || cy === 'hat24') ? false : this.brushes;
      // one bass feel for the whole play, with an occasional single bar of the other (never two in a row)
      if (this.walkFeel == null) this.walkFeel = this.cfg.variety === 0 ? !!info.walking : chance(0.5);
      const sprinkle = this.barNo > 0 && !this.sprinkled && chance(this.cfg.variety === 0 ? 0.05 : 0.08);
      this.sprinkled = sprinkle;
      this.walkNow = sprinkle ? !this.walkFeel : this.walkFeel;
    }
    // ---- jazz drums, one bar of the (possibly stretched or doubled) groove
    jazzDrums(d, cy) {
      const spb = d.spb, T = b => d.t0 + b * spb;
      const off = swingFrac(d.swing, spb);
      const pos = this.drumBar % 4, phraseEnd = pos === 3;
      const dyn = 0.94 + 0.04 * pos;                     // lift toward the end of each 4-bar phrase
      const br = this.br, hat24 = cy === 'hat24';
      const rideT = b => T(b) + this.drift('ride', 0.0022) + gauss() * 0.0015;
      const vary = (v, sd) => clamp(v * dyn * (1 + gauss() * (sd || 0.07)), 0.02, 1);

      // crash after a fill
      if (this.pendingCrash) { this.pendingCrash = false; this.jazzKick(T(0), 0.45); }

      // ride (brushes use the soft wash stroke in the same pattern): ding, ding-a, ding, ding-a with 2 and 4
      // accented. Hat 2 & 4 leaves the ride out.
      if (!hat24) {
        const hit = (t, v) => this.ride(t, v, br);
        const rideV = [0.6, 0.8, 0.62, 0.82];
        for (let b = 0; b < 4; b++) hit(rideT(b), vary(rideV[b]));
        [1, 3].forEach(b => { if (!chance(0.08)) hit(rideT(b + off), vary(0.4, 0.12)); });
        [0, 2].forEach(b => { if (chance(0.12)) hit(rideT(b + off), vary(0.33, 0.12)); });
      }

      // hi-hat on 2 and 4 (a firmer chick when it carries the time alone), feathered bass drum on all four
      [1, 3].forEach(b => this.hat(T(b) + this.drift('hh', 0.0018), vary(hat24 ? 0.85 : 0.48, 0.08), false, true));
      for (let b = 0; b < 4; b++) this.jazzKick(T(b) + this.drift('kick', 0.002), vary(0.085, 0.15) + (b === 0 ? 0.015 : 0));

      // snare: quiet chatter on the swung eighths, sometimes answering the comping
      const snareT = b => T(b) + this.drift('sn', 0.0025) + gauss() * 0.002;
      const tap = (b, v) => this.snare(snareT(b), v, v < 0.3);
      for (let b = 0; b < 4; b++) {
        if (phraseEnd && b === 3) continue;
        if (chance(0.14)) tap(b + off, vary(0.13, 0.25));
        else if (chance(0.05)) tap(b + 1 / 3, vary(0.1, 0.25));
      }
      const cell = this.compCell;
      if (!d.sustain && cell && this.opts.feel === 'four' && chance(0.3)) {
        const O = 0.5 + (off - 0.5) * 0.85, offs = cell.filter(h => h.b % 1 > 0.1);
        if (offs.length) tap(pick(offs).b - O + off, vary(0.34, 0.12));
      }
      // phrase-end setup figures
      if (phraseEnd && chance(0.5)) {
        const f = Math.floor(Math.random() * 4);
        if (f === 0) { tap(3 + off, vary(0.42)); this.jazzKick(T(3 + off), vary(0.4)); }
        else if (f === 1) { tap(3, vary(0.18)); tap(3 + 1 / 3, vary(0.26)); tap(3 + 2 / 3, vary(0.36)); }
        else if (f === 2) { tap(2 + off, vary(0.3)); tap(3 + off, vary(0.42)); }
        else { this.jazzKick(T(1 + off), vary(0.35)); tap(3 + off, vary(0.38)); }
        this.pendingCrash = chance(0.45);
      }
    }
    bassAt(b, T) { return T(b) - 0.004 + this.drift('bass', 0.002) + gauss() * 0.0015; } // bassist sits slightly on top
    walkBass(info, T, off) {
      const spb = info.spb, ch = info.chord, nx = info.next || ch, R = ch.root;
      const LO = 31, HI = 53;
      const near = (pc, ref) => { let m = ref - 6 + mod(pc - (ref - 6), 12); while (m < LO) m += 12; while (m > HI) m -= 12; return m; };
      const prev = this.bassPrev == null ? 40 : this.bassPrev;
      const newChord = info.barIn === 0, nextNew = (info.chordBarsLeft || 1) <= 1;
      let n1 = this.bassPlanned;
      if (n1 == null || (newChord && mod(n1, 12) !== mod(R, 12))) n1 = near(R, prev);
      const th = R + ch.third, fi = R + ch.fifth, se = R + sevOf(ch.q), two = R + 2, six = R + 9;
      const shapes = [[th, fi], [two, th], [fi, se], [se, fi], [fi, th], [th, two], [se, six]];
      const s2 = pick(shapes);
      const n2 = near(s2[0], n1), n3 = near(s2[1], n2);
      const tgtPC = nextNew ? nx.root : pick([th, fi, R + 12]);
      const tgt = near(tgtPC, n3);
      const appr = [tgt - 1, tgt + 1, tgt + 1, tgt - 1, tgt + 7 > HI ? tgt - 5 : tgt + 7, tgt + 2].filter(m => m >= LO - 2 && m <= HI + 2 && m !== n3);
      const n4 = pick(appr);
      const line = [n1, n2, n3, n4];
      const rake = chance(0.15) ? (chance(0.5) ? 2 : 3) : -1;   // triplet pickup into beat 3 or 4
      line.forEach((m, i) => {
        const v = clamp((i === 0 ? 0.86 : 0.8) * (1 + gauss() * 0.06), 0.5, 1);
        const d = (rake === i + 1) ? 0.55 : (chance(0.15) ? 0.65 : 0.85);
        this.bassNote(this.bassAt(i, T), m, spb * d, v, 'jazz');
      });
      if (rake > 0) this.bassNote(this.bassAt(rake - 1 / 3, T), chance(0.5) ? line[rake] : line[rake - 1], spb * 0.28, 0.42, 'jazz');
      this.bassPrev = n4; this.bassPlanned = tgt;
    }
    twoFeel(info, T, off) {
      const spb = info.spb, ch = info.chord, nx = info.next || ch, R = ch.root;
      const LO = 31, HI = 53;
      const near = (pc, ref) => { let m = ref - 6 + mod(pc - (ref - 6), 12); while (m < LO) m += 12; while (m > HI) m -= 12; return m; };
      const prev = this.bassPrev == null ? 40 : this.bassPrev;
      const nextNew = (info.chordBarsLeft || 1) <= 1;
      const n1 = (info.barIn === 0 || this.bassPlanned == null) ? near(R, prev) : this.bassPlanned;
      const nextRoot = near(nx.root, n1);
      const n3 = nextNew && chance(0.5) ? pick([nextRoot - 1, nextRoot + 1, nextRoot + 7 > HI ? nextRoot - 5 : nextRoot + 7]) : near(R + ch.fifth, n1);
      const pick2 = chance(0.3), pick4 = chance(0.25);
      this.bassNote(this.bassAt(0, T), n1, spb * (pick2 ? 1 + off - 0.1 : 1.9), 0.88, 'jazz');
      if (pick2) this.bassNote(this.bassAt(1 + off, T), chance(0.5) ? n3 : n1, spb * (1 - off) * 0.9, 0.5, 'jazz');
      this.bassNote(this.bassAt(2, T), n3, spb * (pick4 ? 1 + off - 0.1 : 1.9), 0.82, 'jazz');
      if (pick4) this.bassNote(this.bassAt(3 + off, T), nextNew ? pick([nextRoot - 1, nextRoot + 1]) : n3, spb * (1 - off) * 0.9, 0.5, 'jazz');
      this.bassPrev = n3; this.bassPlanned = nextNew ? null : near(pick([R + ch.third, R + ch.fifth, R]), n3);
    }
  }

  Object.assign(CT, { swingFrac, QUAL, STYLES, RUNG_NAME, buildLoop, tempoFor, Band, voicing, chordName, RUNG_TEMPO_OFFSET });
  if (typeof module !== 'undefined') module.exports = CT;
})();
