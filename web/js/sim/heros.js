// Les héros : arrivée par vagues, marche vers la Chaudière, larcins, garnisons.
import { T, F, CREATURES, multAtt } from './data.js';
import { aller, suivre, combat, effetsTick, fuir, chercherEnnemi, assautCoeur, iaTick, dist, blesser, mourir } from './ia.js';

export function vaguesTick(m, dt) {
  if (m.vagues.length) {
    const v = m.vagues[0], reste = (v.t -= dt);
    if (reste <= 25 && !v.annonce && reste > 1) { v.annonce = 1; m.emet('vagueBientot', { v, dans: Math.round(reste) }); }
    if (reste <= 0) { m.vagues.shift(); lacher(m, v); }
  } else if (m.infini) { // bac à sable : vagues sans fin, budget croissant
    const o = m.infini; if (o.freq <= 0) return; o.n++; const boss = o.n % 5 === 0; m.diff = (o.base ||= m.diff) * (1 + o.n * .035); m.vagues.push({ t: o.freq * (.85 + m.rng() * .3), heros: composer(m, o.budget * (1 + o.n * .32), o.n, boss), n: o.n, boss }); m.vaguesTotal = o.n;
  }
}
const PRIX = { stagiaire: 6, ecuyer: 14, arbaletrier: 14, cambrioleur: 14, nain: 15, clerc: 17, mage: 22, paladin: 36, seigneur: 70 };
export function composer(m, budget, n, boss) {
  const niv = Math.min(9, 1 + Math.floor(n / 4)), l = []; let b = budget / (1 + (niv - 1) * .35); if (boss) { l.push(['seigneur', Math.min(10, niv + 1)]); b -= 50; }
  const dispo = ['stagiaire', 'ecuyer', ...(n > 1 ? ['arbaletrier', 'nain'] : []), ...(n > 3 ? ['clerc', 'cambrioleur'] : []), ...(n > 5 ? ['mage'] : []), ...(n > 7 ? ['paladin'] : [])];
  let g = 0; while (b > 5 && l.length < 17 && g++ < 80) { const k = dispo[Math.floor(m.rng() * dispo.length)]; if (PRIX[k] <= b + 4 && !(k === 'stagiaire' && n > 8)) { l.push([k, niv]); b -= PRIX[k]; } }
  if (!l.length) l.push(['stagiaire', 1]); return l;
}
export function lacher(m, v) {
  if (!m.entrees.length) return; const e = m.entrees[(v.de ?? Math.floor(m.rng() * m.entrees.length)) % m.entrees.length];
  v.heros.forEach(([k, niv, nom], j) => { const a = j * 2.4, c = m.creer(k, F.HEROS, e.x + Math.cos(a) * Math.min(.35, j * .1), e.y + Math.sin(a) * Math.min(.35, j * .1), niv); c.retard = j * .45; if (nom) c.nom = nom; c.sortie = [e.x, e.y]; c.butin = 15 + 12 * niv; });
  m.emet('vague', { n: v.heros.length, x: e.x, y: e.y, boss: v.heros.some(h => h[0] === 'seigneur'), dit: v.dit });
}
const cibles = (m, c) => { const l = [1, 2].filter(f => m.dj[f] && m.dj[f].coeur.pv > 0); return l.length > 1 ? l.sort((a, b) => Math.hypot(m.dj[a].coeur.x - c.x, m.dj[a].coeur.y - c.y) - Math.hypot(m.dj[b].coeur.x - c.x, m.dj[b].coeur.y - c.y)) : l; };

