import glob,os
src='src'
js=''.join(open(f).read()+'\n' for f in sorted(glob.glob(src+'/0*.js')))
css=open(src+'/style.css').read()
t=open(src+'/template.html').read()
t=t.replace('<!--BRAND-->',open('icons/header.svg').read()).replace('/*CSS*/',css).replace('/*JS*/',js.replace('</script>','<\\/script>'))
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
