// Comportements des créatures : besoins, travail, humeur, combat.
import { T, F, TPS, SALLES, CREATURES, SPECIAUX, MACHINES, multAtt } from './data.js';

export const def = c => CREATURES[c.k];
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const POSTES_DAMIER = { cogne: 1, archives: 1, atelier: 1, persuasion: 1, tripot: 1, autel: 1 };

export function liberer(m, c) { if (c.place >= 0 && m.occup[c.place] === c.id) m.occup[c.place] = 0; c.place = -1; }
function occuper(m, c, i) { liberer(m, c); m.occup[i] = c.id; c.place = i; }

// ---------------------------------------------------------------- déplacement
export function options(c, o = {}) { return { f: c.f, vol: !!def(c).vol, perce: !!o.perce, creuse: !!o.creuse }; }
export function aller(m, c, x, y, o = {}) {
  const a = m.idx(c.x, c.y), b = m.idx(x, y), r = m.chemins.trouver(a, b, options(c, o), o.adj);
  c.chemin = r; c.ci = 0; c.fx = o.exact || !o.adj ? x : null; c.fy = y; return !!r;
}
export const allerCase = (m, c, i, o) => aller(m, c, m.cx(i) + c.ox, m.cy(i) + c.oy, o);
export function vitesse(m, c) {
  const e = c.effets; if (e.gel > 0 || e.etourdi > 0) return 0; let v = def(c).vit;
  if (e.hate > 0) v *= 1.6; if (e.toile > 0) v *= .35; if (c.gifle > 0) v *= c.k === 'larbin' ? 1.5 : 1.15; if (e.peur > 0) v *= 1.25; if (c.humeur < 25) v *= .8; if (c.sac > 60 || c.porte) v *= .85;
  if (m.type[m.idx(c.x, c.y)] === T.SOL && m.proprio[m.idx(c.x, c.y)] === c.f) v *= 1.12; return v;
}
function vers(m, c, x, y, dt) {
  const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), p = vitesse(m, c) * dt; if (d > .02) c.dir = Math.atan2(dy, dx);
  if (d <= p) { c.x = x; c.y = y; return true; } c.x += dx / d * p; c.y += dy / d * p; return false;
}
export function tourner(c, x, y) { c.dir = Math.atan2(y - c.y, x - c.x); }
// 1 : arrivé, 0 : en route, -1 : échec
export function suivre(m, c, dt) {
  if (!c.chemin) return -1;
  if (c.ci >= c.chemin.length) { if (c.fx == null) return 1; return vers(m, c, c.fx, c.fy, dt) ? 1 : 0; }
  const i = c.chemin[c.ci];
  if (m.solide(i)) { if (m.idx(c.x, c.y) !== i && m.type[i] !== T.ROC) { tourner(c, m.cx(i), m.cy(i)); c.cd -= dt; c.anim = 'creuse'; if (c.cd <= 0 && vitesse(m, c) > 0) { c.cd = .5; c.coup = m.t; m.entamer(i, (def(c).creuse || 9) * .5 * 2, c.f, c); } return 0; } return -1; }
  const p = m.portes.get(i);
  if (p && p.etat === 'pret' && p.f !== c.f) { frapperPorte(m, c, p, dt); return 0; }
  if (p && p.etat === 'pret' && p.verrou) return -1;
  const t = m.type[i]; if ((t === T.EAU || t === T.LAVE) && m.salle[i] !== 15 && !def(c).vol) return -1;
  if (m.bloc[i]) return -1;
  const der = c.ci === c.chemin.length - 1, x = der && c.fx != null ? c.fx : m.cx(i) + c.ox * .8, y = der && c.fx != null ? c.fy : m.cy(i) + c.oy * .8;
  if (vers(m, c, x, y, dt)) c.ci++;
  return c.ci >= c.chemin.length ? 1 : 0;
}
function frapperPorte(m, c, p, dt) {
  tourner(c, m.cx(p.i), m.cy(p.i)); if (vitesse(m, c) === 0) return; const d = def(c);
  if (c.cd <= 0) {
    c.cd = d.cad; c.coup = m.t; const n = d.att * multAtt(c.niv) * (c.dur || 1) * .8; p.pv -= n; m.emet('coupPorte', { i: p.i, cle: p.cle });
    if (MACHINES[p.cle].foudre) blesser(m, c, MACHINES[p.cle].foudre, { f: p.f });
    if (p.pv <= 0) { m.portes.delete(p.i); m.touche(p.i); m.saleSalles = true; m.emet('porteCassee', { i: p.i, f: p.f, cle: p.cle }); }
  }
}

