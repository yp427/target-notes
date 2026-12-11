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
