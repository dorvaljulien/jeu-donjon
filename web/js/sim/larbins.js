// Les Larbins : creuser, revendiquer, renforcer, porter.
import { T, F, CREATURES, SALLES } from './data.js';
import { aller, allerCase, suivre, tourner, effetsTick, fuir, vitesse, chercherEnnemi, blesser, placeLibre, emprisonner, poserOr, options, dist } from './ia.js';

const SAC = 120;
export function libererTache(m, c) {
  if (c.tache) { const k = c.tache.type + c.tache.i, n = (m.resa.get(k) || 1) - 1; if (n > 0) m.resa.set(k, n); else m.resa.delete(k); if (c.tache.obj) { const o = m.objets.find(o => o.id === c.tache.obj); if (o && o.porteur === c.id && !c.portee) o.porteur = 0; } }
  if (c.porte) { const e = m.parId.get(c.porte); if (e) { e.porteur = 0; if (e.ko) e.t = Math.max(e.t, 14); } c.porte = 0; }
  if (c.portee) { const o = m.objets.find(o => o.id === c.portee); if (o) { o.porteur = 0; o.x = c.x; o.y = c.y; } c.portee = 0; } c.tache = null;
}
const libre = (m, type, i, max = 1) => (m.resa.get(type + i) || 0) < max;