// ---------------------------------------------------------------- combat
export const hostile = (a, b) => a.f !== b.f && !b.prison && !b.ko && !b.mort && b.etat !== 'main' && b.etat !== 'arrive' && b.pv > 0;
export function chercherEnnemi(m, c, r) {
  let best = null, bd = r;
  for (const e of m.ents) { if (!hostile(c, e)) continue; let d = dist(c, e); if (d >= r) continue; if (e.k === 'larbin') d += 1.5; if (d >= bd) continue; if (!m.chemins.vue(c.x, c.y, e.x, e.y)) continue; bd = d; best = e; }
  return best;
}
export function soigner(m, c, n) { if (c.ko || c.pv >= c.pvMax) return; n = Math.min(n, c.pvMax - c.pv); c.pv += n; if (n >= 2) m.emet('soin', { id: c.id, n: Math.round(n) }); }
export function blesser(m, c, n, src, brut) {
  if (c.mort || c.ko) return; const d = def(c); if (!brut) n *= (1 - d.arm) * (.88 + m.rng() * .24);
  c.pv -= n; c.touche = m.t; if (n >= 1) m.emet('degat', { id: c.id, n: Math.round(n), f: c.f, x: c.x, y: c.y });
  if (src && src.id) { c.vic = src.id; c.vicT = m.t; }
  if (c.pv <= 0) mourir(m, c, src); else if (['dort', 'mange', 'flane'].includes(c.etat) && src) { liberer(m, c); c.etat = 'libre'; c.t = 0; }
}
export function mourir(m, c, src) {
  if (c.mort) return; const d = def(c); liberer(m, c);
  if (src && src.id) { const s = m.parId.get(src.id); if (s) { m.gagnerXp(s, 25 + 18 * c.niv + (d.chef ? 120 : 0)); s.humeur = Math.min(100, s.humeur + 5); } }
  if (c.f === F.HEROS || c.f === F.RIVAL) { if (!c.prison && c.k !== 'larbin') { m.stats.tues++; if (d.chef) m.stats.chef++; } } else if (c.f === F.JOUEUR && c.k !== 'huissier') m.stats.perdus++;
  const capt = c.f !== F.JOUEUR && !c.prison && c.k !== 'larbin' && !d.ephemere && m.dj[1] && (!src || src.f !== F.RIVAL);
  if (capt && placeLibre(m, 1, 'oubliettes') >= 0 && !m.niveau?.sansCapture) { c.ko = 1; c.etat = 'ko'; c.t = 32; c.pv = 1; c.chemin = null; c.effets = {}; c.garnison = 0; m.emet('ko', { id: c.id, k: c.k, x: c.x, y: c.y, nom: c.nom }); return; }
  m.emet('mort', { id: c.id, k: c.k, f: c.f, x: c.x, y: c.y, nom: c.nom, dir: c.dir });
  if (c.sac > 0) poserOr(m, c.x, c.y, c.sac); if (c.butin) poserOr(m, c.x, c.y, c.butin);
  if (!d.ephemere && c.k !== 'larbin' && c.k !== 'osselet' && c.k !== 'comte' && c.k !== 'pyrelle') m.objets.push({ id: m.id++, type: 'corps', k: c.k, x: c.x, y: c.y, dir: c.dir, fin: m.t + 70, porteur: 0 });
  m.retirer(c);
}
export function poserOr(m, x, y, n) { n = Math.floor(n); if (n <= 0) return; const p = m.objets.find(o => o.type === 'or' && Math.hypot(o.x - x, o.y - y) < .5); if (p) { p.n += n; return; } m.objets.push({ id: m.id++, type: 'or', n, x, y, porteur: 0 }); }

