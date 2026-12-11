import glob,os
src='src'
js=''.join(open(f).read()+'\n' for f in sorted(glob.glob(src+'/0*.js')))
css=open(src+'/style.css').read()
t=open(src+'/template.html').read()
import re
def splash_svgs():
    """Split the header lockup into the pick mark and the wordmark, each cropped to its own box, for the stacked splash."""
    h=open('icons/header.svg').read()
    paths=re.findall(r'<path([^>]*?)d="([^"]+)"',h)
    out=[]
    for attrs,d in paths:
        m=re.search(r'translate\(([-\d.]+) ([-\d.]+)\)',attrs)
        tx,ty=(float(m.group(1)),float(m.group(2))) if m else (0.0,0.0)
        xs,ys,cx,cy,cmd,buf=[],[],0.0,0.0,'M',[]
        for tok in re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?',d):
            if tok.isalpha(): cmd,buf=tok,[]; continue
            buf.append(float(tok))
            if cmd=='H': cx=buf.pop(); xs.append(cx); ys.append(cy)
            elif cmd=='V': cy=buf.pop(); xs.append(cx); ys.append(cy)
            elif len(buf)==2: cx,cy=buf; buf=[]; xs.append(cx); ys.append(cy)
        x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys)
        out.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0-2:.0f} {y0-2:.0f} {x1-x0+4:.0f} {y1-y0+4:.0f}" fill="#fff" aria-hidden="true"><path d="{d}"/></svg>')
    return out
_mk,_wm=splash_svgs()
# Splash shimmer: a soft light band rolls up through the pick (the wordmark stays plain white).
_mk=_mk.replace(' fill="#fff"','').replace('<path d=',
    '<defs><linearGradient id="splshim" x1="0" y1="1" x2="0.12" y2="0" spreadMethod="pad">'
    '<stop offset="0" stop-color="#d6d6d6"/><stop offset="0.28" stop-color="#d6d6d6"/>'
    '<stop offset="0.5" stop-color="#fff"/><stop offset="0.72" stop-color="#d6d6d6"/><stop offset="1" stop-color="#d6d6d6"/>'
    '<animateTransform attributeName="gradientTransform" type="translate" values="0 0.85;0 -0.85" dur="1.5s" begin="0.2s" repeatCount="indefinite"/>'
    '</linearGradient></defs><path fill="url(#splshim)" d=',1)
t=t.replace('<!--BRAND-->',open('icons/header.svg').read()).replace('<!--SPLASH-MARK-->',_mk).replace('<!--SPLASH-WORD-->',_wm).replace('/*CSS*/',css).replace('/*JS*/',js.replace('</script>','<\\/script>'))
os.makedirs('dist',exist_ok=True)
open('dist/index.html','w').write(t)
open('dist/bundle.js','w').write(js)
import shutil
shutil.copy('sw.js','dist/sw.js')
os.makedirs('docs',exist_ok=True); shutil.copy('dist/index.html','docs/index.html'); shutil.copy('sw.js','docs/sw.js')
# Icons and manifest sit beside index.html in both outputs.
ASSETS=['manifest.webmanifest']+[f for f in sorted(glob.glob('icons/*')) if f.endswith(('.png','.svg'))]
for d in ('dist','docs'):
    for f in ASSETS: shutil.copy(f, os.path.join(d, os.path.basename(f)))
# comping guitar samples (CC0 Shinyguitar subset, see tools/make_guitar_sprite.py)
if os.path.exists('assets/guitar.mp3'):
    shutil.copy('assets/guitar.mp3','dist/guitar.mp3'); shutil.copy('assets/guitar.mp3','docs/guitar.mp3')
print('built',len(t)//1024,'KB')
