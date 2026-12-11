'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Comping guitar samples: a small subset of Karoryfer Shinyguitar (CC0), an archtop recorded from its
  // magnetic pickup. Built by tools/make_guitar_sprite.py into one MP3 (guitar.mp3, about 1.8 MB), fetched
  // in the background when the app starts. Layout: a click at 0.25 s marks time zero (decoders pad the
  // start by different amounts), then 2.2 s slots: for each pitch, the two softest velocity layers, two
  // round robins each; then eight release noises; then four muted strums.
  const SPRITE = {
    url: 'guitar.mp3', slot: 2.2, marker: 0.25,
    pitches: [40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78], vels: 2, rrs: 2,
    releases: [45, 45, 54, 54, 63, 63, 72, 72], mutes: 4
  };
  let loading = null;
  const state = { buf: null, off: 0 };
  function loadGuitar(ctx) {
    if (state.buf) return Promise.resolve(state);
    if (loading) return loading;
    // decoding needs a context; before the first tap there is no live one, so use a tiny offline one
    // (an AudioBuffer plays in any context, resampled if the rates differ)
    if (!ctx && typeof window !== 'undefined') { const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (OAC) ctx = new OAC(1, 1, 44100); }
    if (typeof fetch === 'undefined' || !ctx) return Promise.reject(new Error('no fetch'));
    loading = fetch(SPRITE.url).then(r => { if (!r.ok) throw new Error('guitar samples ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }))
      .then(buf => {
        // find the marker click to learn where the decoder put time zero
        const d = buf.getChannelData(0), sr = buf.sampleRate, lim = Math.min(d.length, Math.floor(sr * 0.8));
        let at = -1; for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > 0.3) { at = i; break; }
        state.off = at >= 0 ? at / sr - SPRITE.marker : 0;
        state.buf = buf; return state;
      })
      .catch(e => { loading = null; throw e; });
    return loading;
  }
  // which slot plays a note: nearest sampled pitch (repitched by at most 1.5 semitones), a velocity layer,
  // and a round robin that differs from the last one used on that pitch
  const lastRR = {};
  function gtrSlot(midi, vel) {
    const P = SPRITE.pitches; let pi = 0;
    for (let i = 1; i < P.length; i++) if (Math.abs(P[i] - midi) < Math.abs(P[pi] - midi)) pi = i;
    const v = vel < 0.5 ? 0 : 1;
    let rr = Math.floor(Math.random() * SPRITE.rrs);
    const key = pi * 2 + v; if (lastRR[key] === rr) rr = (rr + 1) % SPRITE.rrs; lastRR[key] = rr;
    const idx = 1 + (pi * SPRITE.vels + v) * SPRITE.rrs + rr;
    return { start: state.off + idx * SPRITE.slot, rate: Math.pow(2, (midi - P[pi]) / 12) };
  }
  function relSlot(midi) {
    const R = SPRITE.releases, base = 1 + SPRITE.pitches.length * SPRITE.vels * SPRITE.rrs;
    let best = 0; for (let i = 0; i < R.length; i += 2) if (Math.abs(R[i] - midi) < Math.abs(R[best] - midi)) best = i;
    const idx = base + best + (Math.random() < 0.5 ? 0 : 1);
    return { start: state.off + idx * SPRITE.slot, rate: 1 };
  }
  function muteSlot() {
    const base = 1 + SPRITE.pitches.length * SPRITE.vels * SPRITE.rrs + SPRITE.releases.length;
    return { start: state.off + (base + Math.floor(Math.random() * SPRITE.mutes)) * SPRITE.slot, rate: 1 };
  }
  Object.assign(CT, { GTR_SPRITE: SPRITE, loadGuitar, gtrSamples: () => state.buf ? state : null, gtrSlot, gtrRelSlot: relSlot, gtrMuteSlot: muteSlot });
  if (typeof module !== 'undefined') module.exports = CT;
})();
