import glob,os
src='src'
js=''.join(open(f).read()+'\n' for f in sorted(glob.glob(src+'/0*.js')))
css=open(src+'/style.css').read()
t=open(src+'/template.html').read()
t=t.replace('/*CSS*/',css).replace('/*JS*/',js.replace('</script>','<\\/script>'))
os.makedirs('dist',exist_ok=True)
open('dist/index.html','w').write(t)
open('dist/bundle.js','w').write(js)
import shutil
shutil.copy('sw.js','dist/sw.js')
os.makedirs('docs',exist_ok=True); shutil.copy('dist/index.html','docs/index.html'); shutil.copy('sw.js','docs/sw.js')
print('built',len(t)//1024,'KB')
