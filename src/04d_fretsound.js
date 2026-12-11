'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Fret taps on the Screen diagram sound the pitch under the finger (standard tuning, string s, fret f).
  // Uses the archtop samples the band already loads (04c_guitar.js); a short synth pluck covers until they
  // arrive. Its own output goes straight to the speakers, so a backing track running at the same time is
  // untouched. One voice per string: a new tap on a string chokes that string over a few ms (no click), taps on
  // other strings ring together like a real chord.
  function FretSound(ctx) {
    this.ctx = ctx; this.voices = {}; this.out = null; this.last = null; this.count = 0;
  }
  FretSound.prototype.bus = function () {
    if (this.out) return this.out;
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.5; g.gain.value = 0.9;
    lp.connect(g); g.connect(c.destination); this.out = lp; return lp;
  };
  FretSound.prototype.choke = function (s, t) {
    const v = this.voices[s]; if (!v) return;
    try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.012); v.src.stop(t + 0.03); } catch (e) { }
    delete this.voices[s];
  };
  FretSound.prototype.play = function (s, f) {
    const c = this.ctx; if (!c) return null;
    if (c.state !== 'running') { try { c.resume(); } catch (e) { } }
    const midi = CT.OPEN[s] + f, t = c.currentTime + 0.003, out = this.bus();
    this.choke(s, t);
    const g = c.createGain(); let src, via;
    const S = CT.gtrSamples && CT.gtrSamples();
    if (S) {
      // middle velocity layer feel: a firm but rounded attack, natural decay, faded out before the slot ends
      const sl = CT.gtrSlot(midi, 0.8); src = c.createBufferSource(); src.buffer = S.buf; src.playbackRate.value = sl.rate;
      const len = Math.min(CT.GTR_SPRITE.slot - 0.05, 1.8 * sl.rate), end = t + len / sl.rate;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.25, t + 0.006);
      g.gain.setTargetAtTime(0.0001, end - 0.25, 0.06);
      src.connect(g); src.start(t, sl.start, len); src.stop(end + 0.05); via = 'sample';
    } else {
      // fallback pluck: a filtered sawtooth with a fast decay
      src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(Math.min(6000, src.frequency.value * 6), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, src.frequency.value * 1.5), t + 0.4);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.28);
      src.connect(lp); lp.connect(g); src.start(t); src.stop(t + 1.4); via = 'synth';
    }
    g.connect(out);
    const v = { g, src }; this.voices[s] = v;
    src.onended = () => { if (this.voices[s] === v) delete this.voices[s]; };
    this.count++; this.last = { s, f, midi, via };
    return this.last;
  };
  Object.assign(CT, { FretSound });
  if (typeof module !== 'undefined') module.exports = CT;
})();
