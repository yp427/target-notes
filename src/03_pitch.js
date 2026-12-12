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
      if (mt < 0 || m > 0.35) return null;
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
        if (rms < this.gate * 0.4 && p.frames > 3) { this.pend = null; return; }
        if (p.frames >= 2) {
          const r = yin(buf, this.sr);
          if (r && r.clarity > 0.72) p.est.push(r.midi);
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
  const SENS = { low: 1.6, normal: 1, high: 0.55, max: 0.3 };
  // level meter position on a -60..0 dBFS scale, so a quiet phone mic still moves it
  // minimum gate while the backing plays: above speaker bleed, never so high that a measured guitar note is ignored
  function bleedGate(st) {
    if (!st.bleedRms) return 0;
    const g = st.bleedRms * 1.8;
    return Math.min(g, st.playRms ? st.playRms * 0.35 : 0.03);
  }
  function levelPct(rms) { if (!(rms > 0)) return 0; return Math.max(0, Math.min(100, (20 * Math.log10(rms) + 60) / 60 * 100)); }
  class MicInput {
    constructor(ctx, getSettings) {
      this.ctx = ctx; this.getSettings = getSettings; this.stream = null; this.src = null; this.an = null;
      this.timer = null; this.listeners = []; this.levelListeners = []; this.running = false; this.minGate = 0;
      this.buf = null; this.baseline = 0;
    }
    async start() {
      if (this.running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Microphone is not available in this browser');
      if (CT.audioSession) CT.audioSession('play-and-record');
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
      });
      this.src = this.ctx.createMediaStreamSource(this.stream);
      this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0;
      this.src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize);
      const st = this.getSettings();
      this.tracker = new Tracker({
        sampleRate: this.ctx.sampleRate, gate: this.effGate(),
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
    // gate actually used: calibrated gate scaled by the sensitivity setting, raised only for backing bleed
    effGate() { const st = this.getSettings(); return Math.max(st.gate * (SENS[st.micSens] || 1), this.minGate); }
    refreshGate() { if (this.tracker) this.tracker.setGate(this.effGate()); }
    setMinGate(g) { this.minGate = g; this.refreshGate(); }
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
      if (CT.audioSession) CT.audioSession('playback');
    }
    // Measure noise floor for ~1.2 s; returns rms
    measureNoise(ms) {
      return new Promise(res => {
        const vals = [];
        const off = this.onLevel(r => vals.push(r));
        // median, so a single bump or breath during the quiet window does not push the gate up
        setTimeout(() => { off(); vals.sort((a, b) => a - b); res(vals.length ? vals[Math.floor(vals.length * 0.5)] : 0); }, ms || 1200);
      });
    }
  }

  Object.assign(CT, { yin, Tracker, MicInput, levelPct, bleedGate, MIC_SENS: SENS });
  if (typeof module !== 'undefined') module.exports = CT;
})();