export function combat(m, c, dt) { // renvoie false quand le combat est terminé
  const d = def(c); let e = m.parId.get(c.cible);
  if (!e || !hostile(c, e) || dist(c, e) > 11) { e = chercherEnnemi(m, c, 6); if (!e) { c.cible = 0; c.chemin = null; return false; } c.cible = e.id; }
  if (m.tick % 12 === c.id % 12 && dist(c, e) > d.por + .6) { const p = chercherEnnemi(m, c, dist(c, e) - .5); if (p) { e = p; c.cible = p.id; } }
  const D = dist(c, e), voit = D <= d.por + .25 && (D < 1.05 || m.chemins.vue(c.x, c.y, e.x, e.y));
  if (voit) {
    c.chemin = null; tourner(c, e.x, e.y); ecarter(m, c, dt);
    if (vitesse(m, c) > 0) {
      if (c.cds <= 0 && d.special && c.niv >= SPECIAUX[d.special].niv && special(m, c, e)) { c.cds = SPECIAUX[d.special].cd; c.coup = m.t; }
      else if (c.cd <= 0) {
        c.cd = d.cad / (c.effets.hate > 0 ? 1.5 : 1) / (c.effets.cri > 0 ? 1.25 : 1); c.coup = m.t; const n = d.att * multAtt(c.niv) * (c.dur || 1) * (c.effets.cri > 0 ? 1.25 : 1) * (c.effets.effroi > 0 ? .8 : 1) * (c.humeur > 85 ? 1.1 : 1);
        if (d.proj) { m.projs.push({ id: m.id++, k: d.proj, x: c.x, y: c.y, cible: e.id, tx: e.x, ty: e.y, v: d.proj === 'carreau' ? 11 : 7.5, n, src: c.id, f: c.f }); m.emet('tir', { k: d.proj, x: c.x, y: c.y }); }
        else { m.emet('coup', { id: c.id, x: e.x, y: e.y, k: c.k }); blesser(m, e, n, c); if (d.special === 'drain') soigner(m, c, n * .3); }
        if (c.f === 1 || c.f === 2) m.gagnerXp(c, 2);
      }
    }
    return true;
  }
  if (!c.chemin || m.t - (c.rec || 0) > .6) { c.rec = m.t; const vieux = c.chemin, ci = c.ci; if (!aller(m, c, e.x, e.y, { perce: c.f !== 1 })) { c.chemin = vieux; c.ci = ci; c.bloque = (c.bloque || 0) + 1; if (c.bloque > 3) { c.bloque = 0; c.cible = 0; c.chemin = null; c.effets.repli = 2; return false; } } else { c.bloque = 0; if (c.chemin.length > 16) { c.cible = 0; c.chemin = null; c.effets.repli = 2; return false; } } }
  if (suivre(m, c, dt) < 0) c.chemin = null; return true;
}
function ecarter(m, c, dt) {
  for (const e of m.ents) if (e !== c && e.etat !== 'main' && !e.ko) { const dx = c.x - e.x, dy = c.y - e.y, d = Math.hypot(dx, dy); if (d < .55) { const k = d < .01 ? 1 : (.55 - d) / d * .5, nx = c.x + (d < .01 ? (c.id % 2 ? .05 : -.05) : dx * k), ny = c.y + dy * k; pousser(m, c, nx, ny, 1.2 * dt); } }
}
export function pousser(m, c, nx, ny, max) {
  let dx = nx - c.x, dy = ny - c.y; const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; }
  const x = c.x + dx, y = c.y + dy, r = .2; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { if (!m.dans(x + a, y + b)) return false; const i = m.idx(x + a, y + b); if (!m.chemins.cout(i, options(c))) return false; } c.x = x; c.y = y; return true;
}
const autour = (m, c, r, fn) => { for (const e of [...m.ents]) if (e !== c && !e.mort && dist(c, e) <= r) fn(e); };
function special(m, c, e) {
  const d = def(c), s = d.special, n = d.att * multAtt(c.niv) * (c.dur || 1); let ok = true;
  switch (s) {
    case 'cri': autour(m, c, 4, a => { if (a.f === c.f && !a.prison) a.effets.cri = 7; }); c.effets.cri = 7; break;
    case 'eclat': autour(m, e, 1.6, a => { if (hostile(c, a)) blesser(m, a, n * .9, c); }); blesser(m, e, n * 1.2, c); m.emet('explosion', { x: e.x, y: e.y, r: 1.6, k: 'feu' }); break;
    case 'boule': autour(m, e, 1.7, a => { if (hostile(c, a)) { blesser(m, a, n * .8, c); a.effets.toile = 2.5; } }); blesser(m, e, n * 1.2, c); m.emet('explosion', { x: e.x, y: e.y, r: 1.7, k: 'givre' }); break;
    case 'soin': { let b = null, q = .75; autour(m, c, 5, a => { if (a.f === c.f && !a.prison && !a.ko && a.pv / a.pvMax < q) { q = a.pv / a.pvMax; b = a; } }); if (c.pv / c.pvMax < q) b = c; if (b) soigner(m, b, n * 2.4); else ok = false; break; }
    case 'etourdit': e.effets.etourdi = CREATURES[e.k].chef ? .8 : 1.8; blesser(m, e, n * 1.5, c); break;
    case 'gaz': m.nuages.push({ x: c.x, y: c.y, r: 1.9, fin: m.t + 4, dps: n * .45, f: c.f, k: 'gaz' }); break;
    case 'toile': e.effets.toile = 4; blesser(m, e, n * .6, c); break;
    case 'terreur': e.effets.peur = CREATURES[e.k].chef ? 0 : 3.5; e.chemin = null; blesser(m, e, n * .5, c); break;
    case 'charge': blesser(m, e, n * 1.9, c); if (!e.mort && !e.ko) { e.effets.etourdi = .9; const a = Math.atan2(e.y - c.y, e.x - c.x); for (let k = 0; k < 6; k++) pousser(m, e, e.x + Math.cos(a), e.y + Math.sin(a), .25); } break;
    case 'drain': blesser(m, e, n * 1.3, c); soigner(m, c, n * 1.6); break;
    case 'saisie': autour(m, c, 2.4, a => { if (hostile(c, a)) blesser(m, a, n * .9, c); }); break;
  }
  if (ok) m.emet('special', { id: c.id, s, x: c.x, y: c.y, ex: e.x, ey: e.y }); return ok;
}
export function lancerProjectiles(m, dt) {
  for (const p of m.projs) {
    const e = m.parId.get(p.cible); if (e && !e.ko && e.etat !== 'main') { p.tx = e.x; p.ty = e.y; } p.px = p.x; p.py = p.y;
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), v = p.v * dt; p.age = (p.age || 0) + dt;
    if (d <= v || p.age > 3) { p.fin = true; if (e && !e.ko && !e.mort && d <= v) { const s = m.parId.get(p.src); blesser(m, e, p.n, s || { f: p.f }); } m.emet('impact', { k: p.k, x: p.tx, y: p.ty }); }
    else { p.x += dx / d * v; p.y += dy / d * v; }
  }
  if (m.projs.length) m.projs = m.projs.filter(p => !p.fin);
}

// ---------------------------------------------------------------- effets communs
export function effetsTick(m, c, dt) {
  const e = c.effets; for (const k in e) { e[k] -= dt; if (e[k] <= 0) delete e[k]; }
  if (c.cd > 0) c.cd -= dt; if (c.cds > 0) c.cds -= dt; if (c.gifle > 0) c.gifle -= dt;
}
export function fuir(m, c, dt) { // panique : s'éloigne des ennemis
  if (!c.chemin || c.ci >= c.chemin.length) {
    let bi = -1, bs = -1e9; const a = m.idx(c.x, c.y); m.chemins.parcourir(a, options(c), 8, (i, d) => { let s = d * .3 + m.rng(); for (const e of m.ents) if (hostile(c, e)) s += Math.min(8, Math.hypot(m.cx(i) - e.x, m.cy(i) - e.y)) * .5; if (s > bs) { bs = s; bi = i; } });
    if (bi < 0 || !allerCase(m, c, bi)) return;
  }
  if (suivre(m, c, dt) !== 0) c.chemin = null;
}

