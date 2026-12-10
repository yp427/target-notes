const CT = require('../src/03_pitch.js');
const SR = 48000;
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
// plucked-string-ish: harmonics with decay, noisy attack
function pluck(buf, start, midi, dur, amp) {
  const f = mtof(midi);
  const n = Math.floor(dur * SR), s0 = Math.floor(start * SR);
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / SR; let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t) * Math.exp(-t * (1.5 + h * 0.8)) / h;
    const atk = Math.min(1, t / 0.004);
    v += (Math.random() - 0.5) * 0.4 * Math.exp(-t * 120);
    buf[s0 + i] += v * amp * atk;
  }
}
function run(notes, total, noiseAmp) {
  const sig = new Float32Array(Math.floor(total * SR));
  for (const [t, m] of notes) pluck(sig, t, m, 1.2, 0.25);
  if (noiseAmp) for (let i = 0; i < sig.length; i++) sig[i] += (Math.random() - 0.5) * noiseAmp;
  const got = [];
  const tr = new CT.Tracker({ sampleRate: SR, gate: 0.015, onNote: n => got.push(n) });
  const hop = Math.floor(0.016 * SR);
  const win = new Float32Array(2048);
  for (let end = 2048; end < sig.length; end += hop) {
    win.set(sig.subarray(end - 2048, end));
    tr.process(win, end / SR);
  }
  return got;
}
let fail = 0;
const midis = [40, 45, 50, 55, 59, 64, 52, 57, 62, 67, 71, 76, 79, 84]; // low E ... G5 high register
for (const noise of [0, 0.01]) {
  const notes = midis.map((m, i) => [0.3 + i * 0.5, m]);
  const got = run(notes, 0.3 + midis.length * 0.5 + 0.8, noise);
  let ok = 0;
  notes.forEach(([t, m], i) => {
    const g = got.find(x => Math.abs(x.t - t) < 0.12);
    if (g && g.midi === m) ok++;
    else { fail++; console.log('  miss', m, 'at', t, 'got', g && g.midi, g && (g.t - t).toFixed(3)); }
  });
  console.log('noise', noise, 'detected', ok, '/', notes.length, 'events', got.length);
}
// repeated same note re-strikes
const rep = run([[0.3, 52], [0.8, 52], [1.3, 52], [1.8, 56]], 3, 0);
console.log('repeat', rep.map(x => x.midi + '@' + x.t.toFixed(2)).join(' '));
if (rep.length !== 4) { fail++; console.log('  repeat count wrong'); }
// timing accuracy
const tn = run([[0.5, 55], [1.0, 59]], 2, 0);
console.log('timing offsets (ms):', tn.map((x, i) => Math.round((x.t - [0.5, 1.0][i]) * 1000)));
console.log(fail ? 'FAIL ' + fail : 'PASS');
process.exit(fail ? 1 : 0);