export function herosTick(m, c, dt) {
  if (c.prison || c.ko) return iaTick(m, c, dt); const d = CREATURES[c.k]; effetsTick(m, c, dt); c.anim = null;
  if (c.retard > 0) { c.retard -= dt; return; }
  if (c.effets.peur > 0) { c.etat = c.garnison ? 'garnison' : 'mission'; return fuir(m, c, dt); }
  if (c.garnison) { // une garnison ne poursuit pas jusqu'à la Chaudière : au-delà de 11 cases, elle rentre au poste en reprenant son souffle
    const D = Math.hypot(c.gx - c.x, c.gy - c.y); if (D > 11 && !c.repli) { c.repli = 1; c.etat = 'garnison'; c.cible = 0; c.chemin = null; } else if (c.repli && D < 3) c.repli = 0;
    if (c.repli) { c.etat = 'garnison'; c.pv = Math.min(c.pvMax, c.pv + c.pvMax * .02 * dt); if (!c.chemin && !aller(m, c, c.gx, c.gy, { perce: true })) { c.repli = 0; return; } if (suivre(m, c, dt) !== 0) c.chemin = null; return; }
  }
  if (c.etat === 'combat') { if (!combat(m, c, dt)) { c.etat = c.garnison ? 'garnison' : c.butinVole ? 'filer' : 'mission'; c.chemin = null; } return; }
  if (!(c.effets.repli > 0) && m.tick % 4 === c.id % 4 && c.etat !== 'filer') {
    const e = chercherEnnemi(m, c, d.voleur ? 2 : c.garnison ? 5.5 : 4.6); if (e && !(d.voleur && e.k === 'larbin')) { c.etat = 'combat'; c.cible = e.id; c.chemin = null; if (c.garnison) for (const a of m.ents) if (a.garnison && !a.repli && a.f === c.f && a.etat === 'garnison' && dist(a, c) < 5) { a.etat = 'combat'; a.cible = e.id; } return; }
  }
  if (c.garnison) { // tient sa position
    if (c.etat !== 'garnison') c.etat = 'garnison'; if (Math.hypot(c.gx - c.x, c.gy - c.y) > .4) { if (!c.chemin && !aller(m, c, c.gx, c.gy, { perce: true })) return; if (suivre(m, c, dt) !== 0) c.chemin = null; } else { c.pv = Math.min(c.pvMax, c.pv + c.pvMax * .01 * dt); if (m.rng() < .01) c.dir = m.rng() * 6.28; } return;
  }
  if (c.etat === 'coeur') return assautCoeur(m, c, dt);
  if (c.etat === 'filer') { // le voleur s'en va avec la caisse
    if (!c.chemin && !aller(m, c, c.sortie[0], c.sortie[1], { perce: true })) { c.etat = 'mission'; c.butinVole = 0; return; }
    const r = suivre(m, c, dt); if (r === 1) { m.emet('volReussi', { n: c.butinVole, nom: c.nom }); m.retirer(c); } else if (r < 0) c.chemin = null; return;
  }
  c.etat = 'mission'; const l = cibles(m, c); if (!l.length) return;
  if (d.voleur && !c.chemin && !c.essaiVol) {
    let b = -1, bd = 1e9; for (const s of m.compos) if (s.type === 3 && s.f !== F.HEROS) for (const i of s.cases) if (m.stock[i] > 20) { const D = Math.hypot(m.cx(i) - c.x, m.cy(i) - c.y); if (D < bd) { bd = D; b = i; } }
    if (b >= 0 && aller(m, c, m.cx(b), m.cy(b), { perce: true })) c.vole = b; else c.essaiVol = 1;
  }
  if (c.vole !== undefined && c.chemin) { const r = suivre(m, c, dt); if (r === 1) { const n = Math.min(300, m.stock[c.vole]); m.stock[c.vole] -= n; m.touche(c.vole); delete c.vole; c.chemin = null; if (n > 0) { c.butinVole = n; c.butin = (c.butin || 0) + n; c.etat = 'filer'; m.emet('larcin', { x: c.x, y: c.y, n, nom: c.nom }); } else c.essaiVol = 1; } else if (r < 0) { c.chemin = null; delete c.vole; c.essaiVol = 1; } return; }
  const h = m.dj[l[0]].coeur;
  if (Math.hypot(h.x - c.x, h.y - c.y) < 4.5) { const i = m.idx(c.x, c.y); if (!m.solide(i) && (m.salle[i] === 1 || m.chemins.vue(c.x, c.y, h.x + Math.sign(c.x - h.x) * 1.6, h.y + Math.sign(c.y - h.y) * 1.6))) { c.etat = 'coeur'; c.cf = l[0]; c.chemin = null; return; } }
  if (!c.chemin || m.t - (c.rec || 0) > 5) {
    c.rec = m.t; const a = Math.atan2(c.y - h.y, c.x - h.x); let ok = false;
    if (d.creuse) ok = aller(m, c, ...bord(m, h, a), { perce: true, creuse: true });
    if (!ok) ok = aller(m, c, ...bord(m, h, a), { perce: true });
    if (!ok) { // pas de passage : on suit un nain, sinon on gratte à la petite cuillère
      const nain = m.ents.find(e => e.f === F.HEROS && e.k === 'nain' && !e.ko && !e.prison && !e.garnison); if (nain && aller(m, c, nain.x, nain.y, { perce: true })) { if (c.chemin.length > 1) c.chemin.length -= 1; c.fx = null; ok = true; }
      if (!ok) { c.cuillere = 1; ok = aller(m, c, ...bord(m, h, a), { perce: true, creuse: true }); }
    }
    if (!ok) { c.chemin = null; return; }
  }
  if (suivre(m, c, dt) < 0) c.chemin = null;
}
function bord(m, h, a) { for (let k = 0; k < 12; k++) { const b = a + (k % 2 ? 1 : -1) * k * .28, x = h.x + Math.cos(b) * 2, y = h.y + Math.sin(b) * 2, i = m.idx(x, y); if (!m.bloc[i] && !m.solide(i)) return [x, y]; } return [h.x + 2, h.y]; }