// ---------------------------------------------------------------- places dans les salles
export function placeLibre(m, f, cle, c) {
  const id = SALLES[cle].id; let best = -1, bd = 1e9;
  for (const s of m.compos) if (s.f === f && s.type === id) for (const i of s.cases) {
    if (m.occup[i] && m.parId.has(m.occup[i])) continue; if (POSTES_DAMIER[cle] && s.cases.length > 1 && ((i % m.w) + ((i / m.w) | 0)) % 2) continue;
    const d = c ? Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) : 0; if (d < bd) { bd = d; best = i; }
  }
  return best;
}
// Au Cirque, on cherche d'abord un adversaire sans partenaire, sinon deux cases voisines libres
const libreEn = (m, i) => !m.occup[i] || !m.parId.has(m.occup[i]);
function rivalDe(m, c, i) { for (const j of m.voisins4(i)) if (m.salle[j] === 16 && !libreEn(m, j)) { const v = m.parId.get(m.occup[j]); if (v !== c && v.f === c.f && v.job === 'arene' && !v.duel && (v.etat === 'va' || v.etat === 'travail')) return v; } return null; }
const veillee = m => m.vagues[0]?.t < 50 || m.ents.some(e => e.f === F.HEROS && !e.garnison && !e.prison && !e.ko); // pas de duel quand les héros arrivent : on se garde entier
function placeArene(m, c) {
  let best = -1, bd = 1e9; for (const s of m.compos) if (s.f === c.f && s.type === 16) {
    let n = 0; for (const i of s.cases) if (!libreEn(m, i) && m.parId.get(m.occup[i]).etat !== 'public') n++; if (n >= Math.max(2, (s.cases.length >> 2) * 2)) continue;
    for (const i of s.cases) { if (!libreEn(m, i) || m.bloc[i]) continue; const v = rivalDe(m, c, i); if (!v && !m.voisins4(i).some(j => m.salle[j] === 16 && m.proprio[j] === c.f && libreEn(m, j) && !m.bloc[j])) continue; const d = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) - (v ? 60 : 0); if (d < bd) { bd = d; best = i; } }
  }
  return best;
}
function auSpectacle(m, c) { // place de spectateur, au plus près d'un duel sans gêner
  let best = -1, bd = 1e9; for (const s of m.compos) if (s.f === c.f && s.type === 16 && s.duels > m.t && s.cases.filter(i => !libreEn(m, i) && m.parId.get(m.occup[i]).etat === 'public').length < s.cases.length * .3) for (const i of s.cases) { if (!libreEn(m, i) || m.bloc[i]) continue; const d = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) + m.rng() * 4 + (m.voisins4(i).some(j => m.salle[j] !== 16) ? 0 : 30); if (d < bd) { bd = d; best = i; } }
  return best;
}
function litPour(m, c) {
  const id = SALLES.dortoir.id; if (c.lit >= 0 && m.salle[c.lit] === id && m.proprio[c.lit] === c.f) return c.lit; c.lit = -1;
  const pris = new Set(); for (const e of m.ents) if (e.f === c.f && e.lit >= 0) pris.add(e.lit);
  let bd = 1e9; for (const s of m.compos) if (s.f === c.f && s.type === id) for (const i of s.cases) if (!pris.has(i)) { const d = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y); if (d < bd) { bd = d; c.lit = i; } }
  return c.lit;
}
function limaceProche(m, c) { let b = -1, bd = 1e9; for (const s of m.compos) if (s.f === c.f && s.type === 5) for (const i of s.cases) if (m.limaces[i] >= 1) { const d = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) + m.rng(); if (d < bd) { bd = d; b = i; } } return b; }
function va(m, c, i, suite) { if (i < 0 || !allerCase(m, c, i)) return false; c.etat = 'va'; c.suite = suite; c.but = i; return true; }