function chercher(m, c) {
  const f = c.f, w = m.w, bit = 1 << f, a = m.idx(c.x, c.y), o = options(c); let best = null, bs = 1e9;
  const prop = (s, t) => { if (s < bs) { bs = s; best = t; } };
  const objs = new Map(); for (const x of m.objets) if (!x.porteur) { const k = m.idx(x.x, x.y); if (!objs.has(k)) objs.set(k, []); objs.get(k).push(x); }
  const kos = new Map(); for (const e of m.ents) if ((e.ko || (e.prison === f && e.etat === 'prison')) && !e.porteur) kos.set(m.idx(e.x, e.y), e);
  const fosse = m.cases(f, 'fosse') > 0, prison = kos.size ? placeLibre(m, f, 'oubliettes') : -1, persu = kos.size ? placeLibre(m, f, 'persuasion') : -1, placeOr = m.capaciteOr(f) - m.orTotal(f);
  if (c.sac >= SAC * .95) return { type: 'ranger', i: 0 };
  m.chemins.parcourir(a, o, 60, (i, d) => {
    if (d > bs + 8) return true;
    // cases voisines pleines
    const x = i % w;
    for (let k = 0; k < 4; k++) {
      const j = k === 0 ? i + 1 : k === 1 ? i - 1 : k === 2 ? i + w : i - w; if (j < 0 || j >= m.n || (k === 0 && x === w - 1) || (k === 1 && x === 0)) continue; const t = m.type[j];
      if (t > T.GEMME) continue;
      if (m.marque[j] & bit) { const riche = t === T.OR || t === T.GEMME; if (libre(m, 'creuser', j, 3) && !(riche && placeOr <= 0 && !(f === F.JOUEUR && m.projet[j]))) prop(d + (riche ? 2 : 0) + (m.resa.get('creuser' + j) || 0) * 3, { type: 'creuser', i: j, de: i }); }
      else if (t === T.TERRE && m.proprio[i] === f && m.proprio[j] !== f && libre(m, 'renforcer', j)) prop(d + 9, { type: 'renforcer', i: j, de: i });
    }
    if (m.type[i] === T.SOL && m.proprio[i] !== f && libre(m, 'revendiquer', i)) { let ok = false; for (const j of m.voisins4(i)) if (m.proprio[j] === f && !m.solide(j)) ok = true; if (ok && !(m.salle[i] === 1)) prop(d + (m.proprio[i] || m.salle[i] === 2 ? 3 : 1), { type: 'revendiquer', i, de: i }); }
    const l = objs.get(i); if (l) for (const q of l) {
      if (q.type === 'or' && placeOr > 0) prop(d + 2, { type: 'ramasser', i: q.id, de: i, obj: q.id });
      else if (q.type === 'caisse' && q.f === f) prop(d - 3, { type: 'caisse', i: q.id, de: i, obj: q.id });
      else if (q.type === 'corps' && fosse) prop(d + 3, { type: 'corps', i: q.id, de: i, obj: q.id });
    }
    const e = kos.get(i); if (e && f === F.JOUEUR) { if (e.ko && prison >= 0 && libre(m, 'captif', e.id)) prop(d - 7, { type: 'captif', i: e.id, de: i }); else if (e.prison && m.salle[i] === 10 && persu >= 0 && libre(m, 'captif', e.id)) prop(d + 2, { type: 'captif', i: e.id, de: i, persu: 1 }); }
    return false;
  });
  if (c.sac > 0 && (!best || best.type !== 'creuser' || (m.type[best.i] !== T.OR && m.type[best.i] !== T.GEMME))) return { type: 'ranger', i: 0 };
  return best;
}
function prendreTache(m, c, t) {
  if (t.type === 'ranger') {
    let b = -1, bd = 1e9; const dj = m.dj[c.f];
    for (const s of m.compos) if (s.f === c.f && (s.type === 3 || (s.type === 1 && dj.or < dj.reserveMax))) for (const i of s.cases) if (!m.bloc[i] && (s.type === 1 || m.stock[i] < 250)) { const D = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y); if (D < bd) { bd = D; b = i; } }
    if (b < 0 || !allerCase(m, c, b)) { poserOr(m, c.x, c.y, c.sac); c.sac = 0; if (c.f === 1 && m.t - (dj.avisOr || -99) > 45) { dj.avisOr = m.t; m.emet('coffrePlein', {}); } return false; }
    t.i = b; c.tache = t; c.etat = 'tache'; c.phase = 0; m.resa.set('ranger' + b, (m.resa.get('ranger' + b) || 0) + 1); return true;
  }
  if (!allerCase(m, c, t.de)) return false;
  if (t.type === 'creuser' || t.type === 'renforcer') { // se placer contre le mur visé
    const dx = m.cx(t.i) - m.cx(t.de), dy = m.cy(t.i) - m.cy(t.de), k = (c.id % 5 - 2) * .13; c.fx = m.cx(t.de) + dx * .2 + dy * k; c.fy = m.cy(t.de) + dy * .2 + dx * k;
  }
  if (t.obj) m.objets.find(o => o.id === t.obj).porteur = c.id;
  c.tache = t; c.etat = 'tache'; c.phase = 0; c.t = 0; const k = t.type + t.i; m.resa.set(k, (m.resa.get(k) || 0) + 1); return true;
}
export function larbinTick(m, c, dt) {
  effetsTick(m, c, dt); c.anim = null; const dj = m.dj[c.f]; if (!dj) return;
  if (c.effets.peur > 0) { if (c.tache) libererTache(m, c); c.etat = 'libre'; return fuir(m, c, dt); }
  if (c.etat === 'pose') { c.t -= dt; if (c.t <= 0) { c.etat = 'libre'; c.t = 0; } return; }
  if (m.tick % 5 === c.id % 5 && c.etat !== 'repli') {
    const e = chercherEnnemi(m, c, 3.4);
    if (e && !(e.k === 'larbin')) { libererTache(m, c); if (m.t - (dj.avisLarbin || -99) > 6) { dj.avisLarbin = m.t; m.emet('larbinPeur', { id: c.id, f: c.f, x: c.x, y: c.y, ex: e.x, ey: e.y }); } if (dist(c, dj.coeur) > 4 && aller(m, c, dj.coeur.x + 1.9, dj.coeur.y + (c.id % 3 - 1))) { c.etat = 'repli'; c.t = 3; } else { c.effets.peur = 1.2; } return; }
    if (c.pv < c.pvMax) c.pv = Math.min(c.pvMax, c.pv + 1);
  }
  if (c.etat === 'repli') { c.t -= dt; const r = suivre(m, c, dt * 1.2); if (r !== 0 || c.t <= 0) { c.etat = 'libre'; c.t = .3; } return; }
  if (c.etat !== 'tache') {
    c.t -= dt; if (c.chemin) { if (suivre(m, c, dt) !== 0) c.chemin = null; }
    if (c.t <= 0) { const t = chercher(m, c); if (!t || !prendreTache(m, c, t)) { c.etat = 'libre'; c.t = .5 + m.rng() * .7; if (!c.chemin && m.rng() < .25) { const v = []; m.chemins.parcourir(m.idx(c.x, c.y), options(c), 3, i => { if (m.proprio[i] === c.f) v.push(i); }); if (v.length) allerCase(m, c, v[Math.floor(m.rng() * v.length)]); } } } return;
  }
  const t = c.tache; if (!t) { c.etat = 'libre'; return; }
  const fin = (d = 0) => { libererTache(m, c); c.etat = 'libre'; c.t = d; c.chemin = null; };
  if (c.phase === 0) {
    if (m.tick % 7 === c.id % 7) { // tâche encore valable ?
      if (t.type === 'creuser' && (!(m.marque[t.i] & (1 << c.f)) || !m.solide(t.i))) return fin(); if (t.type === 'revendiquer' && m.proprio[t.i] === c.f) return fin(); if (t.type === 'renforcer' && (m.proprio[t.i] === c.f || !m.solide(t.i))) return fin();
      if (t.type === 'captif') { const e = m.parId.get(t.i); if (!e || (e.porteur && e.porteur !== c.id) || e.etat === 'main' || (!e.ko && !e.prison)) return fin(); }
    }
    const r = suivre(m, c, dt); if (r < 0) return fin(.3); if (r === 1) { c.phase = 1; c.chemin = null; } else return;
  }
  const v = vitesse(m, c) / 2.5, x = m.cx(t.i), y = m.cy(t.i);
  switch (t.type) {
    case 'creuser': {
      if (!m.solide(t.i) || !(m.marque[t.i] & (1 << c.f))) return fin(); tourner(c, x, y); c.anim = 'creuse'; if (v <= 0) break;
      if (c.cd <= 0) { c.cd = .5 / v; c.coup = m.t; const g = m.entamer(t.i, 13 * (1 + .1 * (c.niv - 1)), c.f, c); if (g) { c.sac += g; if (c.sac >= SAC) return fin(); } if (m.rng() < .2) m.gagnerXp(c, 1); if (!m.solide(t.i)) return fin(); } break;
    }
    case 'revendiquer': {
      if (m.proprio[t.i] === c.f) return fin(); const ennemi = m.proprio[t.i] ? .3 : 1; c.anim = 'danse'; c.t += dt * v * ennemi;
      if (c.t > .8) { const av = m.salle[t.i]; if (m.portes.has(t.i) && m.portes.get(t.i).f !== c.f) m.portes.delete(t.i); const pg = m.pieges.get(t.i); if (pg && pg.f !== c.f) m.pieges.delete(t.i); m.proprio[t.i] = c.f; m.touche(t.i); for (const j of m.voisins4(t.i)) { m.touche(j); if (m.solide(j) && m.proprio[j] && m.proprio[j] !== c.f) m.proprio[j] = 0; } if (av === 2) { const cp = m.compo(t.i); if (cp) for (const j of cp.cases) { m.proprio[j] = c.f; m.touche(j); } if (!m.drap['prise' + t.i]) { m.drap['prise' + t.i] = 1; m.emet('gueulePrise', { f: c.f, i: t.i }); } } if (av) m.saleSalles = true; m.saleVue = true; m.emet('revendique', { i: t.i, f: c.f }); return fin(); } break;
    }
    case 'renforcer': tourner(c, x, y); c.anim = 'creuse'; c.t += dt * v; if (m.proprio[t.i] === c.f || !m.solide(t.i)) return fin(); if (c.cd <= 0) { c.cd = .45; c.coup = m.t; } if (c.t > 1.6) { m.proprio[t.i] = c.f; m.sante[t.i] = 160; m.touche(t.i); m.saleSalles = m.voisins4(t.i).some(j => m.salle[j]) || m.saleSalles; m.emet('renforce', { i: t.i, f: c.f }); return fin(); } break;
    case 'ranger': { if (c.sac > 0) { const r = m.crediter(c.f, c.sac); m.emet('depotOr', { f: c.f, n: c.sac - r, x: c.x, y: c.y }); c.sac = 0; if (r > 0) poserOr(m, c.x, c.y, r); } return fin(); }
    case 'ramasser': { const k = m.objets.findIndex(o => o.id === t.obj); if (k >= 0) { const o = m.objets[k], p = Math.min(o.n, SAC - c.sac); c.sac += p; o.n -= p; o.porteur = 0; if (o.n <= 0) m.objets.splice(k, 1); } return fin(); }
    case 'caisse': case 'corps': {
      const o = m.objets.find(o => o.id === t.obj); if (!o) return fin();
      if (c.phase === 1) { let b = -1; if (o.type === 'caisse') { const p = m.portes.get(o.plan) || m.pieges.get(o.plan); if (!p || p.etat !== 'caisse') { m.objets.splice(m.objets.indexOf(o), 1); return fin(); } b = o.plan; } else { let bd = 1e9; for (const s of m.salleDe(c.f, 'fosse')) for (const i of s.cases) { const D = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) + m.rng() * 2; if (D < bd) { bd = D; b = i; } } } if (b < 0 || !allerCase(m, c, b)) { o.porteur = 0; return fin(1); } c.portee = o.id; c.phase = 2; return; }
      o.x = c.x; o.y = c.y; const r = suivre(m, c, dt); if (r < 0) return fin(.5); if (r === 0) return;
      m.objets.splice(m.objets.indexOf(o), 1); c.portee = 0;
      if (o.type === 'caisse') { const p = m.portes.get(o.plan) || m.pieges.get(o.plan); if (p) { p.etat = 'pret'; if (c.f === 1) m.stats.pieges++; m.touche(p.i); m.saleSalles = true; m.emet('installe', { f: c.f, cle: p.cle, i: p.i }); } }
      else { const s = m.compo(m.idx(c.x, c.y)); dj.corps = (dj.corps || 0) + 1; m.emet('enterre', { x: c.x, y: c.y }); if (dj.corps >= 4 && s) { dj.corps -= 4; const g = m.creer('comte', c.f, s.x, s.y, 2); if (!m.chemins.cout(m.idx(g.x, g.y), options(g))) { g.x = c.x; g.y = c.y; } if (c.f === 1) m.stats.comtes++; m.emet('comte', { id: g.id, x: g.x, y: g.y, f: c.f }); } }
      return fin();
    }
    case 'captif': {
      const e = m.parId.get(t.i); if (!e || e.mort || (e.porteur && e.porteur !== c.id)) return fin();
      if (c.phase === 1) { const b = placeLibre(m, c.f, t.persu ? 'persuasion' : 'oubliettes', c); if (b < 0 || !allerCase(m, c, b)) return fin(1); if (e.place >= 0) { if (m.occup[e.place] === e.id) m.occup[e.place] = 0; e.place = -1; } e.porteur = c.id; c.porte = e.id; m.occup[b] = e.id; c.dest = b; c.phase = 2; return; }
      if (c.porte !== e.id) return fin(); const r = suivre(m, c, dt); if (r < 0) { if (m.occup[c.dest] === e.id) m.occup[c.dest] = 0; return fin(.5); } if (r === 1) { c.porte = 0; if (t.persu) { e.porteur = 0; e.x = m.cx(c.dest); e.y = m.cy(c.dest); e.place = c.dest; m.emet('transfert', { id: e.id }); } else emprisonner(m, e, c.dest); return fin(); } break;
    }
  }
}
