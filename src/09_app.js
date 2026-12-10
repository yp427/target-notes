'use strict';
(function () {
  const U = CT.ui, { $, $$, esc, DEGCOL, boardSVG, boardOrient, fmtMs, pct, mmss, fmtDate } = U;
  const A = {
    tab: 'practice', settings: CT.settings(), unitSel: null, sheet: null, session: null, ctx: null, mic: null, band: null,
    free: { drill: 'find', task: 't3', degs: ['3'], unit: 'ALL', quality: 'major', minutes: -20, count: 0, rung: 1, plan: 'announced', deg: '3' },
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
  function homeHTML() {
    const st = A.settings, prog = CT.progressStore.get(), f = CT.frontier(prog, st), act = CT.activeStore.get();
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7, speedMs: st.speedMs });
    let h = `<h1>Chord Tones</h1><div class="sub">${S.streak ? S.streak + '-day streak · ' : ''}${S.minutes} min this week</div><div class="sep"></div>`;
    if (act) {
      const seg = act.cfg.segments[act.segIdx] || act.cfg.segments[0];
      h += `<div class="card"><div class="row"><div class="grow"><b>Session paused</b><div class="small">${esc(act.cfg.title || 'Practice')} · segment ${act.segIdx + 1} of ${act.cfg.segments.length}</div></div><button class="btn primary sm" data-act="resume-active">Resume</button><button class="btn sm ghost" data-act="drop-active">✕</button></div></div>`;
    }
    const fs = CT.screenFrontier(prog);
    if (fs) {
      const s0 = CT.stepDef(fs.stepKey), done = CT.SCREEN.filter(x => CT.isMastered(prog, 'ALL', x.key)).length;
      h += `<div class="card hero"><div class="small">SCREEN · LEVEL ${done + 1} OF ${CT.SCREEN.length}</div><div class="big-n" style="font-size:24px;margin:2px 0">${esc(s0.title)}</div><div class="sub">${esc(s0.blurb)}</div>
        <div class="field"><label>Questions</label>${seg('set-screen', 'screenCount', COUNTS.map(c => [c, String(c)]), st.screenCount)}</div>
        <div class="field"><label>Chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>
        <button class="btn primary block" data-act="start-screen">Start ${st.screenCount} questions</button></div>`;
    } else h += `<div class="card hero"><b>All screen levels passed</b><div class="sub">Retake any level below, or use Free practice.</div></div>`;
    if (f) {
      const u = CT.unitById(f.unitId), s = CT.stepDef(f.stepKey), stt = CT.stepStatus(prog, f.unitId, f.stepKey, st);
      h += `<div class="card hero"><div class="small">PLAY · NEXT UP</div><div class="big-n" style="font-size:24px;margin:2px 0">${esc(u.name)} · ${esc(s.title)}</div><div class="sub">${esc(s.blurb)}</div>
        <div class="row" style="margin-top:8px"><span class="small">Clean sessions needed</span><span class="pips">${pips(stt)}</span></div>
        <div class="field"><label>Packet length</label>${seg('set-packet', 'packetMin', [[5, '5 min'], [10, '10 min'], [15, '15 min']], st.packetMin)}</div>
        <div class="row"><div class="grow field" style="margin:0"><label>Input</label>${seg('set', 'input', [['mic', 'Mic'], ['self', 'Self-grade']], st.input)}</div></div>
        <div class="sep"></div><button class="btn primary block" data-act="start-packet">Start ${st.packetMin}-minute packet</button></div>`;
    } else h += `<div class="card hero"><b>Every play step is mastered</b><div class="sub">Use Free practice to keep sharpening, or retake any step below.</div></div>`;
    // path
    const tab = A.pathTab || (fs ? 'screen' : 'play');
    h += `<h2>Path</h2><div class="field">${seg('path-tab', 'v', [['screen', 'Screen'], ['play', 'Play']], tab)}</div>`;
    const sel = A.unitSel || (f ? f.unitId : CT.UNITS[0].id);
    if (tab === 'play') h += `<div class="unitrow">${CT.UNITS.map((u, i) => {
      const unl = CT.unitUnlocked(prog, i, st), up = CT.unitProgress(prog, u.id);
      return `<button class="unit${u.id === sel ? ' on' : ''}${unl ? '' : ' lock'}" data-act="unit" data-u="${u.id}"><b>${u.name}</b><span>${up.coreDone}/${up.coreTotal}${up.advDone ? ' +' + up.advDone : ''}${unl ? '' : ' · locked'}</span><div class="meter"><i style="width:${Math.round(up.core * 100)}%"></i></div></button>`;
    }).join('')}</div>`;
    h += `<div class="card" style="padding:4px 12px">`;
    let lastCat = '';
    (tab === 'play' ? CT.PLAY : CT.SCREEN).forEach(s => {
      const pu = tab === 'play' ? sel : 'ALL';
      const cat = s.cat === 'Land' ? 'Land · ' + CT.RUNG_NAME[s.rung] : s.cat;
      if (tab === 'play' && cat !== lastCat) { h += `<div class="small" style="padding:10px 4px 2px;letter-spacing:.06em">${cat.toUpperCase()}</div>`; lastCat = cat; }
      const t = CT.stepStatus(prog, pu, s.key, st), isF = f && f.unitId === pu && f.stepKey === s.key || (tab === 'screen' && fs && fs.stepKey === s.key);
      const dot = t.mastered ? '<div class="dot m">✓</div>' : (t.unlocked ? `<div class="dot o">${isF ? '▸' : ''}</div>` : '<div class="dot l">·</div>');
      const last = t.last ? (s.track === 'screen' ? `${pct(t.last.acc)} · ${t.last.n} questions` : `${pct(t.last.acc)}${t.last.speed != null ? ' · ' + (s.kind === 'land' ? Math.round(t.last.speed) + ' ms' : fmtMs(t.last.speed)) : ''}`) : '';
      h += `<button class="step" data-act="open-step" data-u="${pu}" data-k="${s.key}">${dot}<div class="grow"><div style="font-weight:600">${esc(s.title)}${t.unlocked && !t.mastered && s.track !== 'screen' ? `<span class="pips">${pips(t)}</span>` : ''}</div>${last ? `<div class="small">${last}</div>` : ''}</div><span class="small">›</span></button>`;
    });
    h += `</div>`;
    return h;
  }
  function pips(t) { let s = ''; for (let i = 0; i < t.need; i++) s += `<i class="${i < t.recentPass ? 'p' : ''}"></i>`; return s; }

  // ------------------------------------------------------------------ FREE
  const DRILLS = [['find', 'Find tasks', 'Roots, 3rds, 5ths, in order, on screen'], ['name', 'Name', 'Call the lit-up note'], ['build', 'Rebuild', 'Tap every chord tone'], ['call', 'Call and response', 'Play a degree on the guitar'], ['both', 'Find, then play', 'Screen plus guitar'], ['sweep', 'Sweeps', 'Low to high and back'], ['land', 'Land on the beat', 'Backing track, one chord to four']];
  function freeHTML() {
    const f = A.free, st = A.settings;
    const multi = ['call', 'both', 'sweep'].indexOf(f.drill) >= 0;
    const scr = screenDrill(f.drill); const eu = (!scr && f.unit === 'ALL') ? 'C' : f.unit;
    const plays = ['call', 'both', 'sweep', 'land'].indexOf(f.drill) >= 0;
    let h = `<h1>Free practice</h1><div class="sub">Anything, in any order. Logged, but it doesn't move the path.</div>`;
    h += `<h2>Drill</h2><div class="card" style="padding:4px 12px">${DRILLS.map(d => `<button class="step" data-act="free-set" data-k="drill" data-v="${d[0]}"><div class="dot${f.drill === d[0] ? ' m' : ''}">${f.drill === d[0] ? '✓' : ''}</div><div class="grow"><div style="font-weight:600">${d[1]}</div><div class="small">${d[2]}</div></div></button>`).join('')}</div>`;
    if (f.drill === 'find') h += `<h2>Task</h2><div class="chips">${CT.SCREEN.map(t => chip('free-task', `data-v="${t.key}"`, esc(t.title), f.task === t.key)).join('')}</div>`;
    h += `<h2>Position</h2><div class="chips">${(scr ? [{ id: 'ALL', name: 'Mixed shapes' }] : []).concat(CT.UNITS).map(u => chip('free-set', `data-k="unit" data-v="${u.id}"`, u.name, eu === u.id)).join('')}</div>`;
    h += `<div class="field"><label>Chord quality</label>${seg('free-set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], f.quality)}</div>`;
    if (multi) h += `<div class="field"><label>Degrees</label><div class="chips">${['R', '3', '5'].map(d => chip('free-deg', `data-v="${d}"`, `<span class="dg-${d}">${d === '3' && f.quality === 'minor' ? '♭3' : d}</span>`, f.degs.indexOf(d) >= 0)).join('')}</div></div>`;
    if (f.drill === 'land') {
      h += `<h2>Backing track</h2><div class="field"><label>Loop</label><div class="chips">${[1, 2, 3, 4].map(r => chip('free-set', `data-k="rung" data-v="${r}"`, CT.RUNG_NAME[r], f.rung === r)).join('')}</div></div>`;
      h += `<div class="field"><label>Targets</label>${seg('free-set', 'plan', [['fixed', 'One degree'], ['announced', 'Announced'], ['live', 'Called live']], f.plan)}</div>`;
      if (f.plan === 'fixed') h += `<div class="field"><label>Degree</label><div class="chips">${['R', '3', '5'].map(d => chip('free-set', `data-k="deg" data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, f.deg === d)).join('')}</div></div>`;
      h += `<div class="field"><label>Style</label><div class="chips">${Object.values(CT.STYLES).map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id)).join('')}</div></div>`;
      h += `<div class="field"><label>Timing</label>${seg('set', 'timing', [['beat', 'On the beat'], ['anticip', 'Anticipate'], ['either', 'Either']], st.timing)}</div>`;
      h += range('tempoAdj', 'Tempo adjust', -20, 30, 1, RANGEFMT.tempoAdj);
      if (f.rung === 1) h += `<div class="field"><label>Loop length</label>${seg('set', 'loopBars', [[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], st.loopBars)}</div>`;
      if (f.rung === 4) h += `<div class="field"><label>Bars per chord</label>${seg('set', 'barsEach', [[1, '1 bar'], [2, '2 bars']], st.barsEach)}</div>`;
    }
    {
      const mins = [[5, '5 min'], [10, '10 min'], [15, '15 min']], cnts = COUNTS.map(c => [-c, c + (scr ? '' : ' prompts')]);
      const opts = f.drill === 'land' ? mins : scr ? cnts : mins.concat(cnts);
      const cur = f.drill === 'land' ? (f.minutes < 0 ? 10 : f.minutes) : scr ? (f.minutes > 0 ? -20 : f.minutes) : f.minutes;
      h += `<h2>Session</h2><div class="field"><label>${scr ? 'Questions' : 'Length'}</label><div class="chips">${opts.map(o => chip('free-set', `data-k="minutes" data-v="${o[0]}"`, o[1], cur === o[0])).join('')}</div></div>`;
    }
    if (plays) h += `<div class="field"><label>Input</label>${seg('set', 'input', [['mic', 'Mic'], ['self', 'Self-grade']], st.input)}</div>`;
    h += `<div class="sep"></div><button class="btn primary block" data-act="free-start">Start</button><div class="sep"></div>`;
    return h;
  }
  function freeCfg() {
    const f = A.free, st = A.settings;
    const specs = { find: { kind: 'task', mode: 'screen', tasks: (CT.stepDef(f.task) || CT.stepDef('t3')).tasks, key: f.task }, call: { kind: 'degree', mode: 'play' }, both: { kind: 'degree', mode: 'both' }, name: { kind: 'name', mode: 'screen' }, build: { kind: 'build', mode: 'screen' }, sweep: { kind: 'sweep', mode: 'play' }, land: { kind: 'land', mode: 'play', rung: f.rung, plan: f.plan, deg: f.deg } };
    const spec = Object.assign({ degs: f.degs.length ? f.degs.slice() : ['3'] }, specs[f.drill]);
    if (f.drill === 'name' || f.drill === 'build') spec.degs = ['R', '3', '5'];
    const title = (f.drill === 'find' ? (CT.stepDef(f.task) || CT.stepDef('t3')).title : DRILLS.find(d => d[0] === f.drill)[1]) + (f.drill === 'land' ? ' · ' + CT.RUNG_NAME[f.rung] : '');
    const scr = screenDrill(f.drill), unitId = (!scr && f.unit === 'ALL') ? 'C' : f.unit;
    if (scr && f.minutes > 0) f.minutes = -20;
    const countMode = f.minutes < 0 && f.drill !== 'land';
    return { kind: 'free', title, quality: f.quality, style: st.style, input: st.input, gated: false, segments: [{ unitId, stepKey: null, spec, sec: countMode ? 3600 : Math.abs(f.minutes) * 60, count: countMode ? -f.minutes : 0, role: 'main', title }] };
  }
  function packetCfg(plan) {
    const st = A.settings;
    const segs = plan.segs.map(s => {
      if (s.stepKey === 'jam') return { unitId: s.unitId, stepKey: 'jam', spec: { kind: 'jam', mode: 'play', rung: 1, plan: 'fixed', deg: 'R' }, sec: s.sec, role: 'jam', title: 'Jam over the backing' };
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
    h += `</div><div class="small" style="margin-top:8px">Green is quick and accurate, red is slow or error-prone. Cells fill in after 3 attempts.</div></div>`;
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
    h += `<h2>Instrument</h2><div class="card"><div class="field" style="margin-top:0"><label>Guitar</label>${seg('set', 'instrument', [['acoustic', 'Acoustic'], ['electric', 'Electric']], st.instrument)}</div><div class="small">Acoustic keeps every position at or below fret ${st.acousticLimit}. Electric goes up to fret ${st.electricLimit}. Positions that touch open strings are left out.</div>${range('electricLimit', 'Electric highest fret', 12, 22, 1)}</div>`;
    h += `<h2>Listening</h2><div class="card"><div class="field" style="margin-top:0"><label>Input</label>${seg('set', 'input', [['mic', 'Microphone'], ['self', 'Self-grade']], st.input)}</div>
      <button class="btn block" data-act="calibrate">Calibrate microphone</button><div class="small" style="margin-top:8px">${st.calibrated ? 'Calibrated. Use headphones for the backing track so the mic hears only your guitar.' : 'Run the calibration once, with the guitar plugged in or the phone near the guitar.'}</div>
      ${range('micOffsetMs', 'Timing offset', -150, 250, 5, RANGEFMT.micOffsetMs)}
      <div class="field"><label>Backing keys while the mic is on</label>${seg('set', 'keysWithMic', [['on', 'Full'], ['quiet', 'Quiet'], ['off', 'Muted']], st.keysWithMic)}</div>
      ${sw('strictOctave', 'Strict octave', 'Landings must fall within the position pitch range; sweeps must match octave')}</div>`;
    h += `<h2>Practice</h2><div class="card"><div class="field" style="margin-top:0"><label>Default chord quality</label>${seg('set', 'quality', [['major', 'Major'], ['minor', 'Minor'], ['mix', 'Mix']], st.quality)}</div>
      <div class="field"><label>Packet length</label>${seg('set-packet', 'packetMin', [[5, '5 min'], [10, '10 min'], [15, '15 min']], st.packetMin)}</div>
      <div class="field"><label>Key order</label>${seg('set', 'keyOrder', [['random', 'Random'], ['fifths', 'Circle of 5ths'], ['chromatic', 'Chromatic']], st.keyOrder)}</div>
      ${sw('showRoots', 'Show roots as anchors', 'Roots appear on the diagram while you hunt for 3rds and 5ths')}
      <div class="field"><label>Landing hints</label>${seg('set', 'hintLevel', [[0, 'Off'], [1, 'Early steps'], [2, 'Always']], st.hintLevel)}</div>
      ${sw('stayInPosition', 'Stay in position on chord changes', 'Off: the diagram follows each chord')}
      ${sw('countIn', 'Count-in bar before backing tracks')}${sw('metronomeCall', 'Click during call and response')}${sw('wakeLock', 'Keep the screen awake in sessions')}</div>`;
    h += `<h2>Mastery</h2><div class="card">${range('accPct', 'Accuracy needed', 70, 100, 1, RANGEFMT.accPct)}${range('speedMs', 'Speed per target', 1000, 4000, 100, RANGEFMT.speedMs)}
      <div class="field"><label>Clean sessions in a row</label>${seg('set', 'sessionsNeeded', [[1, '1'], [2, '2'], [3, '3']], st.sessionsNeeded)}</div>
      <div class="field"><label>Keys per session</label>${seg('set', 'minKeys', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], st.minKeys)}</div>
      <div class="small">Play steps allow an extra half second for the guitar. Landings must fall within 170 ms of the beat on average.</div></div>`;
    h += `<h2>Landings</h2><div class="card"><div class="field" style="margin-top:0"><label>Timing target</label>${seg('set', 'timing', [['beat', 'On the beat'], ['anticip', 'Anticipate'], ['either', 'Either']], st.timing)}</div>
      <div class="small">Anticipate means landing on the swung "and" of beat 4 before the chord and letting the note ring into beat 1.</div>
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
      const min = sh.min || st.packetMin;
      let h = `<div class="sheet"><h3>${esc(s.title)}</h3><div class="sub">${esc(u.name)} · ${esc(s.blurb)}</div><div class="hr"></div>`;
      if (s.track === 'screen') {
        h += `<div class="small">To pass: finish a set with ${st.accPct}% tap accuracy or better. No timer. Passing unlocks the next level. Any level can be retaken.</div>`;
        if (e.sessions.length) h += `<div style="margin-top:10px">${e.sessions.slice(-4).reverse().map(x => `<div class="row small" style="padding:3px 0"><span class="grow">${fmtDate(x.ts)}</span><span>${x.n} questions</span><span style="min-width:48px;text-align:right">${pct(x.acc)}</span></div>`).join('')}</div>`;
        h += `<div class="field"><label>Questions</label>${seg('step-count', 'c', COUNTS.map(c => [c, String(c)]), sh.count)}</div>`;
        if (t.unlocked) h += `<button class="btn primary block" data-act="start-step" data-u="ALL" data-k="${sh.k}">${t.mastered ? 'Retake' : 'Start'}</button>`;
        else h += `<div class="notice">Locked until the level before it is passed.</div><button class="btn block" data-act="open-in-free" data-u="ALL" data-k="${sh.k}">Try it in Free mode</button>`;
        h += `<div class="sep"></div><button class="btn block ghost" data-act="close-sheet">Close</button></div>`; return h;
      }
      h += `<div class="small">To master: ${st.sessionsNeeded} sessions in a row with ${st.accPct}% accuracy, ${s.kind === 'land' ? 'landing within 170 ms of the beat' : 'under ' + (st.speedMs / 1000).toFixed(1) + ' s per target'}, covering at least ${st.minKeys} keys.</div>`;
      if (e.sessions.length) h += `<div style="margin-top:10px">${e.sessions.slice(-4).reverse().map(x => `<div class="row small" style="padding:3px 0"><span class="grow">${fmtDate(x.ts)}</span><span>${pct(x.acc)}</span><span style="min-width:62px;text-align:right">${x.speed == null ? '' : (s.kind === 'land' ? Math.round(x.speed) + ' ms' : fmtMs(x.speed))}</span><span class="pill ${x.pass ? 'ok' : ''}">${x.pass ? 'clean' : 'not yet'}</span></div>`).join('')}</div>`;
      if (s.kind === 'land') { const tier = CT.tierOf(CT.progressStore.tiers(), sh.u, s.rung); h += `<div class="small" style="margin-top:8px">Tempo level ${tier + 1} of 5: ${CT.tempoFor(st.style, s.rung, tier, st.tempoAdj)} bpm in ${CT.STYLES[st.style].name}. It rises after each clean session.</div>`; }
      h += `<div class="field"><label>Length</label>${seg('step-min', 'm', [[5, '5 min'], [10, '10 min'], [15, '15 min']], min)}</div>`;
      if (t.unlocked) h += `<button class="btn primary block" data-act="start-step" data-u="${sh.u}" data-k="${sh.k}">${t.mastered ? 'Retake' : 'Practice'} this step</button>`;
      else h += `<div class="notice">Locked until the step before it is mastered.</div><button class="btn block" data-act="open-in-free" data-u="${sh.u}" data-k="${sh.k}">Practice it in Free mode</button>`;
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
      ctl += v.selfGrade ? `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Got it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>` : micRow(v);
    } else if (land) ctl = '<div id="landpanel"></div>';
    else if (v.phase === 'play' || (spec.mode === 'play')) {
      ctl = `<div class="fb ${v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : ''}">${v.feedback ? esc(v.feedback.text) : ''}</div>` + (v.selfGrade ? `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Got it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>` : micRow(v));
    } else ctl = `<div class="fb ${v.feedback ? (v.feedback.ok ? 'ok' : 'bad') : ''}">${v.feedback ? esc(v.feedback.text) : ''}</div><div class="row" style="justify-content:center"><button class="btn sm ghost" data-act="reveal">Show me</button></div>`;
    const role = v.role === 'review' ? '<span class="pill warn">review</span> ' : v.role === 'jam' ? '<span class="pill">jam</span> ' : '';
    let ov = '';
    if (v.status === 'paused') ov = `<div class="ov"><div class="big-n">Paused</div>${v.notice ? `<div class="notice">${esc(v.notice)}</div>` : ''}<button class="btn primary" data-act="s-resume">Resume</button><button class="btn" data-act="s-finish">Finish now and score it</button><button class="btn" data-act="s-save">Save partial and leave</button><button class="btn bad ghost" data-act="s-discard">Discard session</button></div>`;
    else if (v.countdown) ov = `<div class="ov"><div class="num">${v.countdown}</div><div class="sub">Ready</div></div>`;
    else if (v.transition) ov = `<div class="ov"><div class="sub">Next</div><div class="big-n" style="font-size:26px">${esc(v.transition)}</div></div>`;
    root.innerHTML = `<div class="sess"><div class="shead"><button class="iconbtn" data-act="s-pause" aria-label="Pause"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button><div class="st">${role}${esc(seg.title || spec.title || '')}</div><div id="timer">${timerText(v, s)}</div></div><div class="budget"><i id="budget" style="width:${budgetPct(v, s)}%"></i></div>
      <div class="lcol"><div class="prompt">${v.notice && v.status !== 'paused' ? `<div class="notice">${esc(v.notice)}</div>` : ''}<div class="sub">${esc(v.sub || (v.pl ? v.pl.label + ' · ' + v.pl.shapeLabel : ''))}</div><div class="big">${esc(v.text || (land ? (v.kind === 'jam' ? 'Jam' : 'Land on the beat') : ''))}</div>${v.task && v.task.order.length > 1 ? `<div class="phases">${v.task.labels.map((l, i) => `<span class="ph${i < v.task.idx ? ' d' : i === v.task.idx ? ' on' : ''}">${i < v.task.idx ? '✓ ' : ''}${l}</span>`).join('')}</div>` : ''}</div>${land && !wide ? '' : `<div class="ctl-slot">${ctl}</div>`}</div>
      <div class="rcol"><div class="boardwrap" id="boardbox">${boardHTML(v, s)}</div>${land && !wide ? `<div class="controls">${ctl}</div>` : ''}</div>${ov}</div>`;
    if (land) { A.landSig = ''; A.boardSig = ''; updateLand(); }
  }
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
    let h = `<h1>${s.cfg.segments[0].unitId === 'ALL' ? 'Set done' : s.cfg.kind === 'guided' ? 'Packet done' : 'Session done'}</h1><div class="sub">${esc(s.cfg.title || '')} · ${Math.round(s.activeMs / 60000 * 10) / 10} min of practice</div><div class="sep"></div>`;
    R.results.forEach(r => {
      if (r.jam) { h += `<div class="card"><b>${esc(r.title)}</b><div class="small">${Math.round(r.sec / 60 * 10) / 10} min of free play logged.</div></div>`; return; }
      const ev = r.ev;
      const chipc = !ev.valid ? '<span class="pill warn">too short to score</span>' : ev.pass ? '<span class="pill ok">clean</span>' : '<span class="pill">not yet</span>';
      let line = '';
      if (ev.valid) {
        line = `<div class="grid4" style="margin-top:8px"><div class="stat"><div class="l">${r.spec.kind === 'land' ? 'On target' : 'Accuracy'}</div><div class="big-n">${pct(ev.acc)}</div></div><div class="stat"><div class="l">${ev.speedKind === 'off' ? 'Timing' : 'Response'}</div><div class="big-n">${ev.speed == null ? '–' : ev.speedKind === 'off' ? Math.round(ev.speed) + ' ms' : fmtMs(ev.speed)}</div></div></div>`;
        if (!ev.pass) line += `<div class="small" style="margin-top:8px">${ev.note === 'accuracy' ? 'Accuracy needs to reach ' + st.accPct + '%.' : ev.note === 'speed' ? 'Aim for under ' + (st.speedMs / 1000).toFixed(1) + ' s per target.' : ev.note === 'timing' ? 'Landings need to sit within 170 ms of the beat.' : ev.note === 'keys' ? 'Cover at least ' + st.minKeys + ' keys in one session (this one covered ' + ev.keys + ').' : ''}</div>`;
      } else line = `<div class="small" style="margin-top:6px">${ev.n} attempts logged. A set needs at least 10 questions to count.</div>`;
      if (r.mastered) line += `<div class="notice" style="margin-top:8px;background:#0f3b30;color:var(--acc)">Step mastered</div>`;
      else if (r.recentPass != null && ev.valid) line += `<div class="small" style="margin-top:8px">${r.spec.kind === 'task' ? 'Pass the set to unlock the next level.' : 'Clean sessions in a row: ' + r.recentPass + ' of ' + (r.need || st.sessionsNeeded)}</div>`;
      if (r.tierUp != null) line += `<div class="small" style="margin-top:4px;color:var(--acc)">Tempo level up: next time at ${CT.tempoFor(st.style, r.spec.rung || CT.stepDef(r.stepKey).rung, r.tierUp, st.tempoAdj)} bpm.</div>`;
      h += `<div class="card"><div class="row"><div class="grow"><b>${esc(r.title)}</b><div class="small">${unitName(r.unitId)}${r.role === 'review' ? ' · review' : ''}</div></div>${chipc}</div>${line}</div>`;
    });
    h += `<button class="btn primary block" data-act="res-done">Done</button><div class="sep"></div><div class="row"><button class="btn grow" data-act="res-redo">Redo same setup</button><button class="btn grow" data-act="res-replay">Same prompts</button></div>`;
    if (s.cfg.kind === 'guided' && (s.cfg.segments[0].unitId === 'ALL' ? CT.screenFrontier(CT.progressStore.get()) : CT.frontier(CT.progressStore.get(), st))) h += `<div class="sep"></div><button class="btn block" data-act="res-next">${s.cfg.segments[0].unitId === 'ALL' ? 'Next set' : 'Next packet'}</button>`;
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
  function startPacket(minutes, unitOverride) {
    const prog = CT.progressStore.get(), plan = CT.planPacket(prog, A.settings, minutes, unitOverride);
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
      case 'set-packet': setS('packetMin', +d.v); render(); break;
      case 'toggle': setS(d.k, !getS(d.k)); if (A.sheet) renderSheet(); render(); break;
      case 'unit': A.unitSel = d.u; render(); break;
      case 'open-step': showSheet({ type: 'step', u: d.u, k: d.k, min: A.settings.packetMin, count: A.settings.screenCount }); break;
      case 'step-min': A.sheet.min = +d.v; renderSheet(); break;
      case 'close-sheet': A.sheet = null; renderSheet(); break;
      case 'start-packet': startPacket(A.settings.packetMin); break;
      case 'start-screen': startScreen(A.settings.screenCount); break;
      case 'set-screen': setS('screenCount', +d.v); render(); break;
      case 'path-tab': A.pathTab = d.v; render(); break;
      case 'step-count': A.sheet.count = +d.v; renderSheet(); break;
      case 'free-task': A.free.task = d.v; render(); break;
      case 'start-step': {
        if (d.u === 'ALL') { const n = A.sheet && A.sheet.count || A.settings.screenCount; A.sheet = null; renderSheet(); startScreen(n, d.k); break; }
        const s = CT.stepDef(d.k), min = A.sheet ? A.sheet.min : A.settings.packetMin; A.sheet = null; renderSheet();
        const prog = CT.progressStore.get(); const rev = null;
        const cfg = { kind: 'guided', title: CT.unitById(d.u).name + ' · ' + s.title, quality: A.settings.quality, style: A.settings.style, input: A.settings.input, gated: true, segments: [{ unitId: d.u, stepKey: d.k, sec: min * 60, role: 'main', title: s.title }] };
        startSession(cfg); break;
      }
      case 'open-in-free': { A.sheet = null; renderSheet(); const s = CT.stepDef(d.k); A.free.unit = d.u; A.free.drill = s.kind === 'task' ? 'find' : s.kind === 'land' ? 'land' : s.kind === 'degree' ? (s.mode === 'screen' ? 'find' : s.mode === 'play' ? 'call' : 'both') : s.kind === 'name' ? 'name' : s.kind === 'build' ? 'build' : 'sweep'; if (s.degs) A.free.degs = s.degs.slice(); if (s.kind === 'task') { A.free.task = s.key; A.free.minutes = -A.settings.screenCount; } if (s.kind === 'land') { A.free.rung = s.rung; A.free.plan = s.plan; A.free.deg = s.deg || '3'; } A.tab = 'free'; render(); break; }
      case 'resume-active': { const sv = CT.activeStore.get(); if (sv) startSession(null, sv); break; }
      case 'drop-active': CT.activeStore.set(null); render(); break;
      case 'free-set': A.free[d.k] = parseV(d.v); render(); break;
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
      case 'export-json': { const t = CT.exportAll(); if (!download('chord-tones-export.json', t, 'application/json')) showSheet({ type: 'text', title: 'Export', sub: 'Copy this and keep it somewhere safe.', text: t, readonly: true, filename: 'chord-tones-export.json' }); else showSheet({ type: 'text', title: 'Export', sub: 'Saved as a file. The text is here too, if you want to copy it.', text: t, readonly: true, filename: 'chord-tones-export.json' }); break; }
      case 'export-csv': { const t = CT.exportCSV(); showSheet({ type: 'text', title: 'CSV export', sub: 'One row per attempt.', text: t, readonly: true, filename: 'chord-tones-log.csv' }); break; }
      case 'import': showSheet({ type: 'text', title: 'Import', sub: 'Paste a Chord Tones JSON export. It replaces what is here.', text: '', import: true }); break;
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
      case 'res-next': { const sc = A.result.session.cfg.segments[0]; A.result = null; if (sc.unitId === 'ALL') startScreen(sc.count || A.settings.screenCount); else startPacket(A.settings.packetMin); break; }
    }
  }
  function endSession() { A.session = null; wakeLock(false); A.tab = 'practice'; render(); }
  function startOpenMode() {
    const unit = A.free.unit; const u = CT.unitById(unit);
    if (u.shapes.length !== 1) { alert('Open-position practice uses single shapes. Pick C, A, G, E or D in Free practice first.'); return; }
    const cfg = { kind: 'free', title: 'Open position · ' + u.name, quality: A.settings.quality === 'mix' ? 'major' : A.settings.quality, style: A.settings.style, input: A.settings.input, gated: false, open: true, segments: [{ unitId: unit, stepKey: null, spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] }, sec: 300, role: 'main', title: 'Open shape · ' + u.name }] };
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
  A.render = render; A.endSession = endSession; A.startSession = startSession; A.freeCfg = freeCfg; A.packetCfg = packetCfg; A.ensureAudio = ensureAudio; A.startScreen = startScreen;
  CT.app = A;
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})();
