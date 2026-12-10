const fs=require('fs');
const SR=48000; const notes=[40,45,50,55,59,64,69,76,52,57,62,67];
const dur=0.6, total=notes.length*dur+0.6;
const buf=new Float32Array(Math.floor(SR*total));
function mtof(m){return 440*Math.pow(2,(m-69)/12);}
notes.forEach((m,i)=>{const f=mtof(m), s0=Math.floor((0.3+i*dur)*SR), n=Math.floor(0.55*SR);
  for(let k=0;k<n&&s0+k<buf.length;k++){const t=k/SR;let v=0;for(let h=1;h<=6;h++)v+=Math.sin(2*Math.PI*f*h*t)*Math.exp(-t*(2+h*0.9))/h;v+=(Math.random()-0.5)*0.3*Math.exp(-t*120);buf[s0+k]+=v*0.3*Math.min(1,t/0.004);}});
const pcm=Buffer.alloc(buf.length*2);for(let i=0;i<buf.length;i++){pcm.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(buf[i]*32767))),i*2);}
const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+pcm.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);
fs.writeFileSync('/tmp/notes.wav',Buffer.concat([h,pcm]));console.log('wav',total.toFixed(1),'s');
