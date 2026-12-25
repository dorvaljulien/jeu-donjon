// Icônes de l'application : visage de la Chaudière sur fond de braise.
import { createRequire } from 'module'; import { execFileSync } from 'child_process'; import fs from 'fs'; const { chromium } = createRequire('/opt/node-tools/')('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 432, height: 432 } }); p.on('pageerror', e => console.log(e.message));
await p.goto('http://localhost:8099/tools/icones.html'); await p.waitForFunction(() => document.title === 'ok'); await p.evaluate(async () => {
  const T = await import('/web/vendor/three.module.js'), { MODELES } = await import('/web/js/render/modeles.js'), M = MODELES.chaudiere, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(432, 432); document.body.innerHTML = ''; document.body.append(r.domElement);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }); mat.onBeforeCompile = x => { x.vertexShader = x.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=vColor.rgb;'); x.fragmentShader = x.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vColor.a*1.3;').replace('#include <opaque_fragment>', 'diffuseColor.a=1.;\n#include <opaque_fragment>'); };
  const s = new T.Scene(), m = new T.Mesh(M.geo, mat); m.scale.setScalar(M.ech); s.add(m, new T.HemisphereLight('#c8b8ff', '#7a2a10', 2)); const d = new T.DirectionalLight('#ffd9a0', 4); d.position.set(-2, 3, 3); const e = new T.DirectionalLight('#ff6a20', 3); e.position.set(3, 1, -1); s.add(d, e); const h = M.max[1], R = h * .98, c = new T.OrthographicCamera(-R, R, R, -R, -20, 20); c.position.set(0, h * .47 + 1.1, 4); c.lookAt(0, h * .47, 0); r.render(s, c);
}); await p.screenshot({ path: '.lab/devant.png', omitBackground: true }); await b.close();
fs.writeFileSync('.lab/icone.py', `
import numpy as np, sys
from PIL import Image
f=Image.open('.lab/devant.png').convert('RGBA'); N=432; y,x=np.mgrid[0:N,0:N]/N-.5; r=np.hypot(x,y+.02); k=np.clip(1-r/.62,0,1)[...,None]; a=np.arctan2(y+.02,x); ray=(.5+.5*np.sin(a*12))[...,None]*np.clip(k*1.6,0,1)*.35
c=np.array([40,12,8])*(1-k)+np.array([226,96,22])*k; c=c*(1-ray)+np.array([255,170,60])*ray; bg=Image.fromarray(np.clip(c,0,255).astype('uint8')).convert('RGBA')
import os
for d,s in dict(mdpi=108,hdpi=162,xhdpi=216,xxhdpi=324,xxxhdpi=432).items():
    p=f'android/res/mipmap-{d}'; os.makedirs(p,exist_ok=True); bg.resize((s,s),3).convert('RGB').save(p+'/icone_fond.png'); f.resize((s,s),3).save(p+'/icone_devant.png')
    g=bg.copy(); g.alpha_composite(f); q=g.crop((78,72,354,348)); q.resize((s*4//9,)*2,3).save(p+'/icone.png')
g=bg.copy(); g.alpha_composite(f); g.save('.lab/icone.png')
`); execFileSync('python3', ['.lab/icone.py'], { stdio: 'inherit' });
