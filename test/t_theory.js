const CT = require('../src/01_theory.js');
for (const inst of [['acoustic',12],['electric',15]]) {
  console.log('---', inst[0]);
  for (const u of CT.UNITS) {
    for (const q of ['major','minor']) {
      const p = CT.pool(u.id, q, {limit: inst[1]});
      console.log(u.id.padEnd(3), q.padEnd(6), p.length, p.map(x=>CT.pcName(x.key,q)+'@'+x.lo+'-'+x.hi).join(' '));
    }
  }
}
const d = CT.placement('C', 2, 'major', {limit:12});
console.log('C shape D major', d.lo, d.hi, d.tones.map(t=>`${t.s}:${t.f}${t.deg}`).join(' '));
const o = CT.pool('E','minor',{open:true});
console.log('open E minor', o.map(p=>p.label+' '+p.lo+'-'+p.hi));
