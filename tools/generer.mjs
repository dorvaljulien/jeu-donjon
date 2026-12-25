// Génère web/assets/modeles.json, sur tous les cœurs. Option : node tools/generer.mjs nom1 nom2 (contrôle seul)
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import os from 'os'; import fs from 'fs';
import { L } from './personnages.mjs'; import './heros.mjs'; import './objets.mjs'; import { ecrire } from './sculpteur.mjs';
if (!isMainThread) parentPort.on('message', i => { const a = Date.now(), r = L[i].construire(); parentPort.postMessage({ i, r, ms: Date.now() - a }); });
else {
  const f = process.argv.slice(2), file = L.map((M, i) => i).filter(i => !f.length || f.includes(L[i].nom)), R = [], total = file.length; let t = 0, faits = 0;
  await new Promise((ok, ko) => { for (let k = 0; k < Math.min(os.cpus().length, total); k++) { const w = new Worker(new URL(import.meta.url)), suite = () => file.length ? w.postMessage(file.shift()) : w.terminate(); w.on('error', ko); w.on('message', ({ i, r, ms }) => { R[i] = r; t += r.tri; console.log(L[i].nom.padEnd(16), String(r.nv).padStart(5), 'sommets', String(r.tri).padStart(5), 'tri', ms + ' ms'); if (++faits === total) ok(); suite(); }); suite(); } });
  if (!f.length) { const b = ecrire(R); fs.mkdirSync('web/assets', { recursive: true }); fs.writeFileSync('web/assets/modeles.json', JSON.stringify([Buffer.from(b).toString('base64')])); console.log(R.length, 'modèles', t, 'triangles', (b.length / 1024 | 0) + ' Ko'); }
}
