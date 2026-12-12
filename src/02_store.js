'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const PREFIX = 'ct1.';
  const mem = {};
  let storageOK = true;
  function get(k, def) {
    try {
      const v = localStorage.getItem(PREFIX + k);
      if (v == null) return (k in mem) ? mem[k] : def;
      return JSON.parse(v);
    } catch (e) { storageOK = false; return (k in mem) ? mem[k] : def; }
  }
  function set(k, v) {
    mem[k] = v;
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; }
    catch (e) { storageOK = false; return false; }
  }
  function del(k) { delete mem[k]; try { localStorage.removeItem(PREFIX + k); } catch (e) { } }

  const DEFAULTS = {
    instrument: 'electric', acousticLimit: 12, electricLimit: 15,
    input: 'mic',            // mic | self
    quality: 'major',        // major | minor | mix
    style: 'jazz',
    promptCount: 20, pathway: null,
    unitId: 'C',
    speedMs: 2000, accPct: 90, sessionsNeeded: 2, minKeys: 3,
    timing: 'beat',          // beat | anticip | either
    variety: 'auto',         // auto | 0 | 1 | 2
    loopBars: 4, barsEach: 1,
    keyOrder: 'random',      // random | fifths | chromatic
    showRoots: true, hintLevel: 1, stayInPosition: true, strictOctave: false,
    board: 'auto',           // auto | vertical | horizontal
    levels: { drums: 0.8, bass: 0.75, keys: 0.7 },
    mute: { drums: false, bass: false, keys: false },
    swing: -1, tempoAdj: 0, brightness: 0.6, reverb: 0.35, vinyl: true, richness: 1,
    keysWithMic: 'quiet',    // quiet | on | off
    micOffsetMs: 0, gate: 0.006, calibrated: false, micSens: 'normal', playRms: 0,
    unlockAll: false, wakeLock: true, openMode: false, countIn: true,
    metronomeCall: false, fretSound: true,
    screenTime: 1,           // seconds added to the note count for a full-credit screen prompt: -1..4 (never under 1 s)
    shapeDiagram: 'always',  // always | after | off: the CAGED shape diagram on prompts
    theme: 'dark'            // dark | light | auto (follows the system)
  };
  function settings() {
    const s = get('settings', {});
    // v2: sessions are counted in prompts, not minutes (note timing rules unchanged), and every session defaults to 20
    if (!s.v2) { delete s.packetMin; delete s.screenCount; s.promptCount = 20; s.metronomeCall = false; s.v2 = true; set('settings', s); }
    // v3: mic gate rework. Old gates (default 20, calibrated min 12) were too high for a phone mic; lower them and ask for a fresh calibration
    if (!s.v3) { if (typeof s.gate === 'number') s.gate = Math.min(s.gate, 0.006); if (s.calibrated) s.calibrated = false; s.v3 = true; set('settings', s); }
    // v4: timed, note-weighted Screen scoring. Yash asked for a clean start: history, progress and any paused
    // session go once; settings, calibration and band options stay.
    if (!s.v4) { wipe(); s.v4 = true; set('settings', s); }
    const out = JSON.parse(JSON.stringify(DEFAULTS));
    for (const k in s) {
      if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && out[k] && typeof out[k] === 'object') Object.assign(out[k], s[k]);
      else out[k] = s[k];
    }
    return out;
  }
  function saveSettings(s) { return set('settings', s); }

  // ---- attempt log -------------------------------------------------------
  let logCache = null, logTimer = null;
  function logAll() { if (!logCache) logCache = get('log', []); return logCache; }
  function logAdd(rec) {
    logAll().push(rec);
    if (logTimer) clearTimeout(logTimer);
    logTimer = setTimeout(logFlush, 600);
  }
  function logFlush() {
    if (logTimer) { clearTimeout(logTimer); logTimer = null; }
    if (logCache) {
      if (!set('log', logCache) && storageOK === false) CT.storageWarning = true;
    }
  }
  function logReplace(arr) { logCache = arr; logFlush(); }

  // ---- sessions history --------------------------------------------------
  function sessions() { return get('sessions', []); }
  function sessionSave(meta) {
    const arr = sessions();
    const i = arr.findIndex(x => x.id === meta.id);
    if (i >= 0) arr[i] = meta; else arr.push(meta);
    while (arr.length > 400) arr.shift();
    set('sessions', arr);
  }
  function sessionDelete(id) {
    set('sessions', sessions().filter(x => x.id !== id));
    logReplace(logAll().filter(r => r.s !== id));
    // progress entries keep their own records; remove those tied to this session
    const pr = progress();
    for (const u in pr) for (const st in pr[u]) pr[u][st].sessions = (pr[u][st].sessions || []).filter(x => x.sid !== id);
    saveProgress(pr);
  }
  function active() { return get('active', null); }
  function setActive(s) { if (s) set('active', s); else del('active'); }

  // ---- progress ----------------------------------------------------------
  function progress() { return get('progress', {}); }
  function saveProgress(p) { set('progress', p); }
  function tiers() { return get('tiers', {}); }
  function saveTiers(t) { set('tiers', t); }

  function exportAll() {
    logFlush();
    return JSON.stringify({
      app: 'targetnote', version: 1, exported: new Date().toISOString(),
      settings: get('settings', {}), log: logAll(), sessions: sessions(), progress: progress(), tiers: tiers(), styleOpts: get('styleOpts', {})
    });
  }
  function importAll(text) {
    const o = JSON.parse(text);
    if (!o || (o.app !== 'targetnote' && o.app !== 'target-notes' && o.app !== 'chord-tones')) throw new Error('Not a targetnote export');
    set('settings', Object.assign({}, o.settings || {}, { v4: true })); logReplace(o.log || []); set('sessions', o.sessions || []);
    set('progress', o.progress || {}); set('tiers', o.tiers || {});
    if (o.styleOpts && CT.setAllStyleOpts) CT.setAllStyleOpts(o.styleOpts);
  }
  function exportCSV() {
    const rows = logAll();
    const cols = ['t', 's', 'd', 'u', 'k', 'q', 'g', 'c', 'ms', 'e', 'i', 'st', 'tp', 'off', 'an', 'rung', 'n', 'ins', 'step', 'p', 'qn', 'tk', 'pts', 'al', 'tc', 'to'];
    const lines = [cols.join(',')];
    for (const r of rows) lines.push(cols.map(c => {
      let v = r[c]; if (v == null) return ''; if (Array.isArray(v)) v = v.join('|');
      v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(','));
    return lines.join('\n');
  }
  function wipe() {
    for (const k of ['log', 'sessions', 'progress', 'tiers', 'active']) del(k);
    logCache = [];
  }
  function ok() { return storageOK; }

  Object.assign(CT, {
    DEFAULTS, settings, saveSettings, store: { get, set, del, ok },
    log: { all: logAll, add: logAdd, flush: logFlush, replace: logReplace },
    sessionsStore: { all: sessions, save: sessionSave, remove: sessionDelete },
    activeStore: { get: active, set: setActive },
    progressStore: { get: progress, save: saveProgress, tiers, saveTiers },
    exportAll, importAll, exportCSV, wipe
  });
  if (typeof module !== 'undefined') module.exports = CT;
})();
