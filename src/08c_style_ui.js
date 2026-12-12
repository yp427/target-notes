'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Backing band pop-up: tempo, feel, instruments, cymbals and comping for each style.
  // sh: { type: 'style', where: 'free' | 'settings' | 'session', style }
  const sv = (body, vb) => `<svg viewBox="${vb || '0 0 32 32'}" aria-hidden="true">${body}</svg>`;
  const IC = {
    half: sv('<ellipse cx="13" cy="23" rx="5" ry="3.6" transform="rotate(-20 13 23)"/><path d="M17.6 21.6V6"/>'),
    four: sv('<ellipse cx="13" cy="23" rx="5" ry="3.6" transform="rotate(-20 13 23)" class="f"/><path d="M17.6 21.6V6"/>'),
    double: sv('<ellipse cx="9" cy="24" rx="4" ry="3" transform="rotate(-20 9 24)" class="f"/><ellipse cx="22" cy="22" rx="4" ry="3" transform="rotate(-20 22 22)" class="f"/><path d="M12.7 23V8l13-2.5v15"/><path d="M12.7 12l13-2.5" stroke-width="3"/>'),
    drums: sv('<ellipse cx="16" cy="12" rx="10" ry="4"/><path d="M6 12v9c0 2.2 4.5 4 10 4s10-1.8 10-4v-9"/><path d="M9 4l5 6M23 4l-5 6"/>'),
    bass: sv('<path d="M7 12.5a2.2 2.2 0 1 1 1.2 2c.6-5 4.4-8 8.3-8 4.2 0 6.5 3 6.5 6.8 0 6.4-6.4 11-14.5 13.7"/><circle cx="8.6" cy="12.6" r="1.6" class="f"/><circle cx="27" cy="10" r="1.3" class="f"/><circle cx="27" cy="16" r="1.3" class="f"/>'),
    keys: sv('<rect x="3" y="7" width="26" height="18" rx="2"/><path d="M9.5 7v18M16 7v18M22.5 7v18"/><path d="M7.5 7v10M13.5 7v10M20 7v10M26 7v10" stroke-width="3"/>'),
    guitar: sv('<path d="M22 4l6 6-2 2-6-6z"/><path d="M21 9l-6.5 6.5"/><path d="M15 12.5c-1.6-1.7-4.6-1.9-6.4-.1-1 1-1.1 2.4-.7 3.4-1.7.1-3.4.8-4.4 2.2-1.9 2.8-.9 6.4 1.7 8.8 2.4 2.6 6 3.6 8.8 1.7 1.4-1 2.1-2.7 2.2-4.4 1 .4 2.4.3 3.4-.7 1.8-1.8 1.6-4.8-.1-6.4"/><circle cx="12.5" cy="19.5" r="1.8"/>'),
    off: sv('<circle cx="16" cy="16" r="10"/><path d="M9 23L23 9"/>'),
    ride: sv('<ellipse cx="16" cy="13" rx="12" ry="3.5"/><path d="M16 9.5v-2M16 16.5V28M11 28h10"/>'),
    brushes: sv('<path d="M16 29V17"/><path d="M16 17L8 4M16 17l-4-13.5M16 17V3.5M16 17l4-13.5M16 17l8-13"/>'),
    hat: sv('<ellipse cx="16" cy="9" rx="10" ry="2.6"/><ellipse cx="16" cy="13" rx="10" ry="2.6"/><path d="M16 6.4V4M16 15.6V28M11 28h10"/>'),
    hat24: sv('<ellipse cx="16" cy="8" rx="9" ry="2.4"/><ellipse cx="16" cy="11.5" rx="9" ry="2.4"/><path d="M16 14v4"/><text x="16" y="29" text-anchor="middle" font-size="10" font-weight="800" stroke="none" fill="currentColor">2 4</text>'),
    mix: sv('<ellipse cx="11" cy="10" rx="8" ry="2.6"/><path d="M11 12.6V28"/><path d="M22 28V18M22 18l-5-9M22 18l-1.5-10M22 18l1.5-10M22 18l5-9"/>'),
    shaker: sv('<rect x="11" y="4" width="10" height="20" rx="5" transform="rotate(20 16 14)"/><path d="M8 26l2-1M24 6l-1.6 1.2M6 20l2 .3M26 10l-1.8.6"/>'),
    play: sv('<path d="M10 7l15 9-15 9z" class="f"/>'),
    stop: sv('<rect x="9" y="9" width="14" height="14" rx="2" class="f"/>'),
    reset: sv('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
    close: sv('<path d="M8 8l16 16M24 8L8 24"/>'),
    gear: sv('<path d="M5 9h13M24 9h3M5 23h3M14 23h13"/><circle cx="21" cy="9" r="3"/><circle cx="11" cy="23" r="3"/><path d="M5 16h7M18 16h9"/><circle cx="15" cy="16" r="3"/>')
  };
  const FEELS = [['half', 'Half'], ['four', 'Four'], ['double', 'Double']];
  const COMPS = [['keys', 'Keys'], ['guitar', 'Guitar'], ['none', 'Off']];
  const CYM_ICON = { auto: 'mix', ride: 'ride', brushes: 'brushes', hat24: 'hat24', hat: 'hat', shaker: 'shaker', none: 'off' };
  const tile = (act, attrs, icon, label, on, cls) => `<button class="so-tile${on ? ' on' : ''}${cls || ''}" data-act="${act}" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${IC[icon]}<span>${label}</span></button>`;

  function html(sh, api) {
    const id = sh.style, S = CT.STYLES[id], o = CT.styleOpts(id), playing = api.demoOn();
    let h = `<div class="sheet so"><div class="so-head"><h3>${S.name}</h3><button class="iconbtn${playing ? ' on' : ''}" data-act="so-play" aria-label="${playing ? 'Stop preview' : 'Preview'}">${IC[playing ? 'stop' : 'play']}</button><button class="iconbtn" data-act="close-sheet" aria-label="Close">${IC.close}</button></div>`;
    if (sh.where !== 'session') h += `<div class="so-styles">${Object.values(CT.STYLES).map(s => `<button class="so-st${s.id === id ? ' on' : ''}" data-act="so-style" data-v="${s.id}">${s.name}${CT.styleOptsChanged(s.id) || CT.styleOpts(s.id).bpm != null ? '<i></i>' : ''}</button>`).join('')}</div>`;
    if (sh.where === 'free') {
      const def = api.defaultBpm(id), bpm = o.bpm || def, lo = Math.max(30, def - 100), hi = def + 100;
      h += `<div class="so-lab">Tempo</div><div class="so-tempo"><button class="iconbtn" data-act="so-bpm-step" data-v="-1" aria-label="Slower">−</button><input class="so-bpm" type="number" inputmode="numeric" data-act="so-bpm-box" min="30" max="320" value="${bpm}" aria-label="Tempo in bpm"><span class="small">bpm</span><button class="iconbtn" data-act="so-bpm-step" data-v="1" aria-label="Faster">+</button>
        <button class="so-reset${o.bpm != null && o.bpm !== def ? '' : ' hide'}" data-act="so-bpm-reset" aria-label="Back to ${def} bpm">${IC.reset}<span>${def}</span></button></div>
        <input type="range" data-act="so-bpm" min="${lo}" max="${hi}" step="1" value="${Math.min(hi, Math.max(lo, bpm))}">`;
    }
    h += `<div class="so-lab">Feel</div><div class="so-tiles c3">${FEELS.map(f => tile('so-set', `data-k="feel" data-v="${f[0]}"`, f[0], f[1], o.feel === f[0])).join('')}</div>`;
    h += `<div class="so-lab">Band</div><div class="so-tiles c3">${tile('so-tog', 'data-k="drums"', 'drums', 'Drums', o.drums, o.drums ? '' : ' x')}${tile('so-tog', 'data-k="bass"', 'bass', 'Bass', o.bass, o.bass ? '' : ' x')}<div></div></div>`;
    h += `<div class="so-lab">Comping</div><div class="so-tiles c3">${COMPS.map(c => tile('so-set', `data-k="comp" data-v="${c[0]}"`, c[0] === 'none' ? 'off' : c[0], c[1], o.comp === c[0])).join('')}</div>`;
    const cy = CT.CYMBALS[id];
    h += `<div class="so-lab">${id === 'jazz' ? 'Cymbals' : 'Time'}</div><div class="so-tiles c${cy.length}${o.drums ? '' : ' dim'}">${cy.map(c => tile('so-set', `data-k="cymbal" data-v="${c[0]}"`, CYM_ICON[c[0]], c[1], o.cymbal === c[0])).join('')}</div>`;
    h += `<button class="btn block ghost so-restore" data-act="so-restore" ${CT.styleOptsChanged(id) ? '' : 'disabled'}>${IC.reset}Restore ${S.name} defaults</button></div>`;
    return h;
  }

  // returns true when the click was handled
  function click(act, el, api) {
    const sh = api.sheet(); if (!sh || sh.type !== 'style') return false;
    const id = sh.style, d = el.dataset;
    if (act === 'so-style') { sh.style = d.v; api.setStyle(d.v); if (api.demoOn()) { api.demo(false); api.demo(true); } }
    else if (act === 'so-set') { CT.setStyleOpt(id, d.k, d.v); if (d.k === 'comp' && d.v === 'guitar' && api.warmGuitar) api.warmGuitar(); }
    else if (act === 'so-tog') CT.setStyleOpt(id, d.k, !CT.styleOpts(id)[d.k]);
    else if (act === 'so-restore') CT.resetStyleOpts(id);
    else if (act === 'so-bpm-reset') { CT.resetStyleTempo(id); api.tempoChanged(); }
    else if (act === 'so-bpm-step') return setBpm((CT.styleOpts(id).bpm || api.defaultBpm(id)) + Number(d.v), api, true);
    else if (act === 'so-play') api.demo(!api.demoOn());
    else return false;
    api.redraw(); return true;
  }
  function setBpm(v, api, redraw) {
    const sh = api.sheet(); if (!sh || !isFinite(v)) return true;
    const id = sh.style, def = api.defaultBpm(id);
    v = Math.round(Math.max(30, Math.min(320, v)));
    if (v === def) CT.resetStyleTempo(id); else CT.setStyleOpt(id, 'bpm', v);
    api.tempoChanged();
    if (redraw) api.redraw();
    else {
      const bx = document.querySelector('[data-act="so-bpm-box"]'), sl = document.querySelector('[data-act="so-bpm"]'), rs = document.querySelector('[data-act="so-bpm-reset"]');
      if (bx && document.activeElement !== bx) bx.value = v;
      if (sl && document.activeElement !== sl) sl.value = v;
      if (rs) rs.classList.toggle('hide', v === def);
    }
    return true;
  }
  function input(el, api) {
    if (el.dataset.act === 'so-bpm') return setBpm(parseFloat(el.value), api, false);
    return false;
  }
  function change(el, api) {
    if (el.dataset.act === 'so-bpm-box') return setBpm(parseFloat(el.value), api, true);
    return false;
  }
  // compact summary for the Free page: icons for the current setup, tap to open the pop-up
  function summary(id, bpm) {
    const o = CT.styleOpts(id);
    const parts = [IC[o.feel]];
    if (o.drums) parts.push(IC.drums); if (o.bass) parts.push(IC.bass); if (o.comp !== 'none') parts.push(IC[o.comp]);
    return `<button class="so-sum" data-act="style-opts">${bpm ? `<b>${bpm}</b><span class="small">bpm</span>` : ''}<span class="so-ics">${parts.join('')}</span><span class="so-gear">${IC.gear}</span></button>`;
  }

  CT.styleUI = { html, click, input, change, summary, IC };
})();
