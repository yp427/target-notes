'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Per-style backing options. Each style has its own defaults; the user's changes are stored
  // per style, so restoring one style leaves the others alone. Tempo is stored and restored separately.
  const CYMBALS = {
    jazz: [['auto', 'Mix'], ['ride', 'Ride'], ['brushes', 'Brushes'], ['hat24', 'Hat 2 & 4']],
    lofi: [['hat', 'Hi-hat'], ['ride', 'Ride'], ['none', 'None']],
    rnb: [['shaker', 'Shaker'], ['hat', 'Hi-hat'], ['ride', 'Ride'], ['none', 'None']],
    funk: [['hat', 'Hi-hat'], ['ride', 'Ride'], ['none', 'None']]
  };
  const BASE = { feel: 'four', drums: true, bass: true, comp: 'keys' };
  const STYLE_DEFAULTS = {
    jazz: Object.assign({}, BASE, { cymbal: 'auto' }),
    lofi: Object.assign({}, BASE, { cymbal: 'hat' }),
    rnb: Object.assign({}, BASE, { cymbal: 'shaker' }),
    funk: Object.assign({}, BASE, { cymbal: 'hat' })
  };
  const KEYS = ['feel', 'drums', 'bass', 'comp', 'cymbal'];
  let cache = null;
  function all() {
    if (!cache) {
      cache = CT.store.get('styleOpts', null);
      if (!cache) {
        cache = {};
        // carry over the old global instrument mutes, once, into every style
        const s = CT.store.get('settings', {}), m = s.mute || {};
        if (m.drums || m.bass || m.keys) for (const id in STYLE_DEFAULTS) cache[id] = { drums: !m.drums, bass: !m.bass, comp: m.keys ? 'none' : 'keys' };
        CT.store.set('styleOpts', cache);
      }
    }
    return cache;
  }
  function styleOpts(id) {
    const o = Object.assign({}, STYLE_DEFAULTS[id] || BASE, (all()[id]) || {});
    if (!CYMBALS[id] || !CYMBALS[id].some(c => c[0] === o.cymbal)) o.cymbal = (STYLE_DEFAULTS[id] || {}).cymbal;
    if (o.bpm == null) o.bpm = null;
    return o;
  }
  function setStyleOpt(id, key, val) {
    const a = all(); a[id] = a[id] || {};
    if (key !== 'bpm' && STYLE_DEFAULTS[id] && STYLE_DEFAULTS[id][key] === val) delete a[id][key];
    else a[id][key] = val;
    CT.store.set('styleOpts', a);
  }
  function resetStyleOpts(id) {
    const a = all(), bpm = a[id] && a[id].bpm;
    a[id] = bpm != null ? { bpm } : {};
    CT.store.set('styleOpts', a);
  }
  function resetStyleTempo(id) { const a = all(); if (a[id]) delete a[id].bpm; CT.store.set('styleOpts', a); }
  function styleOptsChanged(id) { const o = (all()[id]) || {}; return KEYS.some(k => k in o); }
  function setAllStyleOpts(v) { cache = v && typeof v === 'object' ? v : {}; CT.store.set('styleOpts', cache); }

  Object.assign(CT, { CYMBALS, STYLE_DEFAULTS, styleOpts, setStyleOpt, resetStyleOpts, resetStyleTempo, styleOptsChanged, allStyleOpts: () => all(), setAllStyleOpts });
  if (typeof module !== 'undefined') module.exports = CT;
})();