function decider(m, c) {
  const d = def(c), dj = m.dj[c.f]; if (!dj) { c.t = 1; return; }
  const envie = c.envie; c.envie = null;
  if (c.humeur < 5 && !d.sansFaim && c.k !== 'huissier') { const g = m.gueules.find(g => g.f === c.f); if (g && aller(m, c, g.x, g.y)) { c.etat = 'part'; m.emet('demission', { id: c.id, k: c.k, nom: c.nom, f: c.f }); return; } }
  if (c.k === 'huissier') { const e = plusProche(m, c); if (e && aller(m, c, e.x, e.y, { perce: true }) && c.chemin.length < 40) { c.etat = 'va'; c.suite = 'libre'; return; } flaner(m, c); return; }
  // alarme puis ralliement
  if (c.pv > c.pvMax * .35 && !(c.effets.repli > 0)) {
    const al = dj.alarme; if (al && al.fin > m.t && Math.hypot(al.x - c.x, al.y - c.y) > 2 && aller(m, c, al.x, al.y) && c.chemin.length < 34) { c.etat = 'va'; c.suite = 'libre'; c.presse = 1; return; }
    const r = dj.ralliement; if (r) { const D = Math.hypot(r.x - c.x, r.y - c.y); if (D > 1.8) { const a = c.id * 2.4, q = .3 + (c.id % 5) * .22; let x = r.x + Math.cos(a) * q, y = r.y + Math.sin(a) * q; if (!m.dans(x, y) || !m.chemins.cout(m.idx(x, y), options(c))) { x = r.x; y = r.y; } if (aller(m, c, x, y, { perce: true })) { c.etat = 'va'; c.suite = 'libre'; return; } } else { c.t = .5; c.anim = 'veille'; return; } }
  }
  const besoins = () => {
    if (c.du > 0 && m.t > (c.duT || 0)) { let b = -1, bd = 1e9; for (const s of m.compos) if (s.f === c.f && (s.type === 3 || s.type === 1)) for (const i of s.cases) if (!m.bloc[i]) { const D = Math.abs(m.cx(i) - c.x) + Math.abs(m.cy(i) - c.y) + (s.type === 1 ? 14 : 0) + m.rng() * 3; if (D < bd) { bd = D; b = i; } } if (va(m, c, b, 'paie')) return true; }
    if (!d.sansFaim && c.faim > (envie === 'limaciere' ? 15 : 60)) { if (va(m, c, limaceProche(m, c), 'mange')) return true; if (c.faim > 90 && m.t - (c.plainte || -99) > 50) { c.plainte = m.t; m.emet('faim', { id: c.id, f: c.f, k: c.k }); } }
    if (c.fatigue > (envie === 'dortoir' ? 10 : 70) || c.pv < c.pvMax * (envie === 'dortoir' ? .98 : .5)) { const l = litPour(m, c); if (l >= 0 && va(m, c, l, 'dort')) return true; }
    if (c.humeur < 45 || envie === 'tripot') { const p = placeLibre(m, c.f, 'tripot', c); if (p >= 0 && va(m, c, p, 'travail')) { c.job = 'tripot'; occuper(m, c, p); return true; } }
    if (c.humeur < 40 || envie === 'autel') { const p = placeLibre(m, c.f, 'autel', c); if (p >= 0 && va(m, c, p, 'travail')) { c.job = 'autel'; occuper(m, c, p); return true; } }
    return false;
  };
  if (besoins()) return;
  const essai = cle => {
    if (cle === 'cogne' && c.niv >= 5) return false; if (cle === 'arene' && (c.niv < 3 || c.niv >= 8 || c.pv < c.pvMax * .8 || c.fatigue > 60 || m.t < (c.souffle || 0) || veillee(m))) return false; if (cle === 'archives' && !dj.enCours) return false; if (cle === 'atelier' && !dj.plans2) return false;
    const p = cle === 'arene' ? placeArene(m, c) : placeLibre(m, c.f, cle, c); if (p < 0 || !va(m, c, p, 'travail')) return false; occuper(m, c, p); c.job = cle; c.duel = 0; return true;
  };
  dj.plans2 = [...m.pieges.values(), ...m.portes.values()].some(q => q.f === c.f && q.etat === 'plan');
  if (c.poste && essai(c.poste)) return;
  for (const cle of d.travail || []) if (essai(cle) || cle === 'cogne' && essai('arene')) return;
  if (m.rng() < .25 && c.humeur < 80) { const p = placeLibre(m, c.f, 'tripot', c); if (p >= 0 && va(m, c, p, 'travail')) { occuper(m, c, p); c.job = 'tripot'; return; } }
  if (c.humeur < 99 && !d.ouvrier && m.rng() < .8) { const p = auSpectacle(m, c); if (p >= 0 && va(m, c, p, 'public')) { occuper(m, c, p); return; } }
  flaner(m, c);
}
function plusProche(m, c) { let b = null, bd = 1e9; for (const e of m.ents) if (hostile(c, e)) { const D = dist(c, e); if (D < bd) { bd = D; b = e; } } return b; }
function flaner(m, c) {
  const a = m.idx(c.x, c.y), l = []; m.chemins.parcourir(a, options(c), 6, i => { if (m.proprio[i] === c.f && m.salle[i] !== 2) l.push(i); });
  c.etat = 'flane'; c.t = 1.5 + m.rng() * 3; c.chemin = null; if (l.length) allerCase(m, c, l[Math.floor(m.rng() * l.length)]);
}

