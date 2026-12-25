// Génère web/assets/modeles.bin. Option : node tools/generer.mjs nom1 nom2 (contrôle seul)
import { L } from './personnages.mjs'; import './heros.mjs'; import './objets.mjs'; import { ecrire } from './sculpteur.mjs'; import fs from 'fs';
const f = process.argv.slice(2), R = []; let t = 0; for (const M of L) if (!f.length || f.includes(M.nom)) { const a = Date.now(), r = M.construire(); t += r.tri; R.push(r); console.log(M.nom.padEnd(16), String(r.nv).padStart(5), 'sommets', String(r.tri).padStart(5), 'tri', Date.now() - a + ' ms'); }
if (!f.length) { const b = ecrire(R); fs.mkdirSync('web/assets', { recursive: true }); fs.writeFileSync('web/assets/modeles.bin', b); console.log(R.length, 'modèles', t, 'triangles', (b.length / 1024 | 0) + ' Ko'); }
