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
    free: '<svg viewBox="0 0 24 24"><path d="M12.00 11.40 L12.14 11.31 L12.32 11.27 L12.52 11.26 L12.73 11.32 L12.94 11.43 L13.13 11.59 L13.29 11.82 L13.40 12.09 L13.45 12.40 L13.43 12.73 L13.33 13.06 L13.15 13.39 L12.89 13.68 L12.56 13.92 L12.16 14.09 L11.72 14.18 L11.25 14.18 L10.78 14.07 L10.32 13.85 L9.90 13.53 L9.54 13.11 L9.27 12.61 L9.10 12.05 L9.05 11.44 L9.14 10.81 L9.35 10.20 L9.70 9.63 L10.18 9.13 L10.76 8.73 L11.44 8.44 L12.17 8.30 L12.95 8.32 L13.72 8.50 L14.45 8.84 L15.12 9.34 L15.68 9.98 L16.11 10.74 L16.38 11.59 L16.47 12.49 L16.37 13.42 L16.08 14.33 L15.60 15.17 L14.94 15.92 L14.13 16.52 L13.19 16.96 L12.16 17.20 L11.09 17.22 L10.01 17.02 L8.98 16.60 L8.04 15.96 L7.24 15.13 L6.61 14.14 L6.19 13.01 L6.00 11.81 L6.07 10.58 L6.39 9.36 L6.96 8.22 L7.77 7.20 L8.78 6.35 L9.96 5.72 L11.26 5.34 L12.64 5.23 L14.03 5.41 L15.37 5.87 L16.61 6.60 L17.69 7.59 L18.56 8.79 L19.17 10.16 L19.49 11.65 L19.51 13.19 L19.20 14.72 L18.59 16.18 L17.67 17.50 L16.50 18.62 L15.10 19.48 L13.54 20.05 L11.87 20.30 L10.17 20.20 L8.50 19.75 L6.95 18.96"/></svg>',
    log: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };
  const TABS = [['practice', 'Practice'], ['free', 'Open'], ['log', 'Log'], ['settings', 'Settings']];
  const parseV = v => (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v);
  function setS(path, val) {
    const p = path.split('.'); let o = A.settings;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val; CT.saveSettings(A.settings);
  }
  // Theme: data-theme on <html> switches the CSS variables (the inline head script does the same before first paint)
  const lightMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
  function applyTheme() {
    const t = A.settings.theme || 'dark', light = t === 'light' || (t === 'auto' && !!lightMQ && lightMQ.matches);
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    const h = document.documentElement; h.dataset.tc = light ? '#f5f1e8' : '#0a0c0f'; h.dataset.sb = light ? 'default' : 'black-translucent';
    if (h.classList.contains('splash')) return; // the splash keeps the bars black and restores these when it ends
    const tc = document.getElementById('themecolor'); if (tc) tc.setAttribute('content', h.dataset.tc);
    const sb = document.getElementById('statusbar'); if (sb) sb.setAttribute('content', h.dataset.sb);
  }
  if (lightMQ) { const f = () => { if (A.settings.theme === 'auto') applyTheme(); }; if (lightMQ.addEventListener) lightMQ.addEventListener('change', f); else if (lightMQ.addListener) lightMQ.addListener(f); }
  const getS = path => path.split('.').reduce((o, k) => o[k], A.settings);
  const chip = (act, attrs, label, on, extra) => `<button class="chip${on ? ' on' : ''}${extra || ''}" data-act="${act}" ${attrs}>${label}</button>`;
  const seg = (act, key, opts, cur) => `<div class="seg">${opts.map(o => `<button class="${String(o[0]) === String(cur) ? 'on' : ''}" data-act="${act}" data-k="${key}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const sw = (key, label, sub) => `<div class="switch" data-act="toggle" data-k="${key}"><div><div>${label}</div>${sub ? `<div class="small">${sub}</div>` : ''}</div><div class="tg${getS(key) ? ' on' : ''}"></div></div>`;
  const range = (key, label, min, max, step, fmt) => `<div class="field"><label>${label} <span class="small" id="rv-${key.replace('.', '-')}">${fmt ? fmt(getS(key)) : getS(key)}</span></label><input type="range" data-act="range" data-k="${key}" data-f="${fmt ? '1' : ''}" min="${min}" max="${max}" step="${step}" value="${getS(key)}"></div>`;
  const RANGEFMT = { speedMs: v => (v / 1000).toFixed(1) + ' s', tempoAdj: v => (v > 0 ? '+' : '') + v + ' bpm', swing: v => v < 0 ? 'style default' : Math.round(v * 100) + '%', accPct: v => v + '%', micOffsetMs: v => v + ' ms', brightness: v => Math.round(v * 100) + '%', reverb: v => Math.round(v * 100) + '%' };
  const fmtFor = k => RANGEFMT[k.split('.').pop()] || null;

  // ------------------------------------------------------------------ audio plumbing
  // iOS treats Web Audio as "ambient" sound by default, which the silent switch mutes (headphones still play).
  // Declaring media playback makes it follow the volume buttons like a music app. While the mic is on the
  // session is play-and-record, which also ignores the switch. iOS 17+ has navigator.audioSession; older
  // versions get the same effect from a silent looping <audio> element started inside a tap.
  let silentEl = null;
  function audioSession(type) {
    try {
      if (navigator.audioSession) { if (navigator.audioSession.type !== type) navigator.audioSession.type = type; return; }
      if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
      if (!silentEl) {
        // 0.5 s of 8 kHz silence as a WAV
        const n = 4000, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
        w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
        for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
        silentEl = document.createElement('audio'); silentEl.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
        silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.setAttribute('x-webkit-airplay', 'deny');
      }
      if (type === 'playback') { const p = silentEl.play(); if (p && p.catch) p.catch(() => { }); }
    } catch (e) { }
  }
  function audioIdle() { if (silentEl) try { silentEl.pause(); } catch (e) { } }
  CT.audioSession = audioSession;
  function ensureAudio() {
    if (!(A.mic && A.mic.running)) audioSession('playback');
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = new AC({ latencyHint: 'interactive' });
      A.mic = new CT.MicInput(A.ctx, () => A.settings);
      A.band = new CT.Band(A.ctx);
      A.fret = new CT.FretSound(A.ctx);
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
    screen: { name: 'Screen', line: 'Tap chord tones on a fretboard diagram. No guitar needed.', short: 'Tap tones on a fretboard diagram.' },
    guitar: { name: 'Guitar', line: 'Play chord tones on your guitar. The app listens through the mic.', short: 'Play tones on your guitar. The mic listens.' }
  };
  const micReady = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const MIC_NOTE = 'The mic needs the app opened from its https address. Without it the backing still plays, unscored.';
  const LEGEND = `<div class="legend"><span><i style="background:var(--R)"></i>Root</span><span><i style="background:var(--T)"></i>3rd</span><span><i style="background:var(--F)"></i>5th</span></div>`;
  function titleHTML() {
    const K = CT.kit, I = K.I, st = A.settings;
    let h = `<div class="title"><h1 class="tlogo">${brandSVG()}</h1></div>`;
    const act = CT.activeStore.get();
    if (act) h += pausedCard(act);
    const tile = k => `<button class="ptile${st.pathway === k ? ' last' : ''}" data-act="pick-path" data-v="${k}"><span class="pico big">${I(k === 'screen' ? 'phone' : 'guitar', 56)}</span><b>${PATHS[k].name}</b><span class="pdesc">${PATHS[k].short}</span></button>`;
    h += `<div class="pickwrap"><h2 class="pickh">Pick a pathway</h2><div class="ptiles">${tile('screen')}${tile('guitar')}</div></div>`;
    return `<div class="landing">${h}</div>`;
  }
  function pausedCard(act) {
    const I = CT.kit.I;
    return `<div class="card pausedc"><span class="pico sm">${I('pause', 18)}</span><div class="grow"><b>Paused</b><div class="small">${esc(act.cfg.title || 'Practice')}</div></div><button class="btn primary sm" data-act="resume-active">${I('play', 16)}Resume</button><button class="xbtn" data-act="drop-active" aria-label="Discard">${I('x', 18)}</button></div>`;
  }
  function pathToggle(path) {
    const I = CT.kit.I;
    return `<div class="ptoggle"><button class="${path === 'screen' ? 'on' : ''}" data-act="pick-path" data-v="screen" aria-label="Screen pathway">${I('phone', 18)}</button><button class="${path === 'guitar' ? 'on' : ''}" data-act="pick-path" data-v="guitar" aria-label="Guitar pathway">${I('guitar', 20)}</button></div>`;
  }
  function homeHTML() {
    const K = CT.kit, I = K.I;
    const st = A.settings, prog = CT.progressStore.get(), act = CT.activeStore.get();
    const path = A.pathway || 'screen';
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7 });
    const q = st.quality === 'minor' ? 'minor' : 'major';
    let h = `<div class="hhead">${S.streak ? `<span class="streak">${I('flame', 16)}${S.streak}</span>` : ''}<div class="grow"></div>${pathToggle(path)}</div>`;
    if (act) h += pausedCard(act);
    const help = k => `<button class="xbtn" data-act="coach" data-k="${k}" aria-label="How it works">${I('help', 22)}</button>`;
    if (path === 'screen') {
      const fs = CT.screenFrontier(prog);
      if (fs) {
        const s0 = CT.stepDef(fs.stepKey), done = CT.SCREEN.filter(x => CT.isMastered(prog, 'ALL', x.key)).length;
        h += `<div class="card hero"><div class="herotop">${K.ring(done / CT.SCREEN.length, 84, 7, 'var(--acc)', null, K.seqGlyph(s0.tasks, q, s0.tasks.length > 1 ? 26 : 48))}<div class="grow"><div class="caps small">Level ${done + 1} of ${CT.SCREEN.length}</div><div class="herot">${esc(s0.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${K.pill('clock', K.timeLabel(st.screenTime))}</div></div>${help(s0.key)}</div>
          <div class="ctlrow">${K.stepper('count-step', st.promptCount, 'prompts')}${seg('set', 'quality', [['major', 'Maj'], ['minor', 'min'], ['mix', 'Mix']], st.quality)}</div>
          <button class="btn primary block" data-act="start-screen">${I('play', 18)}Start</button></div>`;
      } else h += `<div class="card hero"><div class="herotop"><span class="pico">${I('check', 30)}</span><div class="grow"><div class="herot">All levels passed</div><div class="small">Retake any level below.</div></div></div></div>`;
      h += `<h2>Levels</h2><div class="lvgrid">`;
      CT.SCREEN.forEach(s => {
        const t = CT.stepStatus(prog, 'ALL', s.key, st), isF = fs && fs.stepKey === s.key;
        const badge = t.mastered ? `<span class="lvb ok">${I('check', 14)}${t.best ? pct(t.best.acc) : ''}</span>` : isF ? '<span class="lvb now">Now</span>' : t.unlocked ? `<span class="lvb">${t.last ? pct(t.last.acc) : 'Open'}</span>` : `<span class="lvb">${I('lock', 14)}</span>`;
        h += `<button class="lvtile${isF ? ' cur' : ''}${t.unlocked ? '' : ' lock'}${s.tasks.length > 2 ? ' wide' : ''}" data-act="open-step" data-u="ALL" data-k="${s.key}" aria-label="${esc(s.title)}">${K.seqGlyph(s.tasks, q, 24)}${badge}</button>`;
      });
      h += `</div>`;
      return h + howHTML('screen');
    }
    // guitar
    const f = CT.frontier(prog, st);
    const sel = A.unitSel || (f ? f.unitId : CT.UNITS[0].id);
    h += `<div class="postrack">${CT.UNITS.map((u, i) => {
      const unl = CT.unitUnlocked(prog, i, st), up = CT.unitProgress(prog, u.id), nm = u.shapes.join('+');
      return (i ? '<i class="pline"></i>' : '') + `<button class="pnode${u.id === sel ? ' on' : ''}${unl ? '' : ' lock'}" data-act="unit" data-u="${u.id}" aria-label="${esc(u.name)}">${K.ring(up.core, 44, 4, 'var(--acc)', null, `<span class="${nm.length > 1 ? 'two' : ''}">${nm}</span>`)}</button>`;
    }).join('')}</div>`;
    if (!micReady()) h += `<div class="notice">${I('micoff', 16)} ${MIC_NOTE}</div>`;
    const heroStep = f && f.unitId === sel ? f.stepKey : (CT.PLAY.find(s => { const t = CT.stepStatus(prog, sel, s.key, st); return t.unlocked && !t.mastered; }) || {}).key;
    if (heroStep) {
      const s = CT.stepDef(heroStep), stt = CT.stepStatus(prog, sel, heroStep, st), face = K.stepFace(s, q), u = CT.unitById(sel);
      const pipsH = Array.from({ length: stt.need }, (_, i) => `<i class="${i < stt.recentPass ? 'p' : ''}"></i>`).join('');
      h += `<div class="card hero"><div class="herotop"><span class="heropic">${face.pic}</span><div class="grow"><div class="caps small">${esc(u.name)}</div><div class="herot">${esc(s.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${s.kind === 'land' ? K.pill('metro', '170 ms') : K.pill('clock', ((st.speedMs + 500) / 1000).toFixed(1) + ' s')}<span class="bigpips" aria-label="Passing sessions">${pipsH}</span></div></div>${help(s.key)}</div>
        <div class="ctlrow">${K.stepper('count-step', st.promptCount, s.kind === 'land' ? 'landings' : 'prompts')}</div>
        <button class="btn primary block" data-act="start-step-now" data-u="${sel}" data-k="${s.key}">${I('play', 18)}Start</button></div>`;
    } else h += `<div class="card hero"><div class="herotop"><span class="pico">${I('check', 30)}</span><div class="grow"><div class="herot">${CT.unitById(sel).name} mastered</div><div class="small">Retake any step below.</div></div></div></div>`;
    if (micReady()) h += `<button class="micstrip" data-act="tab" data-v="settings"><i class="${st.calibrated ? 'ok' : 'warn'}"></i><span class="grow">${st.calibrated ? 'Mic calibrated' : 'Calibrate the mic in Settings'}</span>${I('mic', 18)}</button>`;
    let lastCat = '';
    CT.PLAY.forEach(s => {
      const cat = s.cat === 'Land' ? 'land' : 'find';
      if (cat !== lastCat) { h += (lastCat ? '</div>' : '') + `<h2>${cat === 'land' ? I('band', 14) + ' Land on the beat' : I('guitar', 14) + ' Find it on the guitar'}</h2><div class="stgrid">`; lastCat = cat; }
      const t = CT.stepStatus(prog, sel, s.key, st), face = K.stepFace(s, q), isCur = s.key === heroStep;
      const pp = Array.from({ length: t.need }, (_, i) => `<i class="${t.mastered || i < t.recentPass ? 'p' : ''}"></i>`).join('');
      h += `<button class="sttile${isCur ? ' cur' : ''}${t.unlocked ? '' : ' lock'}${t.mastered ? ' done' : ''}" data-act="open-step" data-u="${sel}" data-k="${s.key}" aria-label="${esc(s.title)}"><span class="stpic">${face.pic}</span><span class="stlab">${esc(face.label)}</span><span class="stpips">${t.unlocked ? pp : I('lock', 12)}</span></button>`;
    });
    h += '</div>';
    return h + howHTML('guitar');
  }
  const howHTML = path => `<h2>How it works</h2>${CT.kit.howStrip(path)}${CT.kit.legend()}`;
  function pips(t) { let s = ''; for (let i = 0; i < t.need; i++) s += `<i class="${i < t.recentPass ? 'p' : ''}"></i>`; return s; }

  // ------------------------------------------------------------------ OPEN (internally still 'free', so saved sessions keep working)
  const DRILLS = [
    ['find', 'Find tasks', 'screen', 'Tap the asked chord tones on the diagram. Pick which task below.'],
    ['name', 'Name the note', 'screen', 'One fret is marked with a ?. Tap Root, 3rd or 5th to say which chord tone it is.'],
    ['build', 'Rebuild the chord', 'screen', 'Tap every root, 3rd and 5th in the shape, in any order.'],
    ['call', 'Call and response', 'guitar', 'The screen names a chord tone. Play it on the guitar inside the shown shape.'],
    ['sweep', 'Sweeps', 'guitar', 'Play every note of one degree in the shape, exact octaves, one direction per prompt: low to high, then high to low, then mixed.'],
    ['land', 'Land on the beat', 'guitar', 'A backing band plays. Play the target chord tone so it sounds on beat 1 of the chord.']
  ];
  function freeHTML() {
    const f = A.free, st = A.settings, path = A.pathway || 'screen';
    const list = DRILLS.filter(d => d[2] === path);
    if (!f.drill || !list.some(d => d[0] === f.drill)) f.drill = list[0][0];
    const multi = ['call', 'sweep'].indexOf(f.drill) >= 0;
    const scr = screenDrill(f.drill), eu = f.unit;
    let h = `<h1>Open practice</h1><div class="sub">Pick any drill, position and settings. Results are logged but don't unlock levels.</div>`;
    h += `<h2>Drill</h2><div class="card" style="padding:4px 12px">${list.map(d => `<button class="step" data-act="free-set" data-k="drill" data-v="${d[0]}"><div class="dot${f.drill === d[0] ? ' m' : ''}">${f.drill === d[0] ? '✓' : ''}</div><div class="grow"><div style="font-weight:600">${d[1]}</div><div class="small">${d[3]}</div></div></button>`).join('')}</div>`;
    if (f.drill === 'find') h += `<h2>Task</h2><div class="chips">${CT.SCREEN.map(t => chip('free-task', `data-v="${t.key}"`, esc(t.title), f.task === t.key)).join('')}</div>`;
    h += `<h2>Position</h2><div class="chips">${CT.UNITS.concat([{ id: 'ALL', name: 'Mixed' }]).map(u => chip('free-set', `data-k="unit" data-v="${u.id}"`, u.name, eu === u.id)).join('')}</div>`;
    h += `<div class="field"><label>Chord quality</label>${seg('free-set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], f.quality)}</div>`;
    if (multi) h += `<div class="field"><label>Degrees to ask for</label><div class="chips">${['R', '3', '5', '7'].map(d => chip('free-deg', `data-v="${d}"`, `<span class="dg-${d}">${(d === '3' || d === '7') && f.quality === 'minor' ? '♭' + d : d}</span>`, f.degs.indexOf(d) >= 0, d === '7' ? ' extra' : '')).join('')}</div></div>`;
    if (f.drill === 'land') {
      h += `<h2>Backing track</h2><div class="field"><label>Loop</label><div class="chips">${[1, 2, 3, 4].map(r => chip('free-set', `data-k="rung" data-v="${r}"`, CT.RUNG_NAME[r], f.rung === r)).join('')}</div></div>`;
      h += `<div class="field"><label>Targets</label>${seg('free-set', 'plan', [['fixed', 'One degree'], ['announced', 'Shown ahead'], ['live', 'Called live']], f.plan)}</div>`;
      if (f.plan === 'fixed') h += `<div class="field"><label>Degree</label><div class="chips">${['R', '3', '5'].map(d => chip('free-set', `data-k="deg" data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, f.deg === d)).join('')}</div></div>`;
      h += `<div class="field"><label>Style</label><div class="chips">${Object.values(CT.STYLES).map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id)).join('')}</div></div>`;
      h += `<div class="field"><label>Band</label>${CT.styleUI.summary(st.style, freeBpm())}</div>`;
      h += `<div class="field"><label>Where to land</label>${seg('set', 'timing', [['beat', 'On beat 1'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>`;
      if (f.rung === 1) h += `<div class="field"><label>Loop length</label>${seg('set', 'loopBars', [[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], st.loopBars)}</div>`;
      if (f.rung === 4) h += `<div class="field"><label>Bars per chord</label>${seg('set', 'barsEach', [[1, '1 bar'], [2, '2 bars']], st.barsEach)}</div>`;
    }
    h += `<h2>Session</h2><div class="field"><label>${f.drill === 'land' ? 'Landings' : 'Prompts'}</label>${seg('free-set', 'count', COUNTS.map(c => [c, String(c)]), f.count)}</div>`;
    if (!scr) {
      if (!micReady()) h += `<div class="notice">${MIC_NOTE}</div>`;
    }
    h += `<div class="sep"></div><button class="btn primary block" data-act="free-start">Start ${f.count} ${f.drill === 'land' ? 'landings' : 'prompts'}</button><div class="sep"></div>`;
    return h;
  }
  function freeDefaultBpm(style) {
    const f = A.free, st = A.settings, unit = f.unit === 'ALL' ? 'C' : f.unit;
    return CT.tempoFor(style || st.style, f.rung, CT.tierOf(CT.progressStore.tiers(), unit, f.rung), st.tempoAdj);
  }
  // Free landing tempo: the style's saved tempo, or the level default
  const freeBpm = style => CT.styleOpts(style || A.settings.style).bpm || freeDefaultBpm(style);
  function freeCfg() {
    const f = A.free, st = A.settings;
    const specs = { find: { kind: 'task', mode: 'screen', tasks: (CT.stepDef(f.task) || CT.stepDef('t3')).tasks, key: f.task }, call: { kind: 'degree', mode: 'play' }, name: { kind: 'name', mode: 'screen' }, build: { kind: 'build', mode: 'screen' }, sweep: { kind: 'sweep', mode: 'play' }, land: { kind: 'land', mode: 'play', rung: f.rung, plan: f.plan, deg: f.deg } };
    const drill = f.drill || 'find';
    const spec = Object.assign({ degs: f.degs.length ? f.degs.slice() : ['3'] }, specs[drill]);
    if (drill === 'name' || drill === 'build') spec.degs = ['R', '3', '5'];
    const title = (drill === 'find' ? (CT.stepDef(f.task) || CT.stepDef('t3')).title : DRILLS.find(d => d[0] === drill)[1]) + (drill === 'land' ? ' · ' + CT.RUNG_NAME[f.rung] : '');
    const scr = screenDrill(drill), unitId = f.unit;
    return { kind: 'free', title, quality: f.quality, style: st.style, input: scr ? 'self' : 'mic', gated: false, tempo: drill === 'land' ? freeBpm() : undefined, segments: [{ unitId, stepKey: null, spec, sec: 36000, count: f.count || 20, role: 'main', title }] };
  }
  function packetCfg(plan) {
    const st = A.settings;
    const segs = plan.segs.map(s => {
      return { unitId: s.unitId, stepKey: s.stepKey, sec: s.sec, count: s.count, role: s.role, title: CT.stepDef(s.stepKey).title };
    });
    return { kind: 'guided', title: (plan.screen ? 'Screen' : CT.unitById(plan.unitId).name) + ' · ' + CT.stepDef(plan.main).title, quality: st.quality, style: st.style, input: plan.screen ? 'self' : 'mic', gated: true, segments: segs };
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
    series.forEach((s, i) => { const bh = Math.max(2, (s.n / maxN) * 22); g += `<rect x="${x(i) - 4}" y="${H - bh - 2}" width="8" height="${bh}" rx="2" fill="var(--sv-spark)"/>`; });
    const pts = series.map((s, i) => s.acc == null ? null : [x(i), pad + (1 - Math.max(0, (s.acc - 0.5) / 0.5)) * (H - 2 * pad - 8)]).filter(Boolean);
    g += `<polyline fill="none" stroke="var(--acc)" stroke-width="2.2" stroke-linejoin="round" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
    pts.forEach(p => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--acc)"/>`; });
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
  // Settings groups that can go back to their defaults with the revert button by their heading.
  // Mic calibration, the pathway, data and the per-style band options (which have their own restore) are left out.
  const SET_GROUPS = {
    appearance: ['theme'],
    instrument: ['instrument', 'electricLimit'],
    listening: ['micSens', 'micOffsetMs', 'keysWithMic', 'strictOctave'],
    practice: ['quality', 'promptCount', 'keyOrder', 'showRoots', 'shapeDiagram', 'fretSound', 'countIn', 'metronomeCall', 'wakeLock'],
    screen: ['screenTime'],
    mastery: ['accPct', 'speedMs', 'sessionsNeeded', 'minKeys'],
    landings: ['timing', 'loopBars', 'barsEach'],
    backing: ['style', 'tempoAdj', 'swing', 'levels', 'brightness', 'reverb', 'richness', 'variety', 'vinyl'],
    display: ['board'],
    advanced: ['unlockAll']
  };
  const groupChanged = g => SET_GROUPS[g].some(k => JSON.stringify(A.settings[k]) !== JSON.stringify(CT.DEFAULTS[k]));
  const head = (title, g) => `<h2 class="shead" data-g="${g}" data-title="${title}">${title}${groupChanged(g) ? `<button class="revert" data-act="revert" data-g="${g}" aria-label="Restore ${title} defaults" title="Restore defaults"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button>` : ''}</h2>`;
  function revertGroup(g) {
    for (const k of SET_GROUPS[g] || []) A.settings[k] = JSON.parse(JSON.stringify(CT.DEFAULTS[k]));
    CT.saveSettings(A.settings);
    if (g === 'appearance') applyTheme();
    if (g === 'listening' && A.mic) A.mic.refreshGate();
  }
  function settingsHTML() {
    const K = CT.kit;
    const st = A.settings; let h = `<h1>Settings</h1><div class="sub">${CT.store.ok() ? 'Saved on this device' : 'Storage is blocked here. Export your data to keep it.'}</div>`;
    h += `<h2>Pathway</h2><div class="card"><div class="row"><div class="grow"><b>${PATHS[A.pathway || 'screen'].name}</b><div class="small">${PATHS[A.pathway || 'screen'].line}</div></div><button class="btn sm" data-act="change-path">Switch</button></div></div>`;
    h += `${head('Appearance', 'appearance')}<div class="card"><div class="field" style="margin:0"><label>Theme</label>${seg('set', 'theme', [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']], st.theme)}</div></div>`;
    h += `${head('Instrument', 'instrument')}<div class="card"><div class="field" style="margin-top:0"><label>Guitar</label>${seg('set', 'instrument', [['acoustic', 'Acoustic'], ['electric', 'Electric']], st.instrument)}</div><div class="small">Acoustic keeps every position at or below fret ${st.acousticLimit}. Electric goes up to fret ${st.electricLimit}. Positions that touch open strings are left out.</div>${range('electricLimit', 'Electric highest fret', 12, 22, 1)}</div>`;
    h += `${head('Listening', 'listening')}<div class="card">${micReady() ? '' : `<div class="notice">${MIC_NOTE}</div>`}
      <button class="btn block" data-act="calibrate">Calibrate microphone</button><div class="small" style="margin-top:8px">${st.calibrated ? 'Calibrated. Use headphones for the backing track so the mic hears only your guitar.' : 'Run the calibration once, with the guitar plugged in or the phone near the guitar.'}</div>
      <div class="field"><label>Mic sensitivity</label>${seg('set', 'micSens', [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['max', 'Max']], st.micSens)}</div><div class="small">Raise it if soft notes are missed. Lower it if the mic picks up notes you did not play.</div>
      ${range('micOffsetMs', 'Timing offset', -150, 250, 5, RANGEFMT.micOffsetMs)}
      <div class="field"><label>Backing keys while the mic is on</label>${seg('set', 'keysWithMic', [['on', 'Full'], ['quiet', 'Quiet'], ['off', 'Muted']], st.keysWithMic)}</div>
      ${sw('strictOctave', 'Strict octave', 'Landings must fall within the position pitch range. Sweeps always need exact octaves.')}</div>`;
    h += `${head('Practice', 'practice')}<div class="card"><div class="field" style="margin-top:0"><label>Default chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>
      <div class="field"><label>Prompts per session</label>${seg('set', 'promptCount', COUNTS.map(c => [c, String(c)]), st.promptCount)}</div>
      <div class="field"><label>Key order</label>${seg('set', 'keyOrder', [['random', 'Random'], ['fifths', 'Circle of 5ths'], ['chromatic', 'Chromatic']], st.keyOrder)}</div>
      ${sw('showRoots', 'Show roots as anchors', 'Roots appear on the diagram while you hunt for 3rds and 5ths')}
      <div class="field"><label>Shape diagram</label>${seg('set', 'shapeDiagram', [['always', 'Always'], ['after', 'After answer'], ['off', 'Off']], st.shapeDiagram)}</div>
      ${sw('fretSound', 'Fret sounds', 'Tapping a fret on the diagram plays its note')}${sw('countIn', 'Count-in bar before backing tracks')}${sw('metronomeCall', 'Metronome click during guitar prompts')}${sw('wakeLock', 'Keep the screen awake in sessions')}</div>`;
    h += `${head('Screen practice', 'screen')}<div class="card"><div class="field" style="margin-top:0"><label>Time for full points</label>${seg('set', 'screenTime', CT.SCREEN_TIME_OFFSETS.map(o => [o, o > 0 ? '+' + o : o < 0 ? '−' + (-o) : '0']), st.screenTime)}</div><div class="small">${K.timeLabel(st.screenTime)} per prompt, where n is the notes to find. Never under 1 s. Up to 1 s over earns half.</div></div>`;
    h += `${head('Mastery', 'mastery')}<div class="card">${range('accPct', 'Accuracy needed', 70, 100, 1, RANGEFMT.accPct)}${range('speedMs', 'Response time per target', 1000, 4000, 100, RANGEFMT.speedMs)}
      <div class="field"><label>Clean sessions in a row</label>${seg('set', 'sessionsNeeded', [[1, '1'], [2, '2'], [3, '3']], st.sessionsNeeded)}</div>
      <div class="field"><label>Keys per session</label>${seg('set', 'minKeys', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], st.minKeys)}</div>
      <div class="small">Screen levels pass with one set at the accuracy above. Guitar steps need that many passing sessions in a row, covering at least that many keys, with each note played within the response time (plus half a second for the guitar). Landings must average within 170 ms of the beat.</div></div>`;
    h += `${head('Landings', 'landings')}<div class="card"><div class="field" style="margin-top:0"><label>Where to land</label>${seg('set', 'timing', [['beat', 'On beat 1'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>
      <div class="small">Just before means playing the note on the swung "and" of beat 4, half a beat early, and letting it ring into the new chord.</div>
      <div class="field"><label>One-chord loop length</label>${seg('set', 'loopBars', [[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], st.loopBars)}</div>
      <div class="field"><label>Four-chord bars per chord</label>${seg('set', 'barsEach', [[1, '1 bar'], [2, '2 bars']], st.barsEach)}</div></div>`;
    h += `${head('Backing track', 'backing')}<div class="card"><div class="field" style="margin-top:0"><label>Style</label><div class="chips">${Object.values(CT.STYLES).map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id)).join('')}</div><div class="small" style="margin-top:6px">${CT.STYLES[st.style].desc}</div></div>
      <div class="field"><label>Feel and instruments</label>${CT.styleUI.summary(st.style)}</div>
      ${range('tempoAdj', 'Guided steps: tempo offset from each level', -40, 40, 1, RANGEFMT.tempoAdj)}${range('swing', 'Swing', -1, 1, 0.05, RANGEFMT.swing)}
      ${['drums', 'bass', 'keys'].map(k => `<div class="field"><label>${k === 'keys' ? 'Comping' : k[0].toUpperCase() + k.slice(1)} level</label><input type="range" data-act="range" data-k="levels.${k}" min="0" max="1" step="0.05" value="${st.levels[k]}"></div>`).join('')}
      ${range('brightness', 'Rhodes brightness', 0, 1, 0.05, RANGEFMT.brightness)}${range('reverb', 'Reverb', 0, 1, 0.05, RANGEFMT.reverb)}
      <div class="field"><label>Chord richness</label>${seg('set', 'richness', [[0, 'Sevenths'], [1, 'Extended'], [2, 'Rich']], st.richness)}</div>
      <div class="field"><label>Variety</label>${seg('set', 'variety', [['auto', 'Auto'], [0, 'Fixed'], [1, 'Some'], [2, 'Lots']], st.variety)}</div>${sw('vinyl', 'Vinyl crackle in lo-fi')}
      <button class="btn block" data-act="demo-band">Hear the backing track</button></div>`;
    h += `${head('Display', 'display')}<div class="card"><div class="field" style="margin:0"><label>Fretboard orientation</label>${seg('set', 'board', [['auto', 'Auto'], ['vertical', 'Vertical'], ['horizontal', 'Horizontal']], st.board)}</div><div class="small" style="margin-top:6px">Auto follows the phone: vertical in portrait, horizontal in landscape.</div></div>`;
    h += `<h2>Data</h2><div class="card"><div class="row" style="flex-wrap:wrap"><button class="btn sm" data-act="export-json">Export JSON</button><button class="btn sm" data-act="export-csv">Export CSV</button><button class="btn sm" data-act="import">Import</button><button class="btn sm bad" data-act="wipe">Erase all</button></div><div class="small" style="margin-top:8px">${CT.log.all().length} attempts logged. The export can be pasted to Claude for a deeper read of your progress.</div></div>`;
    h += `${head('Advanced', 'advanced')}<div class="card">${sw('unlockAll', 'Unlock every step', 'Skips the mastery order')}<button class="btn block" data-act="open-mode" style="margin-top:6px">Open-position practice</button><div class="small" style="margin-top:6px">Only the five open shapes in their own keys, open strings included. Logged separately from the main program.</div></div>`;
    return h;
  }

  // ------------------------------------------------------------------ SHEETS
  function sheetHTML() {
    const sh = A.sheet; if (!sh) return '';
    if (sh.type === 'style') return CT.styleUI.html(sh, styleAPI);
    const st = A.settings, prog = CT.progressStore.get();
    if (sh.type === 'step') {
      const K = CT.kit, I = K.I;
      const s = CT.stepDef(sh.k), t = CT.stepStatus(prog, sh.u, sh.k, st), e = (prog[sh.u] && prog[sh.u][sh.k]) || { sessions: [] };
      const cnt = sh.count || st.promptCount, q = st.quality === 'minor' ? 'minor' : 'major', face = K.stepFace(s, q), scr = s.track === 'screen';
      let h = `<div class="sheet"><div class="herotop"><span class="heropic">${face.pic}</span><div class="grow"><div class="caps small">${esc(scr ? 'Screen level' : unitName(sh.u))}</div><div class="herot">${esc(s.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${scr ? K.pill('clock', K.timeLabel(st.screenTime)) : s.kind === 'land' ? K.pill('metro', '170 ms') : K.pill('clock', ((st.speedMs + 500) / 1000).toFixed(1) + ' s')}</div></div><button class="xbtn" data-act="coach" data-k="${sh.k}" aria-label="How it works">${I('help', 22)}</button></div>`;
      if (!scr && t.unlocked) h += `<div class="rrow" style="margin-top:12px"><span class="grow small">Passes in a row</span><span class="bigpips">${Array.from({ length: t.need }, (_, i) => `<i class="${t.mastered || i < t.recentPass ? 'p' : ''}"></i>`).join('')}</span></div>`;
      if (e.sessions.length) h += `<div class="hbars">${e.sessions.slice(-8).map(x => `<div class="hb"><div class="hbt"><i style="height:${Math.round(x.acc * 100)}%;background:${x.pass ? 'var(--acc)' : 'var(--R)'}"></i></div><span>${pct(x.acc)}</span></div>`).join('')}</div>`;
      if (s.kind === 'land') { const tier = CT.tierOf(CT.progressStore.tiers(), sh.u, s.rung); h += `<div class="rrow" style="margin-top:10px">${I('metro', 18)}<span class="grow small">Tempo ${tier + 1} of 5</span><b>${CT.tempoFor(st.style, s.rung, tier, st.tempoAdj)} bpm</b></div>`; }
      h += `<div class="ctlrow" style="margin-top:14px">${K.stepper('sheet-count', cnt, s.kind === 'land' ? 'landings' : 'prompts')}</div>`;
      if (t.unlocked) h += `<button class="btn primary block" data-act="start-step" data-u="${sh.u}" data-k="${sh.k}">${I(t.mastered ? 'retry' : 'play', 18)}${t.mastered ? 'Retake' : 'Start'}</button>`;
      else h += `<div class="notice">${I('lock', 16)} Locked</div><button class="btn block" data-act="open-in-free" data-u="${sh.u}" data-k="${sh.k}">Try it in Open practice</button>`;
      h += `</div>`; return h;
    }
    if (sh.type === 'coach') return CT.kit.coachHTML(sh, st);
    if (sh.type === 'cal') {
      const c = A.cal;
      return `<div class="sheet"><h3>Calibrate microphone</h3><div class="sub">Four quick checks. Use headphones if you want the backing track in your ears.</div><div class="hr"></div>
        <div class="small">Hold the phone where it will sit while you practise, ideally 20 to 40 cm from the sound hole or amp, mic end facing the guitar.</div>
        <div class="field"><label>1. Room noise</label><button class="btn block" data-act="cal-noise">Measure (stay quiet)</button><div class="small" id="cal1" style="margin-top:6px">${c.noise || ''}</div></div>
        <div class="field"><label>2. Play notes</label><button class="btn block" data-act="cal-note">Listen for 10 seconds</button><div class="det" style="margin-top:6px"><b id="calnote">–</b><span id="calcents"></span><div class="lvl gated"><i id="callvl"></i><u id="calgate"></u></div></div><div class="small" id="cal2" style="margin-top:6px">${c.note || 'The white tick on the meter is the note gate. Notes must reach past it.'}</div></div>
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

  // Brand lockup (mark + wordmark), inlined once in #brand by build.py.
  function brandSVG() { const el = document.querySelector('#brand svg'); return el ? el.outerHTML : 'targetnote'; }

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
    const kind = resumeSaved ? resumeSaved.cfg.kind : cfg.kind; A.returnTab = kind === 'free' ? 'free' : 'practice';
    const env = { ctx: A.ctx, mic: A.mic, band: A.band, getSettings: () => A.settings, onChange: sessChange, onDone: sessDone };
    const s = resumeSaved ? CT.Session.restore(resumeSaved, env) : new CT.Session(cfg, env);
    A.session = s; A.lastSig = ''; A.landSig = ''; A.boardSig = '';
    wakeLock(true); render(); renderSession(s.view, s);
    if (resumeSaved) { s.emit(); return; }
    s.start().then(() => { if (A.lvlOff) A.lvlOff(); A.lvlOff = A.mic.onLevel(rms => { const h = A.lvlHist = A.lvlHist || []; h.push(CT.levelPct(rms)); if (h.length > 40) h.shift(); }); s.emit(); });
    if (!A.raf) A.raf = requestAnimationFrame(frame);
  }
  function sessDone(results, s) { A.result = { results, session: s }; wakeLock(false); audioIdle(); A.session = null; render(); window.scrollTo(0, 0); $('#view').scrollTop = 0; }
  function sessChange(v, s) {
    if (A.session !== s) return;
    const sig = [v.status, v.segIdx, v.promptNo, v.phase, (v.found || []).length, (v.wrongCells || []).length, v.feedback && v.feedback.text, v.revealed, v.text, v.seqIdx, v.selfGrade, v.listening, v.notice, v.micOff, v.detected && v.detected.t, v.detected && v.detected.ok, v.countdown, v.transition, v.ask, v.answered, v.intro].join('|');
    if (sig !== A.lastSig) { A.lastSig = sig; renderSession(v, s); }
    else { const t = $('#timer'); if (t) t.textContent = timerText(v, s); const b = $('#budget'); if (b) b.style.width = budgetPct(v, s) + '%'; const pr = $('#prog'); if (pr) { const ph = progHTML(v, s); if (pr.innerHTML !== ph) pr.innerHTML = ph; } }
  }
  function timerText(v, s) { const seg = s.cfg.segments[s.segIdx]; if (!seg) return ''; if (seg.count) { const n = s.segState[s.segIdx].n; return Math.min(n + 1, seg.count) + '/' + seg.count; } return mmss(v.msLeft != null ? v.msLeft : seg.sec * 1000); }
  function budgetPct(v, s) { const seg = s.cfg.segments[s.segIdx]; if (!seg) return 0; const ss = s.segState[s.segIdx]; if (seg.count) return Math.min(100, ss.n / seg.count * 100); const used = ss.usedMs; return Math.min(100, used / (seg.sec * 1000) * 100); }
  function degBtn(d, q) { return `<button class="btn a-${d}" data-act="answer" data-v="${d}">${CT.degLabel(d, q)}</button>`; }
  function boardHTML(v, s) {
    const st = A.settings, pl = v.pl; if (!pl) return '';
    const orient = boardOrient(st); let dots = [], interactive = false;
    const q = pl.q, kind = v.kind;
    if (kind === 'land' || kind === 'jam') return '<div class="staffwrap" id="staffwrap"><div id="strip"></div><div class="ph"></div></div>';
    const spec0 = s.specOf(s.seg);
    if ((kind === 'degree' && spec0.mode === 'play') || kind === 'sweep') {
      const root = CT.pcName(pl.key, q), deg = v.deg, third = q === 'minor' ? 3 : 4;
      return U.staffCard({ sym: root + (q === 'minor' ? 'm' : ''), mark: { deg, label: CT.degLabel(deg, q), res: v.resolved && v.feedback ? (v.feedback.ok ? 'hit' : 'miss') : null, answer: v.resolved ? U.toneName(root, deg, third, 7) : null } });
    }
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
  function staffData(s) {
    const snap = s.landSnapshot ? s.landSnapshot() : null; if (!snap || !snap.loops) return null;
    const spb = snap.spb, bars = [], marks = [], st = A.settings;
    let t0 = Infinity, end = -Infinity;
    if (snap.countInT != null && s.land.curLoop && s.land.curLoop.idx === 0 && snap.now < snap.countInT + 8 * spb) { bars.push({ t: snap.countInT, countIn: true }); t0 = snap.countInT; end = snap.countInT + 4 * spb; }
    snap.loops.forEach(loop => {
      if (loop.viewBase == null) return;
      loop.chords.forEach(c => { for (let k = 0; k < c.bars; k++) { const t = loop.viewBase + (c.startBar + k) * 4 * spb; bars.push({ t, sym: k === 0 ? c.name : '' }); t0 = Math.min(t0, t); end = Math.max(end, t + 4 * spb); } });
    });
    if (!bars.length) return null;
    const offFrac = 0.5 + (snap.swing || 0) / 6, early = st.timing === 'anticip' ? spb * (1 - offFrac) : 0;
    if (!snap.jam) (snap.targets || []).forEach(tg => {
      const q = tg.chord.third === 3 ? 'minor' : 'major';
      marks.push({ t: tg.t - early, deg: tg.deg, label: CT.degLabel(tg.deg, q), hidden: tg.hidden, res: tg.ev && tg.ev.result ? (tg.ev.result.ok ? 'hit' : 'miss') : null });
    });
    const sig = bars.map(b => Math.round(b.t * 100)).join(',') + '|' + marks.map(m => (m.hidden ? 'h' : m.deg) + (m.res || '')).join('');
    return { bars, marks, t0, end, spb, now: snap.now, sig };
  }
  function updateStaff(s) {
    const wrap = $('#staffwrap'), strip = $('#strip'); if (!wrap || !strip) return;
    const d = staffData(s); if (!d) return;
    const B = Math.max(28, Math.min(46, wrap.clientWidth / 12));
    if (d.sig !== A.staffSig || B !== A.staffB) { A.staffSig = d.sig; A.staffB = B; const r = U.staffStrip({ bars: d.bars, marks: d.marks, t0: d.t0, end: d.end, spb: d.spb, B }); strip.innerHTML = r.svg; A.staffT0 = d.t0; A.staffX0 = r.x0; }
    const ph = Math.round(wrap.clientWidth * 0.16);
    strip.style.transform = `translateX(${ph - A.staffX0 - (d.now - A.staffT0) / d.spb * A.staffB}px)`;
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
    if (snap.jam) tgt = `<div class="target"><div class="big">Jam</div></div>`;
    else if (snap.countIn) tgt = `<div class="target ltgt"><span class="ipill">${CT.kit.I('metro', 14)}${snap.tempo} bpm</span></div>`;
    else if (nt) {
      const q = nt.chord.third === 3 ? 'minor' : 'major';
      tgt = nt.hidden ? `<div class="target ltgt"><span class="gl gl-q" style="--s:52px">?</span><span class="lchord">${esc(nt.chord.name)}</span></div>` : `<div class="target ltgt">${CT.kit.glyph(nt.deg, q, 52)}<span class="lchord">${esc(nt.chord.name)}</span><span class="ipill">${CT.kit.I('metro', 14)}${A.settings.timing === 'anticip' ? '&amp; of 4' : A.settings.timing === 'either' ? '1 or &amp;4' : 'Beat 1'}</span></div>`;
    }
    const v = s.view; const fb = v.feedback && performance.now() - v.feedback.t < 2200 ? `<div class="fb ${v.feedback.ok ? 'ok' : 'bad'}">${v.feedback.ok ? '✓' : '✗'} ${esc(v.feedback.text)}</div>` : '<div class="fb"></div>';
    let ask = '';
    if (snap.ask) ask = `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Landed it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>`;
    const html = `<div class="chart">${tgt}<div class="beats">${beats}</div>${fb}${ask}</div>`;
    const sig = [loop.idx, cur && cur.barInLoop, cur && cur.countIn, beat, nt && nt.deg, nt && nt.hidden, nt && nt.loopIdx + ':' + nt.bar, !!snap.ask, v.feedback && v.feedback.t, (snap.targets || []).map(t => (t.ev && t.ev.result ? 1 : 0) + (t.hidden ? 'h' : '')).join('')].join('|');
    return { html, sig, boardSig: [nt && nt.chord.root, nt && nt.deg, nt && nt.hidden, loop.idx].join('|') };
  }
  function renderSession(v, s) {
    const root = $('#sessroot'); if (!A.session) { root.innerHTML = ''; return; }
    const K = CT.kit, I = K.I;
    const seg = s.cfg.segments[Math.max(0, s.segIdx)] || s.cfg.segments[0]; const spec = s.specOf(seg), land = v.kind === 'land' || v.kind === 'jam';
    const q = v.pl ? v.pl.q : 'major';
    const wide = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    const cr = v.feedback && v.feedback.cr;
    const fbTxt = cr ? `<div class="fb cr cr-${cr.tier}" data-tier="${cr.tier}">${I(cr.tier === 'full' ? 'check' : cr.tier === 'half' ? 'half' : 'x', 20)}<b>${esc(v.feedback.text)}</b></div>`
      : v.feedback ? `<div class="fb ${v.feedback.ok ? 'ok' : 'bad'}">${esc(v.feedback.text)}</div>` : '<div class="fb"></div>';
    const tbar = v.allowMs && !land ? `<div class="ptime${v.resolved ? ' done' : ''}"><i id="ptbar"${cr ? ` class="cr-${cr.tier}"` : ''}></i></div>` : '';
    const showBtn = v.resolved ? '' : `<button class="btn sm ghost" data-act="reveal">${I('eye', 18)}Show</button>`;
    const playing = (spec.kind === 'degree' && (spec.mode === 'play' || v.phase === 'play')) || spec.kind === 'sweep';
    let ctl = '';
    if (spec.kind === 'name') ctl = `${fbTxt}<div class="ansrow">${['R', '3', '5'].map(d => `<button class="btn gbtn${v.answered === d ? ' picked' : ''}" data-act="answer" data-v="${d}" aria-label="${CT.degWord(d, q)}">${K.glyph(d, q, 40)}</button>`).join('')}</div>`;
    else if (land) ctl = '<div id="landpanel"></div>';
    else if (playing) {
      if (spec.kind === 'sweep') ctl = `<div class="seq"><span class="sdir" aria-label="${v.dir === 'down' ? 'High to low' : 'Low to high'}">${I(v.dir === 'down' ? 'down' : 'up', 18)}</span>${(v.seq || []).map((n, i) => `<span class="${i < (v.seqIdx || 0) ? 'd' : ''}">${i < (v.seqIdx || 0) ? n : '·'}</span>`).join('')}</div>`;
      ctl += (spec.kind === 'sweep' ? '' : fbTxt) + micRow(v, s, showBtn);
    } else ctl = `${fbTxt}<div class="row" style="justify-content:center;gap:10px">${showBtn}</div>`;
    // what to find: degree glyphs in place of sentences
    let goal = '';
    if (v.task && v.task.order) {
      const d0 = v.task.order[v.task.idx], need = (v.targets || []).filter(t => t.deg === d0), got = need.filter(t => (v.found || []).indexOf(t.s + ':' + t.f) >= 0).length;
      goal = `<div class="goal">${K.seqGlyph(v.task.order, q, v.task.order.length > 2 ? 44 : 52, v.task.idx)}</div><div class="found">${need.map((t, i) => `<i class="${i < got ? 'p gl-' + d0 : ''}"></i>`).join('')}</div>`;
    } else if (spec.kind === 'build') goal = `<div class="goal">${K.seqGlyph(['R', '3', '5'], q, 44)}</div>`;
    else if (spec.kind === 'name') goal = `<div class="goal"><span class="gl gl-q" style="--s:56px">?</span></div>`;
    else if (land) goal = '';
    else if (v.deg) {
      const g = K.glyph(v.deg, q, playing ? 76 : 56);
      goal = playing && spec.kind === 'degree' ? `<div class="goal">${K.ring(1, 124, 8, DEGCOL[v.deg], null, g, 'tring')}</div>` : `<div class="goal">${g}</div>`;
    }
    const chordChips = v.pl ? `<div class="cchips"><span class="cchip"><b>${esc(CT.pcName(v.pl.key, q).replace('b', '♭').replace('#', '♯'))}</b>${q === 'minor' ? 'minor' : 'major'}</span><span class="cchip"><b>${esc(v.pl.shapeLabel.replace(/ shapes?$/, ''))}</b>shape</span></div>` : '';
    const dmode = A.settings.shapeDiagram || 'always';
    const diagram = v.pl && !land && dmode !== 'off' ? `<div class="cagedwrap${dmode === 'after' && !v.resolved ? ' hold' : ''}">${U.cagedDiagram(v.pl)}</div>` : '';
    let ov = '';
    if (v.status === 'paused') ov = `<div class="ov"><span class="pico">${I('pause', 30)}</span>${v.notice ? `<div class="notice">${esc(v.notice)}</div>` : ''}<button class="btn primary" data-act="s-resume">${I('play', 18)}Resume</button><div class="ovgrid"><button class="btn" data-act="s-finish">${I('check', 20)}<span>Score it</span></button><button class="btn" data-act="s-save">${I('home', 20)}<span>Save, leave</span></button><button class="btn bad" data-act="s-discard">${I('x', 20)}<span>Discard</span></button></div></div>`;
    else if (v.countdown) ov = `<div class="ov"><div class="num">${v.countdown}</div></div>`;
    else if (v.transition) ov = `<div class="ov"><div class="big-n" style="font-size:26px">${esc(v.transition)}</div></div>`;
    const stepKey = seg.stepKey || (spec.key && CT.stepDef(spec.key) ? spec.key : null);
    const toast = v.notice && v.status !== 'paused' ? `<div class="toast">${I(v.micOff ? 'micoff' : 'help', 18)}<span>${esc(v.notice)}</span></div>` : '';
    root.innerHTML = `<div class="sess"><div class="shead"><button class="iconbtn" data-act="s-pause" aria-label="Pause">${I('pause', 18)}</button><div class="prog" id="prog">${progHTML(v, s)}</div><div id="timer">${timerText(v, s)}</div>${land ? `<button class="iconbtn gearbtn" data-act="style-opts" aria-label="Band options">${CT.styleUI.IC.gear}</button>` : ''}${stepKey ? `<button class="iconbtn" data-act="s-help" data-k="${stepKey}" aria-label="How it works">${I('help', 18)}</button>` : ''}</div>${toast}
      <div class="lcol"><div class="prompt">${land ? '' : chordChips}${diagram}${goal}${tbar}</div>${land && !wide ? '' : `<div class="ctl-slot">${ctl}</div>`}</div>
      <div class="rcol"><div class="boardwrap" id="boardbox">${boardHTML(v, s)}</div>${land && !wide ? `<div class="controls">${ctl}</div>` : ''}</div>${ov}</div>`;
    if (land) { A.landSig = ''; A.staffSig = ''; updateLand(); }
    paintLevels();
  }
  function progHTML(v, s) {
    const seg = s.cfg.segments[s.segIdx]; if (!seg || !seg.count) return `<div class="budget"><i id="budget" style="width:${budgetPct(v, s)}%"></i></div>`;
    const n = s.segState[s.segIdx].n;
    if (seg.count > 30) return `<div class="budget"><i id="budget" style="width:${budgetPct(v, s)}%"></i></div>`;
    let h = ''; for (let i = 0; i < seg.count; i++) h += `<i class="${i < n ? 'd' : i === n ? 'c' : ''}"></i>`;
    return `<div class="ticks">${h}</div>`;
  }
  function micRow(v, s, showBtn) {
    const I = CT.kit.I, d = v.detected, age = d ? performance.now() - d.t : 9e9, off = s.inputMode !== 'mic';
    const note = d && age < 1800 && !off ? `<b class="heard${d.ok === false ? ' bad' : d.ok ? ' ok' : ''}">${CT.noteName(d.midi)}</b>` : '<b class="heard"></b>';
    let bars = ''; for (let i = 0; i < 18; i++) bars += '<i></i>';
    return `<div class="microw${off ? ' off' : ''}"><span class="micic">${I(off ? 'micoff' : 'mic', 22)}</span><div class="lvbars" id="lvbars">${bars}</div>${note}${showBtn}</div>`;
  }
  function paintLevels() {
    const el = $('#lvbars'); if (!el) return;
    const h = A.lvlHist || [], kids = el.children, n = kids.length;
    for (let i = 0; i < n; i++) { const v = h[h.length - n + i] || 0; kids[i].style.height = Math.max(3, Math.round(v * 0.3)) + 'px'; kids[i].className = v > 40 ? 'hi' : ''; }
  }
  function paintTimer() {
    const s = A.session, el = $('#tring'); if (!s || !el || !s.prompt) return;
    const p = s.prompt, lim = A.settings.speedMs + 500, C = +el.dataset.c;
    if (p.resolved || p.tPlay == null) return;
    const used = performance.now() - p.tPlay, frac = Math.max(0, 1 - used / lim);
    el.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);
    if (frac === 0) el.style.stroke = 'var(--bad)';
  }
  // thin countdown under a timed screen prompt: full-credit time in the accent colour, then the half-credit second in amber
  function paintPromptTime() {
    const s = A.session, el = $('#ptbar'); if (!s || !el || !s.prompt || !s.prompt.timed) return;
    const p = s.prompt; if (p.resolved || s.status !== 'running') return;
    const used = performance.now() - p.t0, al = p.allowMs;
    const half = used > al, frac = half ? Math.max(0, 1 - (used - al) / CT.SCREEN_GRACE_MS) : 1 - used / al;
    el.style.width = (frac * 100).toFixed(1) + '%';
    if (half !== el.classList.contains('late')) el.classList.toggle('late', half);
  }
  function updateLand() {
    const s = A.session; if (!s || !s.land) return;
    const p = landPanel(s); if (!p.html) return;
    const el = $('#landpanel');
    if (el && p.sig !== A.landSig) { A.landSig = p.sig; el.innerHTML = p.html; const sub = $('.prompt .sub'), sn = s.landSnapshot(); if (sub && sn && sn.loop) sub.textContent = sn.loop.pl.label + ' \u00B7 ' + sn.loop.pl.shapeLabel; }
    const bb = $('#boardbox');
    updateStaff(s);
  }
  function frame() {
    A.raf = null;
    if (A.session) {
      if (A.session.land && A.session.status === 'running') updateLand();
      else if (A.session.view && A.session.view.wrongCells && A.session.view.wrongCells.length) { const bb = $('#boardbox'); if (bb && A.session.view.kind !== 'land') bb.innerHTML = boardHTML(A.session.view, A.session); }
      paintLevels(); paintTimer(); paintPromptTime();
      A.raf = requestAnimationFrame(frame);
    }
  }

  // ------------------------------------------------------------------ RESULT
  function resultHTML() {
    const K = CT.kit, I = K.I;
    const R = A.result, st = A.settings, s = R.session, prog = CT.progressStore.get();
    const main = R.results.find(r => !r.jam) || R.results[0];
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7 });
    const guitar = main && main.spec && main.spec.kind !== 'task' && !(s.cfg.segments[0].spec && s.cfg.segments[0].spec.mode === 'screen');
    let h = `<div class="rhead">${K.pill(guitar ? 'guitar' : 'phone', esc(s.cfg.title || ''))}<button class="xbtn" data-act="res-done" aria-label="Close">${I('x', 22)}</button></div>`;
    if (!main || main.jam) { h += `<div class="card"><b>Jam</b></div>`; }
    else {
      const ev = main.ev, land = main.spec.kind === 'land';
      const col = main.unscored || !ev.valid ? 'var(--dim2)' : ev.pass ? 'var(--acc)' : 'var(--R)';
      const status = main.unscored ? `<span class="rstat">${I('micoff', 14)}NOT SCORED</span>` : !ev.valid ? `<span class="rstat">TOO SHORT</span>` : ev.pass ? `<span class="rstat ok">${I('check', 14)}PASSED</span>` : `<span class="rstat warn">NOT YET</span>`;
      h += `<div class="rring">${K.ring(main.unscored ? 0 : ev.acc, 170, 14, col, st.accPct / 100, `<div class="rbig">${main.unscored ? '–' : pct(ev.acc)}</div>${status}`)}<div class="small rmark"><i></i>${st.accPct}% line</div></div>`;
      if (main.unscored) h += `<div class="notice">${I('micoff', 16)} The mic wasn't working, so nothing was scored.</div>`;
      const spd = ev.speed == null ? '–' : ev.speedKind === 'off' ? Math.round(ev.speed) + ' ms' : (ev.speed / 1000).toFixed(1) + 's';
      const ptsTile = ev.timed ? `<div class="rpts"><span>${I('target', 18)}</span><b>${Math.round(ev.pts * 10) / 10}<small>/${ev.tot}</small></b><small>notes</small></div>` : `<div><span>${I('target', 18)}</span><b>${ev.n}</b><small>${land ? 'landings' : 'prompts'}</small></div>`;
      h += `<div class="rstats">${ptsTile}<div><span>${I(land ? 'metro' : 'clock', 18)}</span><b>${spd}</b><small>${land ? 'off the beat' : 'per note'}</small></div><div><span class="fl">${I('flame', 18)}</span><b>${S.streak || 0}</b><small>day streak</small></div></div>`;
      const crs = main.credits; if (ev.timed && crs) h += `<div class="card rcred">${[['full', 'check'], ['half', 'half'], ['zero', 'x']].map(([k, ic]) => `<span class="cr-${k}" data-k="${k}">${I(ic, 18)}<b>${crs[k]}</b></span>`).join('')}</div>`;
      // per-shape accuracy
      const atts = CT.log.all().filter(r => r.s === s.id), byU = {};
      atts.forEach(r => { if (!r.u || r.u === 'ALL') return; const b = byU[r.u] = byU[r.u] || { ok: 0, n: 0 }; if (r.pts != null) { b.ok += r.pts; b.n += r.n || 1; } else if (r.d === 'find') { b.ok += r.n; b.n += r.n + (r.e || 0); } else { b.ok += r.c ? 1 : 0; b.n += 1; } });
      const us = CT.UNITS.filter(u => byU[u.id]);
      if (us.length > 1) h += `<div class="card rbars"><div class="caps tiny vert">Shapes</div>${us.map(u => { const a = byU[u.id].ok / Math.max(1, byU[u.id].n); return `<div class="rb"><div class="rbt"><i style="height:${Math.round(a * 100)}%;background:${a >= st.accPct / 100 ? 'var(--acc)' : 'var(--R)'}"></i></div><span>${u.shapes.join('+')}</span></div>`; }).join('')}</div>`;
      if (main.recentPass != null && ev.valid && main.spec.kind !== 'task' && !main.mastered) h += `<div class="card rrow"><span class="grow">Passes in a row</span><span class="bigpips">${Array.from({ length: main.need || st.sessionsNeeded }, (_, i) => `<i class="${i < main.recentPass ? 'p' : ''}"></i>`).join('')}</span></div>`;
      if (main.mastered && s.cfg.gated) {
        let nx = '';
        if (main.spec.kind === 'task') { const fs = CT.screenFrontier(prog); if (fs) nx = K.seqGlyph(CT.stepDef(fs.stepKey).tasks, 'major', 26); }
        h += `<div class="card unl">${I('unlock', 22)}<b class="grow">${main.spec.kind === 'task' ? 'Unlocked' : 'Mastered'}</b>${nx}</div>`;
      }
      if (main.tierUp != null) h += `<div class="card rrow">${I('metro', 18)}<span class="grow">Tempo up</span><b>${CT.tempoFor(st.style, main.spec.rung || CT.stepDef(main.stepKey).rung, main.tierUp, st.tempoAdj)} bpm</b></div>`;
      if (ev.valid && !ev.pass && !main.unscored) { const why = ev.note === 'speed' ? K.pill('clock', 'Under ' + ((st.speedMs + 500) / 1000).toFixed(1) + ' s') : ev.note === 'timing' ? K.pill('metro', 'Within 170 ms') : ev.note === 'keys' ? K.pill('list', st.minKeys + '+ keys') : K.pill('target', st.accPct + '%'); h += `<div class="rneed"><span class="small">Next time</span>${why}</div>`; }
    }
    const hasNext = s.cfg.kind === 'guided' && (s.cfg.segments[0].unitId === 'ALL' ? CT.screenFrontier(prog) : CT.frontier(prog, st));
    h += `<div class="rbtns">${hasNext ? `<button class="btn primary block" data-act="res-next">${I('play', 18)}${main && main.mastered ? 'Next level' : 'Go again'}</button>` : `<button class="btn primary block" data-act="res-done">${I('check', 18)}Done</button>`}
      <div class="r3"><button class="btn" data-act="res-redo">${I('retry', 20)}<span>Redo</span></button><button class="btn" data-act="res-replay">${I('list', 20)}<span>Same prompts</span></button><button class="btn" data-act="res-done">${I('home', 20)}<span>Home</span></button></div></div>`;
    return h;
  }

  // ------------------------------------------------------------------ calibration
  const GATE_MIN = 0.0015, GATE_MAX = 0.05;
  function gateText() { return 'Note gate ' + (A.settings.gate * 1000).toFixed(1) + '.'; }
  function gateMark(id) { const m = $(id); if (m) m.style.left = CT.levelPct(A.mic.effGate()) + '%'; }
  async function calNoise() {
    ensureAudio(); const el = () => $('#cal1');
    try {
      await A.mic.start(); el().textContent = 'Measuring…'; const floor = await A.mic.measureNoise(1600);
      A.settings.noiseRms = floor;
      A.settings.gate = Math.max(GATE_MIN, Math.min(GATE_MAX, floor * 3));
      if (A.settings.playRms) A.settings.gate = Math.min(A.settings.gate, A.settings.playRms * 0.3);
      A.settings.calibrated = true; CT.saveSettings(A.settings); A.mic.refreshGate();
      A.cal.noise = 'Noise floor ' + (floor * 1000).toFixed(1) + '. ' + gateText(); el().textContent = A.cal.noise; gateMark('#calgate');
    }
    catch (e) { el().textContent = 'Microphone not available: ' + e.message; }
  }
  async function calNote() {
    ensureAudio();
    try { await A.mic.start(); } catch (e) { $('#calnote').textContent = '!'; return; }
    const hits = []; let peak = 0; gateMark('#calgate');
    if ($('#cal2')) $('#cal2').textContent = 'Listening. Play single notes at your normal strength, on low and high strings.';
    const off = A.mic.onNote(n => { hits.push(n.rms); const a = $('#calnote'); if (a) { a.textContent = CT.noteName(n.midi); $('#calcents').textContent = (n.cents > 0 ? '+' : '') + n.cents + '¢'; } });
    const off2 = A.mic.onLevel(r => { peak = Math.max(peak, r); const l = $('#callvl'); if (l) l.style.width = CT.levelPct(r) + '%'; });
    setTimeout(() => {
      off(); off2(); const st = A.settings; let msg;
      if (hits.length >= 2) {
        hits.sort((a, b) => a - b); const play = hits[Math.floor(hits.length / 2)];
        st.playRms = play;
        // gate sits well under your playing level and above the room
        const want = Math.max((st.noiseRms || 0) * 2, Math.min(st.gate, play * 0.25));
        st.gate = Math.max(GATE_MIN, Math.min(want, GATE_MAX, play * 0.4));
        st.calibrated = true; CT.saveSettings(st); A.mic.refreshGate();
        msg = 'Heard ' + hits.length + ' notes. Playing level ' + (play * 1000).toFixed(0) + '. ' + gateText();
      } else if (peak > 0) {
        // sound reached the mic but no notes registered: drop the gate under what was heard
        st.playRms = peak; st.gate = Math.max(GATE_MIN, Math.min(st.gate, peak * 0.2)); CT.saveSettings(st); A.mic.refreshGate();
        msg = hits.length ? 'Only one note heard. Gate lowered to ' + (st.gate * 1000).toFixed(1) + '. Run this again.' : 'No notes heard. Gate lowered to ' + (st.gate * 1000).toFixed(1) + '. Move the phone closer to the sound hole and run this again.';
      } else msg = 'The mic sent no sound. Check Safari microphone permission.';
      A.cal.note = msg; if ($('#cal2')) $('#cal2').textContent = msg; gateMark('#calgate');
    }, 10000);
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
    const sess = {}, tempo = (A.sheet && A.sheet.type === 'style' && A.sheet.where === 'free') ? freeBpm() : CT.tempoFor(st.style, 3, 2, st.tempoAdj), spb = 60 / tempo; let t = A.ctx.currentTime + 0.2, bar = 0, loop = null, bi = 0;
    const tick = () => {
      while (t < A.ctx.currentTime + 0.5) {
        if (!loop || bi >= loop.bars) { loop = CT.buildLoop({ rung: 3, quality: 'major', key: Math.floor(Math.random() * 12), richness: st.richness, variety: 2, sess }); bi = 0; loop.chords.forEach((c, i) => { c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0); }); }
        let ci = 0; loop.chords.forEach((c, i) => { if (bi >= c.startBar) ci = i; });
        const c = loop.chords[ci], nx = loop.chords[Math.min(ci + 1, loop.chords.length - 1)];
        A.band.scheduleBar({ t0: t, spb, chord: c, next: bi + 1 >= loop.bars ? loop.chords[0] : (loop.chords[ci + 1] && bi + 1 >= loop.chords[ci + 1].startBar ? loop.chords[ci + 1] : c), barIn: bi - c.startBar, chordBarsLeft: c.bars - (bi - c.startBar), swing: st.swing >= 0 ? st.swing : CT.STYLES[st.style].swing, sustain: c.land && bi === c.startBar, walking: Math.random() < 0.6, brush: Math.random() < 0.2 });
        t += 4 * spb; bi++;
      }
    };
    const demo = A.demo = { timer: setInterval(tick, 50) }; tick();
    setTimeout(() => { if (A.demo === demo) { demoBand(); if (A.sheet && A.sheet.type === 'style') renderSheet(); } }, 24000);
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
    if (cfg.input === 'self' && cfg.segments.some(sg => { const sp = sg.spec || CT.stepDef(sg.stepKey) || {}; return sp.mode !== 'screen' && sp.track !== 'screen'; })) cfg.input = 'mic';
    A.tab = cfg.kind === 'free' ? 'free' : 'practice'; startSession(cfg);
  }
  function coachSeen(k) { const m = Object.assign({}, A.settings.coachSeen || {}); m[k] = 1; setS('coachSeen', m); }
  function withCoach(k, run) {
    if (!k || (A.settings.coachSeen || {})[k]) return run();
    showSheet({ type: 'coach', k, page: 0, then: 'start', run });
  }
  function startStep(u, k, n) {
    if (u === 'ALL') return startScreen(n, k);
    const s = CT.stepDef(k);
    startSession({ kind: 'guided', title: CT.unitById(u).name + ' · ' + s.title, quality: A.settings.quality, style: A.settings.style, input: 'mic', gated: true, segments: [{ unitId: u, stepKey: k, sec: 36000, count: n, role: 'main', title: s.title }] });
  }
  function onClick(e) {
    const el = e.target.closest('[data-act]'); if (!el) {
      const hit = e.target.closest && e.target.closest('.hit'); return;
    }
    const act = el.dataset.act, d = el.dataset;
    if (act === 'bg') { if (e.target === el) closeSheet(); return; }
    if (act.startsWith('so-') && CT.styleUI.click(act, el, styleAPI)) return;
    switch (act) {
      case 'tab': A.tab = d.v; render(); break;
      case 'set': { const v = parseV(d.v); setS(d.k, v); if (d.k === 'theme') applyTheme(); if (d.k === 'micSens' && A.mic) A.mic.refreshGate(); if (d.k === 'quality' || d.k === 'input' || d.k === 'style') { render(); } else render(); break; }
      case 'pick-path': A.pathway = d.v; setS('pathway', d.v); A.tab = 'practice'; A.free.drill = null; render(); $('#view').scrollTop = 0; break;
      case 'home': if (A.session) break; A.result = null; A.pathway = null; A.tab = 'practice'; A.free.drill = null; closeSheet(); render(); $('#view').scrollTop = 0; break;
      case 'change-path': A.pathway = null; A.sheet = null; renderSheet(); render(); break;
      case 'revert': revertGroup(d.g); render(); break;
      case 'toggle': setS(d.k, !getS(d.k)); if (A.sheet) renderSheet(); render(); break;
      case 'unit': A.unitSel = d.u; render(); break;
      case 'open-step': showSheet({ type: 'step', u: d.u, k: d.k, count: A.settings.promptCount }); break;
      case 'close-sheet': closeSheet(); break;
      case 'style-opts': openStyleOpts(); break;
      case 'start-guitar': startGuitar(A.settings.promptCount); break;
      case 'start-screen': { const fs = CT.screenFrontier(CT.progressStore.get()); withCoach(fs && fs.stepKey, () => startScreen(A.settings.promptCount)); break; }
      case 'step-count': A.sheet.count = +d.v; renderSheet(); break;
      case 'free-task': A.free.task = d.v; render(); break;
      case 'count-step': { const i = COUNTS.indexOf(A.settings.promptCount), j = Math.max(0, Math.min(COUNTS.length - 1, (i < 0 ? 1 : i) + (+d.dir))); setS('promptCount', COUNTS[j]); render(); break; }
      case 'sheet-count': { const i = COUNTS.indexOf(A.sheet.count || A.settings.promptCount), j = Math.max(0, Math.min(COUNTS.length - 1, (i < 0 ? 1 : i) + (+d.dir))); A.sheet.count = COUNTS[j]; renderSheet(); break; }
      case 'coach': showSheet({ type: 'coach', k: d.k, page: 0 }); break;
      case 'coach-page': A.sheet.page = +d.v; renderSheet(); break;
      case 'coach-go': { const sh = A.sheet; A.sheet = null; renderSheet(); if (sh && sh.then === 'start') { coachSeen(sh.k); sh.run(); } else if (sh && sh.then === 'resume' && A.session) A.session.resume(); break; }
      case 's-help': if (A.session) { A.session.pause(); showSheet({ type: 'coach', k: d.k, page: 0, then: 'resume' }); } break;
      case 'start-step-now': { const u = d.u, k = d.k; withCoach(k, () => startStep(u, k, A.settings.promptCount)); break; }
      case 'start-step': {
        const n = A.sheet && A.sheet.count || A.settings.promptCount;
        A.sheet = null; renderSheet(); const u = d.u, k = d.k;
        withCoach(k, () => startStep(u, k, n)); break;
      }
      case 'open-in-free': { A.sheet = null; renderSheet(); const s = CT.stepDef(d.k); A.free.unit = d.u; A.free.drill = s.kind === 'task' ? 'find' : s.kind === 'land' ? 'land' : s.kind === 'degree' ? (s.mode === 'screen' ? 'find' : 'call') : s.kind === 'name' ? 'name' : s.kind === 'build' ? 'build' : 'sweep'; if (s.degs) A.free.degs = s.degs.slice(); if (s.kind === 'task') { A.free.task = s.key; } if (s.kind === 'land') { A.free.rung = s.rung; A.free.plan = s.plan; A.free.deg = s.deg || '3'; } A.tab = 'free'; render(); break; }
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
      case 'export-json': { const t = CT.exportAll(); if (!download('targetnote-export.json', t, 'application/json')) showSheet({ type: 'text', title: 'Export', sub: 'Copy this and keep it somewhere safe.', text: t, readonly: true, filename: 'targetnote-export.json' }); else showSheet({ type: 'text', title: 'Export', sub: 'Saved as a file. The text is here too, if you want to copy it.', text: t, readonly: true, filename: 'targetnote-export.json' }); break; }
      case 'export-csv': { const t = CT.exportCSV(); showSheet({ type: 'text', title: 'CSV export', sub: 'One row per attempt.', text: t, readonly: true, filename: 'targetnote-log.csv' }); break; }
      case 'import': showSheet({ type: 'text', title: 'Import', sub: 'Paste a targetnote JSON export. It replaces what is here.', text: '', import: true }); break;
      case 'do-import': { try { CT.importAll($('#txt').value); A.settings = CT.settings(); applyTheme(); A.sheet = null; renderSheet(); render(); } catch (err) { alert('Could not import: ' + err.message); } break; }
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
      case 'res-done': A.result = null; A.tab = A.returnTab || A.tab; render(); break;
      case 'res-redo': { const id = A.result.session.id; A.result = null; redoFrom(id, false); break; }
      case 'res-replay': { const id = A.result.session.id; A.result = null; redoFrom(id, true); break; }
      case 'res-next': { const sc = A.result.session.cfg.segments[0]; A.result = null; if (sc.unitId === 'ALL') startScreen(sc.count || A.settings.promptCount); else startGuitar(sc.count || A.settings.promptCount); break; }
    }
  }
  function endSession() { A.session = null; wakeLock(false); audioIdle(); A.tab = A.returnTab || 'practice'; render(); }
  function startOpenMode() {
    const unit = A.free.unit; const u = CT.unitById(unit);
    if (u.shapes.length !== 1) { alert('Open-position practice uses single shapes. Pick C, A, G, E or D in Open practice first.'); return; }
    const cfg = { kind: 'free', title: 'Open position · ' + u.name, quality: A.settings.quality === 'mix' ? 'major' : A.settings.quality, style: A.settings.style, input: 'self', gated: false, open: true, segments: [{ unitId: unit, stepKey: null, spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] }, sec: 36000, count: A.settings.promptCount, role: 'main', title: 'Open shape · ' + u.name }] };
    startSession(cfg);
  }
  // ------------------------------------------------------------------ band options pop-up
  const styleAPI = {
    sheet: () => A.sheet,
    redraw: () => { renderSheet(); if (!A.session) render(); },
    setStyle: id => setS('style', id),
    defaultBpm: id => freeDefaultBpm(id),
    tempoChanged: () => { },
    demoOn: () => !!A.demo,
    demo: on => { if (!!A.demo !== on) demoBand(); },
    warmGuitar: () => { ensureAudio(); CT.loadGuitar(A.ctx).catch(() => { }); }
  };
  function openStyleOpts() {
    const s = A.session;
    if (s) {
      // the band picks up the changes when the session resumes; the paused screen stays underneath
      if (s.status === 'running') s.pause();
      showSheet({ type: 'style', where: 'session', style: s.cfg.style });
    } else showSheet({ type: 'style', where: A.tab === 'free' && A.free.drill === 'land' ? 'free' : 'settings', style: A.settings.style });
  }
  function closeSheet() {
    if (A.sheet && A.sheet.type === 'style' && A.demo) demoBand();
    A.sheet = null; renderSheet(); if (!A.session) render();
  }
  function onInput(e) {
    const el = e.target;
    if (CT.styleUI.input(el, styleAPI)) return;
    if (el.dataset.act !== 'range') return;
    const v = parseFloat(el.value); setS(el.dataset.k, v);
    const f = fmtFor(el.dataset.k), lab = $('#rv-' + el.dataset.k.replace('.', '-')); if (lab) lab.textContent = f ? f(v) : v;
    // a slider moved: show or hide its group's revert button without redrawing the page under the finger
    const top = el.dataset.k.split('.')[0], g = Object.keys(SET_GROUPS).find(x => SET_GROUPS[x].includes(top)), hd = g && $(`h2.shead[data-g="${g}"]`);
    if (hd) hd.outerHTML = head(hd.dataset.title, g);
  }
  function onPointer(e) {
    const hit = e.target.closest && e.target.closest('.hit'); if (!hit || !A.session) return;
    e.preventDefault();
    // sound first so the note starts as the finger lands; right and wrong taps both play
    if (A.settings.fretSound && A.fret) A.fret.play(+hit.dataset.s, +hit.dataset.f);
    A.session.tap(+hit.dataset.s, +hit.dataset.f);
  }
  // Launch splash: a slow C major 7 arpeggio in open position (C on the A string 3rd fret, then open G, B and
  // high E), 400 ms apart. The notes ring until a second after the landing page appears, then fade out over
  // 1.5 s. The ripple starts on the second note. Phones block sound until a tap, so
  // when the audio context can't start by itself the splash shows "Tap to start" and waits for one.
  const SPLASH_ARP = [[1, 3], [3, 0], [4, 0], [5, 0]], SPLASH_GAP = 400, SPLASH_HOLD = 1.0, SPLASH_FADE = 1.5;
  function splashChord() {
    const S = window.tnSplash; S.waiting = true;
    const gtr = CT.loadGuitar ? CT.loadGuitar().catch(() => null) : Promise.resolve(null);
    let begun = false, hintT = null;
    const begin = () => {
      if (begun) return; begun = true;
      ['touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, onTap, true));
      // give the samples a moment if they are still decoding, otherwise the synth pluck plays
      Promise.race([gtr, new Promise(r => setTimeout(r, 700))]).then(() => {
        // notes scheduled on the audio clock so the spacing is exact; the ripple starts with the second one
        const t0 = A.ctx.currentTime + 0.03; A.splashT0 = performance.now() + 30;
        const held = SPLASH_ARP.map(([st, f], i) => A.fret.hold(st, f, t0 + i * SPLASH_GAP / 1000));
        setTimeout(() => S.go(), 30 + SPLASH_GAP);
        A.splashNotes = SPLASH_ARP.map(([st, f]) => CT.OPEN[st] + f);
        // ring on for a second after the landing page appears, then fade to silence over 1.5 s
        const wait = () => { if (!S.done) return setTimeout(wait, 40); A.fret.release(held, A.ctx.currentTime + SPLASH_HOLD, SPLASH_FADE); A.splashRelease = performance.now(); };
        wait();
      });
    };
    let ctxOK = false;
    try { ensureAudio(); ctxOK = true; } catch (e) { }
    if (!ctxOK) { S.go(); return; }
    if (A.ctx.state === 'running') { begin(); return; }
    // the browser may allow it a moment later (desktop); otherwise wait for a tap
    hintT = setTimeout(() => { if (!begun) S.hint(); }, 500);
    function onTap(e) {
      if (begun) return; clearTimeout(hintT);
      if (e && e.cancelable) e.preventDefault();
      ensureAudio(); const p = A.ctx.resume ? A.ctx.resume() : null;
      (p && p.then ? p : Promise.resolve()).then(begin, begin);
    }
    ['touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, onTap, true));
    A.ctx.onstatechange = () => { if (A.ctx.state === 'running' && !begun && !S.started) { clearTimeout(hintT); begin(); } };
  }
  function init() {
    A.settings = CT.settings(); applyTheme();
    document.addEventListener('click', onClick); document.addEventListener('input', onInput);
    document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.act) CT.styleUI.change(e.target, styleAPI); });
    document.addEventListener('pointerdown', onPointer, { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && A.session && A.session.status === 'running') A.session.pause(); });
    window.addEventListener('orientationchange', () => { setTimeout(() => { if (A.session) { A.lastSig = ''; A.session.emit(); } else render(); }, 200); });
    window.addEventListener('resize', () => { if (A.session) { A.lastSig = ''; A.landSig = ''; A.boardSig = ''; A.session.emit(); } });
    window.addEventListener('pagehide', () => CT.log.flush());
    render();
    // download the comping guitar samples right away so guitar is ready the moment it is picked
    // (and for the splash arpeggio)
    if (window.tnSplash && window.tnSplash.shown && !window.tnSplash.started) splashChord();
    else setTimeout(() => { if (CT.loadGuitar) CT.loadGuitar().catch(() => { }); }, 300);
    try { if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { }
  }
  A.render = render; A.endSession = endSession; A.startSession = startSession; A.freeCfg = freeCfg; A.packetCfg = packetCfg; A.ensureAudio = ensureAudio; A.startScreen = startScreen; A.startGuitar = startGuitar;
  CT.app = A;
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})();