function travailler(m, c, dt) {
  const i = c.place, s = i >= 0 ? m.compo(i) : null, dj = m.dj[c.f];
  if (!s || s.cle !== c.job || s.f !== c.f) { liberer(m, c); c.etat = 'libre'; return; }
  const q = s.eff * (.6 + c.humeur / 160) * (1 + .14 * (c.niv - 1)) * (c.gifle > 0 ? 1.4 : 1) * (c.effets.hate > 0 ? 1.4 : 1); c.fatigue += dt * .12;
  switch (c.job) {
    case 'cogne': if (c.niv >= 5) { fin(); break; } if (c.cd <= 0) { c.cd = 1; if (m.depenser(c.f, 1)) { c.coup = m.t; m.gagnerXp(c, 5 * s.eff); m.emet('entraine', { x: c.x, y: c.y, i }); } else { c.t = 0; fin(); } } break;
    case 'arene': {
      if (c.niv >= 8 || m.tick % 10 === 0 && veillee(m)) { fin(); break; } let v = c.duel && m.parId.get(c.duel); if (v && (v.duel !== c.id || v.etat !== 'travail' || v.job !== 'arene')) { v = null; c.duel = 0; }
      if (!v) { v = rivalDe(m, c, i); if (v) { if (v.etat !== 'travail') break; c.duel = v.id; v.duel = c.id; c.cd = .3; v.cd = .3 + def(v).cad * .5; m.emet('duel', { a: c.id, b: v.id, x: (c.x + v.x) / 2, y: (c.y + v.y) / 2 }); } else { c.t -= dt; if (c.t < -9) { c.souffle = m.t + 20; fin(); } break; } }
      s.duels = m.t + 3; tourner(c, v.x, v.y); if (c.cd > 0) break; c.cd = def(c).cad; c.coup = m.t; m.gagnerXp(c, 9 * s.eff * c.cd); if (c.f === F.JOUEUR) m.stats.passes = (m.stats.passes || 0) + 1;
      const n = v.pvMax * (.025 + .02 * m.rng()) * Math.min(1.6, Math.max(.7, 1 + (c.niv - v.niv) * .12)); v.pv -= n; m.emet('passe', { id: v.id, k: c.k, x: v.x, y: v.y });
      if (v.pv < v.pvMax * .5) { m.gagnerXp(c, 45 * s.eff); m.gagnerXp(v, 20 * s.eff); c.humeur = Math.min(100, c.humeur + 8); m.emet('duelFini', { id: c.id, nom: c.nom, k: c.k, vaincu: v.nom, x: c.x, y: c.y, f: c.f }); v.duel = c.duel = 0; liberer(m, v); v.etat = 'libre'; v.t = .8; c.souffle = m.t + 8; fin(); } break; }
    case 'archives': if (!dj.enCours) { fin(); break; } m.avancerRecherche(c.f, 1.5 * q * dt); m.gagnerXp(c, .5 * dt); if (m.tick % 25 === c.id % 25) m.emet('etudie', { x: c.x, y: c.y }); break;
    case 'atelier': { let p = null; for (const M of [m.portes, m.pieges]) for (const x of M.values()) if (x.f === c.f && x.etat === 'plan' && (!p || x.prog > p.prog)) p = x; if (!p) { fin(); break; }
      p.prog += 3.2 * q * dt; m.gagnerXp(c, .7 * dt); if (c.cd <= 0) { c.cd = .9; c.coup = m.t; m.emet('forge', { x: c.x, y: c.y }); }
      if (p.prog >= MACHINES[p.cle].travail) { p.etat = 'caisse'; m.objets.push({ id: m.id++, type: 'caisse', cle: p.cle, plan: p.i, f: c.f, x: m.cx(i), y: m.cy(i), porteur: 0 }); m.emet('caisse', { f: c.f, cle: p.cle }); } break; }
    case 'garde': c.t -= dt; if (c.t <= 0) { c.t = 4 + m.rng() * 5; c.dir = m.rng() * 6.28; if (m.rng() < .3) { fin(); } } break;
    case 'persuasion': { const v = m.ents.filter(e => e.prison === c.f && m.compoDe[m.idx(e.x, e.y)] === s.id && e.etat === 'prison'); if (!v.length) { c.t -= dt; if (c.t < 0) { c.t = 3; if (m.rng() < .4) fin(); } break; } const e = v[c.id % v.length]; tourner(c, e.x, e.y); e.persuade = (e.persuade || 0) + 2.4 * q * dt; if (c.cd <= 0) { c.cd = 1.3; c.coup = m.t; m.emet('chatouille', { id: e.id, x: e.x, y: e.y }); } c.humeur = Math.min(100, c.humeur + dt); break; }
    case 'autel': dj.braise = Math.min(dj.braiseMax, dj.braise + 1.6 * q * dt); c.humeur = Math.min(100, c.humeur + 2.5 * dt); if (m.tick % 30 === c.id % 30) m.emet('prie', { x: c.x, y: c.y }); c.t -= dt; if (c.t < -14) fin(); break;
    case 'tripot': c.humeur = Math.min(100, c.humeur + 3.5 * dt); if (c.cd <= 0) { c.cd = 2; m.crediter(c.f, 1 + (m.rng() * 3 | 0)); m.emet('pari', { x: c.x, y: c.y }); } c.t -= dt; if (c.t < -9 && c.humeur > 80) fin(); break;
  }
  function fin() { liberer(m, c); c.etat = 'libre'; c.t = .3; }
  // interruptions
  if (m.tick % 10 === c.id % 10 && c.etat === 'travail') { const recent = c.ordre && m.t - c.ordre < 25; if (c.du > 0 && m.t > (c.duT || 0) || (!recent && (c.faim > 72 && !def(c).sansFaim || c.fatigue > 85 || c.humeur < 30 && c.job !== 'tripot' && c.job !== 'autel')) || dj.ralliement || (dj.alarme && dj.alarme.fin > m.t)) fin(); }
}

export function alerter(m, f, x, y, duree = 8) { const d = m.dj[f]; if (!d) return; if (!d.alarme || d.alarme.fin < m.t) m.emet('alerte', { f, x, y }); d.alarme = { x, y, fin: m.t + duree }; for (const c of m.monstres(f)) if (['travail', 'flane', 'va', 'public'].includes(c.etat) && Math.hypot(c.x - x, c.y - y) < 26 && c.pv > c.pvMax * .35) { liberer(m, c); c.etat = 'libre'; c.t = 0; } }

