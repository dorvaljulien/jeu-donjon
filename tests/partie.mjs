// Partie automatique : node tests/partie.mjs [graine] [secondes] [rival]
import { carteAleatoire } from '../web/js/sim/cartes.js';
import { initRival } from '../web/js/sim/rival.js';
import { SALLES, SORTS, MACHINES, CREATURES, F } from '../web/js/sim/data.js';
export function partie(graine, secs, rival, verbeux) {
  const { c, cx, cy, rx, ry } = carteAleatoire({ graine, taille: 44, rival }), m = c.m;
  const tout = f => { const d = m.dj[f]; d.salles = Object.keys(SALLES).filter(k => !SALLES[k].fixe); d.sorts = Object.keys(SORTS); d.machines = Object.keys(MACHINES); };
  c.coeur(F.JOUEUR, cx, cy, { or: 1500 }); tout(1); initRival(m, { force: 99 }, 1);
  if (rival) { c.coeur(F.RIVAL, rx, ry, { or: 1500 }); tout(2); initRival(m, {}); }
  m.infini = { freq: 90, budget: 8, n: 0 }; const ev = {}, t0 = performance.now(); let pire = 0;
  for (let k = 0; k < secs * 10 && !m.fini; k++) { const a = performance.now(); m.pas(); pire = Math.max(pire, performance.now() - a); for (const e of m.evts) ev[e.t] = (ev[e.t] || 0) + 1; m.evts.length = 0;
    if (verbeux && k % 600 === 0) { const p = {}; for (const x of m.monstres(1)) p[x.k] = (p[x.k] || 0) + 1; const et = {}; for (const x of m.monstres(1)) et[x.etat + (x.etat === 'travail' ? ':' + x.job : '')] = (et[x.etat + (x.etat === 'travail' ? ':' + x.job : '')] || 0) + 1; console.log(Math.round(m.t) + 's', 'or', m.orTotal(1), 'br', m.dj[1].braise | 0, 'coeur', m.dj[1].coeur.pv | 0, 'larb', m.larbins(1).length, JSON.stringify(p), JSON.stringify(et), 'hum', (m.monstres(1).reduce((s, x) => s + x.humeur, 0) / (m.monstres(1).length || 1)) | 0, 'niv', (m.monstres(1).reduce((s, x) => s + x.niv, 0) / (m.monstres(1).length || 1)).toFixed(1), 'heros', m.de(3).length, 'pris', m.ents.filter(e => e.prison).length, 'rival', m.dj[2] ? m.monstres(2).length + '/' + (m.dj[2].coeur.pv | 0) : '-'); } }
  if (verbeux) console.log('fin', m.fini, Math.round(m.t), 'ms/pas moyen', ((performance.now() - t0) / m.tick).toFixed(3), 'pire', pire.toFixed(1), m.stats, JSON.stringify(ev));
  return { m, ev };
}
if (process.argv[1].endsWith('partie.mjs')) partie(+process.argv[2] || 1, +process.argv[3] || 900, process.argv[4] === 'rival', true);
