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
      h += `<div class="field"><label>Band</label>${CT.styleUI.summary(st.style, freeBpm())}</div>`;
      h += `<div class="field"><label>Where to land</label>${seg('set', 'timing', [['beat', 'On beat 1'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>`;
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
  function freeDefaultBpm(style) {
    const f = A.free, st = A.settings, unit = f.unit === 'ALL' ? 'C' : f.unit;
    return CT.tempoFor(style || st.style, f.rung, CT.tierOf(CT.progressStore.tiers(), unit, f.rung), st.tempoAdj);
  }
  // Free landing tempo: the style's saved tempo, or the level default
  const freeBpm = style => CT.styleOpts(style || A.settings.style).bpm || freeDefaultBpm(style);
  function freeCfg() {
    const f = A.free, st = A.settings;
    const specs = { find: { kind: 'task', mode: 'screen', tasks: (CT.stepDef(f.task) || CT.stepDef('t3')).tasks, key: f.task }, call: { kind: 'degree', mode: 'play' }, both: { kind: 'degree', mode: 'both' }, name: { kind: 'name', mode: 'screen' }, build: { kind: 'build', mode: 'screen' }, sweep: { kind: 'sweep', mode: 'play' }, land: { kind: 'land', mode: 'play', rung: f.rung, plan: f.plan, deg: f.deg } };
    const drill = f.drill || 'find';
    const spec = Object.assign({ degs: f.degs.length ? f.degs.slice() : ['3'] }, specs[drill]);
    if (drill === 'name' || drill === 'build') spec.degs = ['R', '3', '5'];
    const title = (drill === 'find' ? (CT.stepDef(f.task) || CT.stepDef('t3')).title : DRILLS.find(d => d[0] === drill)[1]) + (drill === 'land' ? ' · ' + CT.RUNG_NAME[f.rung] : '');
    const scr = screenDrill(drill), unitId = (!scr && f.unit === 'ALL') ? 'C' : f.unit;
    return { kind: 'free', title, quality: f.quality, style: st.style, input: scr ? 'self' : st.input, gated: false, tempo: drill === 'land' ? freeBpm() : undefined, segments: [{ unitId, stepKey: null, spec, sec: 36000, count: f.count || 20, role: 'main', title }] };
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
      <div class="field"><label>Mic sensitivity</label>${seg('set', 'micSens', [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['max', 'Max']], st.micSens)}</div><div class="small">Raise it if soft notes are missed. Lower it if the mic picks up notes you did not play.</div>
      ${range('micOffsetMs', 'Timing offset', -150, 250, 5, RANGEFMT.micOffsetMs)}
      <div class="field"><label>Backing keys while the mic is on</label>${seg('set', 'keysWithMic', [['on', 'Full'], ['quiet', 'Quiet'], ['off', 'Muted']], st.keysWithMic)}</div>
      ${sw('strictOctave', 'Strict octave', 'Landings must fall within the position pitch range; sweeps must match octave')}</div>`;
    h += `<h2>Practice</h2><div class="card"><div class="field" style="margin-top:0"><label>Default chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>
      <div class="field"><label>Prompts per session</label>${seg('set', 'promptCount', COUNTS.map(c => [c, String(c)]), st.promptCount)}</div>
      <div class="field"><label>Key order</label>${seg('set', 'keyOrder', [['random', 'Random'], ['fifths', 'Circle of 5ths'], ['chromatic', 'Chromatic']], st.keyOrder)}</div>
      ${sw('showRoots', 'Show roots as anchors', 'Roots appear on the diagram while you hunt for 3rds and 5ths')}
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
      <div class="field"><label>Feel and instruments</label>${CT.styleUI.summary(st.style)}</div>
      ${range('tempoAdj', 'Guided steps: tempo offset from each level', -40, 40, 1, RANGEFMT.tempoAdj)}${range('swing', 'Swing', -1, 1, 0.05, RANGEFMT.swing)}
      ${['drums', 'bass', 'keys'].map(k => `<div class="field"><label>${k === 'keys' ? 'Comping' : k[0].toUpperCase() + k.slice(1)} level</label><input type="range" data-act="range" data-k="levels.${k}" min="0" max="1" step="0.05" value="${st.levels[k]}"></div>`).join('')}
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
    if (sh.type === 'style') return CT.styleUI.html(sh, styleAPI);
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
    s.start().then(() => { A.mic.onLevel(rms => { const el = $('#lvl'); if (el) el.style.width = CT.levelPct(rms) + '%'; }); s.emit(); });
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
    if (v.kind === 'land') return mic ? 'Play each target as it reaches the green line.' : 'Play each target as it reaches the green line, then tap Landed it or Missed.';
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
    if (snap.jam) tgt = `<div class="target"><div class="big">Jam</div><div class="small">Free play. Nothing is scored.</div></div>`;
    else if (snap.countIn) tgt = `<div class="target"><div class="big">Count-in</div><div class="small">${snap.tempo} bpm</div></div>`;
    else if (nt) {
      const q = nt.chord.third === 3 ? 'minor' : 'major';
      tgt = nt.hidden ? `<div class="target"><div class="big" style="color:var(--dim)">Target coming…</div><div class="small">Called two beats before the chord</div></div>` : `<div class="target"><div class="big" style="color:${DEGCOL[nt.deg]}">${CT.degWord(nt.deg, q)} of ${esc(nt.chord.name)}</div><div class="small">${A.settings.timing === 'anticip' ? 'Land it on the "and" of 4' : A.settings.timing === 'either' ? 'On beat 1, or the "and" of 4' : 'Land it on beat 1'}</div></div>`;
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
    root.innerHTML = `<div class="sess"><div class="shead"><button class="iconbtn" data-act="s-pause" aria-label="Pause"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button><div class="st">${role}${esc(seg.title || spec.title || '')}</div>${land ? `<button class="iconbtn gearbtn" data-act="style-opts" aria-label="Band options">${CT.styleUI.IC.gear}</button>` : ''}<div id="timer">${timerText(v, s)}</div></div><div class="budget"><i id="budget" style="width:${budgetPct(v, s)}%"></i></div>
      <div class="lcol"><div class="prompt">${v.notice && v.status !== 'paused' ? `<div class="notice">${esc(v.notice)}</div>` : ''}<div class="sub">${esc(v.sub || (v.pl ? v.pl.label + ' · ' + v.pl.shapeLabel : ''))}</div><div class="big">${esc(v.text || (land ? (v.kind === 'jam' ? 'Jam' : 'Land on the beat') : ''))}</div>${v.status !== 'paused' && !v.countdown ? `<div class="help">${esc(helpText(v, s, spec))}</div>` : ''}${v.task && v.task.order.length > 1 ? `<div class="phases">${v.task.labels.map((l, i) => `<span class="ph${i < v.task.idx ? ' d' : i === v.task.idx ? ' on' : ''}">${i < v.task.idx ? '✓ ' : ''}${l}</span>`).join('')}</div>` : ''}</div>${land && !wide ? '' : `<div class="ctl-slot">${ctl}</div>`}</div>
      <div class="rcol"><div class="boardwrap" id="boardbox">${boardHTML(v, s)}</div>${land && !wide ? `<div class="controls">${ctl}</div>` : ''}</div>${ov}</div>`;
    if (land) { A.landSig = ''; A.staffSig = ''; updateLand(); }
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
    updateStaff(s);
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
    cfg.input = A.settings.input === 'self' ? 'self' : cfg.input;
    A.tab = cfg.kind === 'free' ? 'free' : 'practice'; startSession(cfg);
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
      case 'set': { const v = parseV(d.v); setS(d.k, v); if (d.k === 'micSens' && A.mic) A.mic.refreshGate(); if (d.k === 'quality' || d.k === 'input' || d.k === 'style') { render(); } else render(); break; }
      case 'pick-path': A.pathway = d.v; setS('pathway', d.v); A.tab = 'practice'; A.free.drill = null; render(); $('#view').scrollTop = 0; break;
      case 'change-path': A.pathway = null; A.sheet = null; renderSheet(); render(); break;
      case 'toggle': setS(d.k, !getS(d.k)); if (A.sheet) renderSheet(); render(); break;
      case 'unit': A.unitSel = d.u; render(); break;
      case 'open-step': showSheet({ type: 'step', u: d.u, k: d.k, count: A.settings.promptCount }); break;
      case 'close-sheet': closeSheet(); break;
      case 'style-opts': openStyleOpts(); break;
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
      case 'res-done': A.result = null; A.tab = A.returnTab || A.tab; render(); break;
      case 'res-redo': { const id = A.result.session.id; A.result = null; redoFrom(id, false); break; }
      case 'res-replay': { const id = A.result.session.id; A.result = null; redoFrom(id, true); break; }
      case 'res-next': { const sc = A.result.session.cfg.segments[0]; A.result = null; if (sc.unitId === 'ALL') startScreen(sc.count || A.settings.promptCount); else startGuitar(sc.count || A.settings.promptCount); break; }
    }
  }
  function endSession() { A.session = null; wakeLock(false); A.tab = A.returnTab || 'practice'; render(); }
  function startOpenMode() {
    const unit = A.free.unit; const u = CT.unitById(unit);
    if (u.shapes.length !== 1) { alert('Open-position practice uses single shapes. Pick C, A, G, E or D in Free practice first.'); return; }
    const cfg = { kind: 'free', title: 'Open position · ' + u.name, quality: A.settings.quality === 'mix' ? 'major' : A.settings.quality, style: A.settings.style, input: A.settings.input, gated: false, open: true, segments: [{ unitId: unit, stepKey: null, spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] }, sec: 36000, count: A.settings.promptCount, role: 'main', title: 'Open shape · ' + u.name }] };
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
    demo: on => { if (!!A.demo !== on) demoBand(); }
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
  }
  function onPointer(e) {
    const hit = e.target.closest && e.target.closest('.hit'); if (!hit || !A.session) return;
    e.preventDefault(); A.session.tap(+hit.dataset.s, +hit.dataset.f);
  }
  function init() {
    A.settings = CT.settings();
    document.addEventListener('click', onClick); document.addEventListener('input', onInput);
    document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.act) CT.styleUI.change(e.target, styleAPI); });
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