export function iaTick(m, c, dt) {
  const d = def(c); effetsTick(m, c, dt); c.anim = null;
  if (c.prison) return prisonnier(m, c, dt); if (c.ko) return assomme(m, c, dt);
  if (c.fin && m.t > c.fin) { m.emet('repart', { id: c.id, x: c.x, y: c.y, k: c.k }); m.retirer(c); return; }
  if (c.k !== 'huissier' && m.tick % TPS === c.id % TPS) {
    if (!d.sansFaim) c.faim = Math.min(100, c.faim + .42 * (c.etat === 'dort' ? .4 : 1)); if (c.etat !== 'dort') c.fatigue = Math.min(100, c.fatigue + .3);
    let h = c.humeur < 75 ? .12 : -.03; if (c.faim > 85) h -= .5; if (c.du > 0) h -= .15; if (c.lit < 0 && !litOk(m, c)) h -= .15; if (c.k === 'osselet') h = .2; c.humeur = Math.max(0, Math.min(100, c.humeur + h));
    if (c.faim >= 100) blesser(m, c, 1, null, true); if (c.mort) return;
  }
  if (c.effets.peur > 0) { c.etat = 'libre'; return fuir(m, c, dt); }
  if (c.etat === 'arrive' || c.etat === 'pose') { c.t -= dt; if (c.t <= 0) { c.etat = 'libre'; c.t = 0; } return; }
  if (c.etat === 'combat') {
    if (c.pv < c.pvMax * .2 && c.k !== 'osselet' && c.k !== 'huissier' && !(c.effets.repli > 0) && litPour(m, c) >= 0 && m.t - (c.replis || -99) > 25) { c.replis = m.t; c.effets.repli = 7; c.etat = 'libre'; c.cible = 0; c.t = 0; m.emet('repli', { id: c.id }); }
    else { if (!combat(m, c, dt)) { c.etat = 'libre'; c.t = .2; } return; }
  }
  // repérage
  if (!(c.effets.repli > 0) && m.tick % 4 === c.id % 4) {
    const r = c.k === 'huissier' ? 9 : c.etat === 'dort' ? 2.4 : c.job === 'garde' && c.etat === 'travail' ? 8.5 : d.vol ? 6 : 5; const e = chercherEnnemi(m, c, r);
    if (e) { if (c.job === 'garde' && c.etat === 'travail') alerter(m, c.f, e.x, e.y); liberer(m, c); c.etat = 'combat'; c.cible = e.id; c.chemin = null; return; }
    // cœur adverse à portée
    for (const f of [1, 2]) if (f !== c.f && m.dj[f] && m.dj[f].coeur.pv > 0) { const h = m.dj[f].coeur; if (Math.hypot(h.x - c.x, h.y - c.y) < 6 && (m.dj[c.f]?.ralliement || c.k === 'huissier' || c.f === 2)) { c.etat = 'coeur'; c.cf = f; c.chemin = null; } }
  }
  switch (c.etat) {
    case 'libre': c.t -= dt; if (c.t <= 0) decider(m, c); break;
    case 'coeur': assautCoeur(m, c, dt); break;
    case 'va': {
      const r = suivre(m, c, dt); if (r === 0) break; if (r < 0) { liberer(m, c); c.etat = 'libre'; c.t = .4; break; }
      const s = c.suite; if (s === 'libre') { c.etat = 'libre'; c.t = .1; break; }
      c.etat = s; c.t = s === 'mange' ? 1.6 : s === 'travail' ? 3 : 0; break;
    }
    case 'flane': { const r = c.chemin ? suivre(m, c, dt) : 1; if (r !== 0) { c.t -= dt; if (c.t <= 0) { c.etat = 'libre'; c.t = 0; } } break; }
    case 'mange': c.t -= dt; c.anim = 'mange'; if (c.t <= 0) { const i = c.but; if (m.salle[i] === 5 && m.limaces[i] >= 1) { m.limaces[i] -= 1; c.faim = Math.max(0, c.faim - 45 / (d.appetit ? 1.8 : 1)); c.humeur = Math.min(100, c.humeur + 3); soigner(m, c, c.pvMax * .05); m.emet('miam', { x: c.x, y: c.y, k: c.k }); } c.etat = 'libre'; c.t = 0; if (c.faim > 15) c.envie = 'limaciere'; } break;
    case 'dort': c.fatigue = Math.max(0, c.fatigue - 7 * dt); if (m.tick % 10 === c.id % 10) { c.pv = Math.min(c.pvMax, c.pv + c.pvMax * .045); if (c.fatigue < 1 && c.pv >= c.pvMax * .97 || m.salle[c.but] !== 4 || c.faim > 95) { c.etat = 'libre'; c.t = 0; } if (m.tick % 40 === c.id % 40) m.emet('ronfle', { x: c.x, y: c.y, id: c.id }); } break;
    case 'paie': { const p = c.du; if (m.depenser(c.f, p)) { c.du = 0; c.humeur = Math.min(100, c.humeur + 10); m.emet('paye', { id: c.id, n: p, x: c.x, y: c.y, f: c.f }); } else { c.humeur = Math.max(0, c.humeur - 14); c.duT = m.t + 35; m.emet('impaye', { id: c.id, f: c.f, k: c.k, x: c.x, y: c.y }); } c.etat = 'libre'; c.t = .4; break; }
    case 'travail': travailler(m, c, dt); break;
    case 'public': { const s = m.compo(m.idx(c.x, c.y)); if (!s || s.type !== 16 || s.f !== c.f || !(s.duels > m.t) || c.faim > 80 && !d.sansFaim || m.dj[c.f].ralliement || m.dj[c.f].alarme?.fin > m.t) { liberer(m, c); c.etat = 'libre'; c.t = .3; break; }
      let v = null, b = 1e9; for (const j of s.cases) { const e = m.occup[j] && m.parId.get(m.occup[j]); if (e && e.duel) { const D = dist(c, e); if (D < b) { b = D; v = e; } } } if (v) tourner(c, v.x, v.y); c.anim = 'acclame';
      c.humeur = Math.min(100, c.humeur + 2.2 * s.eff * dt); if (m.tick % 40 === c.id % 40) { m.crediter(c.f, 1 + (m.rng() * 2 | 0)); m.emet('bravo', { id: c.id, x: c.x, y: c.y }); } if (c.humeur >= 100 && m.rng() < dt * .08) { liberer(m, c); c.etat = 'libre'; c.t = 0; } break; }
    case 'part': { const r = suivre(m, c, dt); if (c.humeur > 35) { c.etat = 'libre'; c.t = 0; break; } if (r === 1) { m.emet('parti', { id: c.id, nom: c.nom, k: c.k, f: c.f }); m.retirer(c); } else if (r < 0) c.etat = 'libre'; break; }
    default: c.etat = 'libre'; c.t = 0;
  }
}
function litOk(m, c) { return litPour(m, c) >= 0; }
export function assautCoeur(m, c, dt) {
  const h = m.dj[c.cf]?.coeur, d = def(c); if (!h || h.pv <= 0) { c.etat = c.f === F.HEROS ? 'mission' : 'libre'; c.t = 0; return; }
  const D = Math.hypot(h.x - c.x, h.y - c.y);
  if (D < 1.75 + Math.max(.35, d.por * .7)) { tourner(c, h.x, h.y); c.chemin = null; ecarter(m, c, dt); if (c.cd <= 0 && vitesse(m, c) > 0) { c.cd = d.cad; c.coup = m.t; if (d.proj) m.emet('tir', { k: d.proj, x: c.x, y: c.y }); m.frapperCoeur(c.cf, d.att * multAtt(c.niv) * (c.dur || 1) * .7, c); if (m.dj[c.cf]) alerter(m, c.cf, h.x + (c.x - h.x) * 1.15, h.y + (c.y - h.y) * 1.15); } return; }
  if (!c.chemin) { let b = null; for (let k = 0; k < 16; k++) { const a = Math.atan2(c.y - h.y, c.x - h.x) + (k % 2 ? 1 : -1) * k * .2, x = h.x + Math.cos(a) * 2, y = h.y + Math.sin(a) * 2; if (m.dans(x, y) && !m.bloc[m.idx(x, y)] && aller(m, c, x, y, { perce: true })) { b = 1; break; } } if (!b) { c.etat = c.f === F.HEROS ? 'mission' : 'libre'; c.t = 1; return; } }
  if (suivre(m, c, dt) !== 0) c.chemin = null;
}
function assomme(m, c, dt) {
  const p = c.porteur && m.parId.get(c.porteur); if (p && p.porte === c.id) { c.x = p.x - Math.cos(p.dir) * .5; c.y = p.y - Math.sin(p.dir) * .5; return; }
  c.porteur = 0; c.t -= dt; if (c.t <= 0) { c.ko = 0; c.pv = 0; m.emet('mort', { id: c.id, k: c.k, f: c.f, x: c.x, y: c.y, nom: c.nom, dir: c.dir }); m.objets.push({ id: m.id++, type: 'corps', k: c.k, x: c.x, y: c.y, dir: c.dir, fin: m.t + 70, porteur: 0 }); m.retirer(c); }
}
export function emprisonner(m, c, i) { c.ko = 0; c.porteur = 0; c.prison = F.JOUEUR; c.etat = 'prison'; c.x = m.cx(i); c.y = m.cy(i); c.pv = c.pvMax * .5; occuper(m, c, i); c.persuade = c.persuade || 0; m.emet('prisonnier', { id: c.id, k: c.k, nom: c.nom, x: c.x, y: c.y }); }
function prisonnier(m, c, dt) {
  const p = c.porteur && m.parId.get(c.porteur); if (p && p.porte === c.id) { c.x = p.x - Math.cos(p.dir) * .5; c.y = p.y - Math.sin(p.dir) * .5; return; }
  c.porteur = 0; c.etat = 'prison'; const i = m.idx(c.x, c.y), s = m.salle[i];
  if (m.proprio[i] !== c.prison || (s !== 10 && s !== 11)) { c.prison = 0; c.etat = c.f === F.HEROS ? 'mission' : 'libre'; c.t = 0; m.emet('evasion', { id: c.id, nom: c.nom, x: c.x, y: c.y }); return; }
  if (!m.occup[i]) occuper(m, c, i);
  if (s === 11) { c.persuade = (c.persuade || 0) + 1.5 * (m.compo(i)?.eff || 1) * dt; c.pv = Math.max(1, c.pv - .2 * dt); if (m.tick % 22 === c.id % 22) m.emet('chatouille', { id: c.id, x: c.x, y: c.y });
    if (c.persuade >= 70 + 22 * c.niv) { liberer(m, c); c.f = c.prison; c.prison = 0; c.etat = 'libre'; c.t = 0; c.pvMax = Math.round(c.pvMax / (c.dur || 1)); c.dur = 1; c.pv = c.pvMax * .7; c.humeur = 70; c.du = 0; c.faim = 40; c.garnison = 0; c.poste = null; c.lit = -1; m.stats.convertis++; m.emet('converti', { id: c.id, k: c.k, nom: c.nom, x: c.x, y: c.y }); } return; }
  c.pv -= .9 * dt; if (c.pv <= 0) { liberer(m, c); const { x, y, niv, nom, f } = c; m.retirer(c); m.emet('mort', { id: c.id, k: c.k, f, x, y, nom, prison: 1 }); const o = m.creer('osselet', c.prison, x, y, Math.max(1, niv)); o.nom = 'Feu ' + nom; m.stats.squelettes++; m.emet('osselet', { id: o.id, x, y, nom }); }
}
